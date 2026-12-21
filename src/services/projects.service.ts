import "server-only";

import { Role } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { DomainError } from "@/lib/action-errors";
import { calculateWeightedPercent } from "@/lib/progress";
import {
  projectScopeFor,
  requireProjectAccess,
} from "@/lib/project-access";

import { Permission } from "@/constants/permissions";

import { createAuditLog } from "@/services/audit.service";
import { recalculateProjectSchedule } from "@/services/schedule.service";

import {
  createProjectSchema,
  requirementSchema,
  updateProjectSchema,
} from "@/validations/project.schema";

import type {
  ProjectDetails,
  ProjectListItem,
  RequirementItem,
  UserOption,
} from "@/types/project.types";

type PrismaTx = Prisma.TransactionClient;

/* ========================================
   READ OPERATIONS
======================================== */

export async function getProjects(): Promise<ProjectListItem[]> {
  const user = await requirePermission(Permission.PROJECT_VIEW);

  const projects = await prisma.project.findMany({
    where: projectScopeFor(user),
    select: {
      id: true,
      name: true,
      type: true,
      location: true,
      status: true,
      floors: true,
      startDate: true,
      endDate: true,
      client: { select: { firstName: true, lastName: true } },
      _count: { select: { members: true } },
      tasks: {
        select: {
          plannedEffort: true,
          plannedQuantity: true,
          verifiedQuantity: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return projects.map((project) => ({
    id: project.id,
    name: project.name,
    type: project.type,
    location: project.location,
    status: project.status,
    floors: project.floors,
    startDate: project.startDate.toISOString(),
    endDate: project.endDate.toISOString(),
    clientName: project.client
      ? `${project.client.firstName} ${project.client.lastName}`
      : null,
    memberCount: project._count.members,
    taskCount: project.tasks.length,
    progressPercent: calculateWeightedPercent(project.tasks),
  }));
}

export async function getProjectById(
  projectId: string
): Promise<ProjectDetails | null> {
  await requireProjectAccess(projectId, Permission.PROJECT_VIEW);

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      client: { select: { firstName: true, lastName: true } },
      createdBy: { select: { firstName: true, lastName: true } },
    },
  });

  if (!project) {
    return null;
  }

  return {
    id: project.id,
    name: project.name,
    type: project.type,
    location: project.location,
    floors: project.floors,
    coveredArea: project.coveredArea,
    units: project.units,
    startDate: project.startDate.toISOString(),
    endDate: project.endDate.toISOString(),
    status: project.status,
    clientId: project.clientId,
    clientName: project.client
      ? `${project.client.firstName} ${project.client.lastName}`
      : null,
    createdByName: `${project.createdBy.firstName} ${project.createdBy.lastName}`,
  };
}

/* Active client accounts that can be selected on a project. */

export async function getClientOptions(): Promise<UserOption[]> {
  await requirePermission(Permission.PROJECT_MANAGE);

  const clients = await prisma.user.findMany({
    where: { role: Role.CLIENT, isActive: true },
    select: { id: true, firstName: true, lastName: true, role: true },
    orderBy: { firstName: "asc" },
  });

  return clients.map((client) => ({
    id: client.id,
    name: `${client.firstName} ${client.lastName}`,
    role: client.role,
  }));
}

/* ========================================
   WRITE OPERATIONS
======================================== */

async function assertClient(tx: PrismaTx, clientId: string | null) {
  if (!clientId) {
    return;
  }

  const client = await tx.user.findUnique({
    where: { id: clientId },
    select: { role: true, isActive: true },
  });

  if (!client || !client.isActive || client.role !== Role.CLIENT) {
    throw new DomainError("Select an active client account.", "clientId");
  }
}

async function ensureMember(
  tx: PrismaTx,
  projectId: string,
  userId: string,
  addedById: string
) {
  await tx.projectMember.upsert({
    where: { projectId_userId: { projectId, userId } },
    create: { projectId, userId, addedById },
    update: {},
  });
}

export async function createProject(input: unknown) {
  const user = await requirePermission(Permission.PROJECT_MANAGE);

  const data = createProjectSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    await assertClient(tx, data.clientId);

    const project = await tx.project.create({
      data: {
        name: data.name,
        type: data.type,
        location: data.location,
        floors: data.floors,
        coveredArea: data.coveredArea,
        units: data.units,
        startDate: data.startDate,
        endDate: data.endDate,
        clientId: data.clientId,
        createdById: user.id,
      },
    });

    // The creating Project Manager and the selected client join automatically.

    await ensureMember(tx, project.id, user.id, user.id);

    if (data.clientId) {
      await ensureMember(tx, project.id, data.clientId, user.id);
    }

    await createAuditLog(
      {
        actorId: user.id,
        action: "PROJECT_CREATED",
        entityType: "Project",
        entityId: project.id,
        description: `Created project ${project.name}.`,
        metadata: {
          type: project.type,
          clientId: project.clientId,
          startDate: data.startDate.toISOString().slice(0, 10),
          endDate: data.endDate.toISOString().slice(0, 10),
        },
      },
      tx
    );

    return project;
  });
}

export async function updateProject(projectId: string, input: unknown) {
  const user = await requireProjectAccess(projectId, Permission.PROJECT_MANAGE);

  const data = updateProjectSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.project.findUnique({ where: { id: projectId } });

    if (!existing) {
      throw new DomainError("Project not found.");
    }

    await assertClient(tx, data.clientId);

    const fields = [
      "name",
      "type",
      "location",
      "floors",
      "coveredArea",
      "units",
      "status",
      "clientId",
    ] as const;

    const changedFields: string[] = fields.filter(
      (field) => existing[field] !== data[field]
    );

    const startChanged =
      existing.startDate.getTime() !== data.startDate.getTime();

    if (startChanged) {
      changedFields.push("startDate");
    }

    if (existing.endDate.getTime() !== data.endDate.getTime()) {
      changedFields.push("endDate");
    }

    if (changedFields.length === 0) {
      return { changed: false };
    }

    await tx.project.update({
      where: { id: projectId },
      data: {
        name: data.name,
        type: data.type,
        location: data.location,
        floors: data.floors,
        coveredArea: data.coveredArea,
        units: data.units,
        startDate: data.startDate,
        endDate: data.endDate,
        status: data.status,
        clientId: data.clientId,
      },
    });

    if (data.clientId && data.clientId !== existing.clientId) {
      await ensureMember(tx, projectId, data.clientId, user.id);
    }

    // Planned dates are offsets from the project start date.

    if (startChanged) {
      await recalculateProjectSchedule(tx, projectId);
    }

    await createAuditLog(
      {
        actorId: user.id,
        action: "PROJECT_UPDATED",
        entityType: "Project",
        entityId: projectId,
        description: `Updated project ${data.name}.`,
        metadata: {
          changedFields,
          previousStatus: existing.status,
          newStatus: data.status,
        },
      },
      tx
    );

    return { changed: true };
  });
}

/* ========================================
   CLIENT REQUIREMENTS
======================================== */

export async function getRequirements(
  projectId: string
): Promise<RequirementItem[]> {
  await requireProjectAccess(projectId, Permission.PROJECT_VIEW);

  const requirements = await prisma.projectRequirement.findMany({
    where: { projectId },
    orderBy: { createdAt: "asc" },
  });

  return requirements.map((requirement) => ({
    id: requirement.id,
    room: requirement.room,
    length: requirement.length,
    width: requirement.width,
    specification: requirement.specification,
    revision: requirement.revision,
    updatedAt: requirement.updatedAt.toISOString(),
  }));
}

export async function saveRequirement(
  projectId: string,
  requirementId: string | null,
  input: unknown
) {
  const user = await requireProjectAccess(
    projectId,
    Permission.REQUIREMENT_MANAGE
  );

  const data = requirementSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    if (!requirementId) {
      const created = await tx.projectRequirement.create({
        data: { projectId, ...data },
      });

      await createAuditLog(
        {
          actorId: user.id,
          action: "REQUIREMENT_CREATED",
          entityType: "ProjectRequirement",
          entityId: created.id,
          description: `Added requirement for ${created.room}.`,
          metadata: { projectId },
        },
        tx
      );

      return { changed: true };
    }

    const existing = await tx.projectRequirement.findFirst({
      where: { id: requirementId, projectId },
    });

    if (!existing) {
      throw new DomainError("Requirement not found.");
    }

    const unchanged =
      existing.room === data.room &&
      existing.length === data.length &&
      existing.width === data.width &&
      existing.specification === data.specification;

    if (unchanged) {
      return { changed: false };
    }

    // Every edit creates a new revision number for traceability.

    const updated = await tx.projectRequirement.update({
      where: { id: requirementId },
      data: { ...data, revision: existing.revision + 1 },
    });

    await createAuditLog(
      {
        actorId: user.id,
        action: "REQUIREMENT_UPDATED",
        entityType: "ProjectRequirement",
        entityId: updated.id,
        description: `Updated requirement for ${updated.room} (revision ${updated.revision}).`,
        metadata: {
          projectId,
          previousRevision: existing.revision,
          newRevision: updated.revision,
          previousSpecification: existing.specification,
        },
      },
      tx
    );

    return { changed: true };
  });
}
