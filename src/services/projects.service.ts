import "server-only";

import { Role, TaskStatus } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { AuthorizationError } from "@/lib/permissions";
import { DomainError } from "@/lib/action-errors";
import {
  assertProjectManagerUser,
  findProjectManager,
  projectManagerMemberFilter,
} from "@/lib/project-manager";
import { calculateWeightedPercent } from "@/lib/progress";
import { statusChangeError } from "@/lib/project-status-rules";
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
      members: {
        where: projectManagerMemberFilter,
        select: { user: { select: { firstName: true, lastName: true } } },
        orderBy: { createdAt: "asc" },
        take: 1,
      },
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
    managerName: project.members[0]
      ? `${project.members[0].user.firstName} ${project.members[0].user.lastName}`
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

  const manager = await findProjectManager(prisma, project.id);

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
    managerId: manager?.id ?? null,
    managerName: manager ? `${manager.firstName} ${manager.lastName}` : null,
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

/* Active Project Manager accounts for the Create Project form. */

export async function getProjectManagerOptions(): Promise<UserOption[]> {
  await requirePermission(Permission.PROJECT_CREATE);

  const managers = await prisma.user.findMany({
    where: { role: Role.PROJECT_MANAGER, isActive: true },
    select: { id: true, firstName: true, lastName: true, role: true },
    orderBy: { firstName: "asc" },
  });

  return managers.map((manager) => ({
    id: manager.id,
    name: `${manager.firstName} ${manager.lastName}`,
    role: manager.role,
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
  // Only the System Administrator creates projects. PROJECT_CREATE is a
  // protected administrator key, and the role is checked again here.

  const admin = await requirePermission(Permission.PROJECT_CREATE);

  if (admin.role !== Role.SYSTEM_ADMIN) {
    throw new AuthorizationError(
      "Only the System Administrator can create projects."
    );
  }

  const data = createProjectSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const manager = await assertProjectManagerUser(tx, data.managerId);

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
        createdById: admin.id,
      },
    });

    // The assigned Project Manager and the selected client join automatically.

    await ensureMember(tx, project.id, manager.id, admin.id);

    if (data.clientId) {
      await ensureMember(tx, project.id, data.clientId, admin.id);
    }

    await createAuditLog(
      {
        actorId: admin.id,
        action: "PROJECT_CREATED",
        entityType: "Project",
        entityId: project.id,
        description: `Created project ${project.name}.`,
        metadata: {
          type: project.type,
          managerId: manager.id,
          clientId: project.clientId,
          startDate: data.startDate.toISOString().slice(0, 10),
          endDate: data.endDate.toISOString().slice(0, 10),
        },
      },
      tx
    );

    await createAuditLog(
      {
        actorId: admin.id,
        action: "PROJECT_MANAGER_ASSIGNED",
        entityType: "Project",
        entityId: project.id,
        description: `Assigned ${manager.firstName} ${manager.lastName} as Project Manager of ${project.name}.`,
        metadata: { managerId: manager.id, previousManagerIds: [] },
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

    const clientChanged = existing.clientId !== data.clientId;

    // Choosing the client decides who can see the project, so it is an
    // administrator decision. The assigned Project Manager can edit the rest.

    if (clientChanged && user.role !== Role.SYSTEM_ADMIN) {
      throw new DomainError(
        "Only the administrator can change the project client.",
        "clientId"
      );
    }

    await assertClient(tx, data.clientId);

    // Status follows the plan: Active needs an approved baseline,
    // Completed needs every task completed.

    if (existing.status !== data.status) {
      const unfinishedTaskCount = await tx.task.count({
        where: { projectId, status: { not: TaskStatus.COMPLETED } },
      });

      const statusError = statusChangeError(existing.status, data.status, {
        hasBaseline: existing.baselineVersion > 0,
        unfinishedTaskCount,
      });

      if (statusError) {
        throw new DomainError(statusError, "status");
      }
    }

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

    if (clientChanged) {
      // The previous client loses access; the new client gains it.

      if (existing.clientId) {
        await tx.projectMember.deleteMany({
          where: { projectId, userId: existing.clientId },
        });
      }

      if (data.clientId) {
        await ensureMember(tx, projectId, data.clientId, user.id);
      }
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
          previousClientId: clientChanged ? existing.clientId : undefined,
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
