import "server-only";

import { Role } from "@/generated/prisma/enums";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { DomainError } from "@/lib/action-errors";

import { Permission } from "@/constants/permissions";

import { createAuditLog } from "@/services/audit.service";

import { projectMemberSchema } from "@/validations/project.schema";

import type {
  ProjectAccessItem,
  ProjectMemberItem,
  UserOption,
} from "@/types/project.types";

/* ========================================
   PROJECT ACCESS (MODULE 1, PROPOSAL 6.1)
   Administrators assign users to individual projects.
======================================== */

export async function getProjectAccessOverview(): Promise<
  ProjectAccessItem[]
> {
  await requirePermission(Permission.PROJECT_MEMBER_MANAGE);

  const projects = await prisma.project.findMany({
    select: {
      id: true,
      name: true,
      status: true,
      location: true,
      client: { select: { firstName: true, lastName: true } },
      createdBy: { select: { firstName: true, lastName: true } },
      _count: { select: { members: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return projects.map((project) => ({
    id: project.id,
    name: project.name,
    status: project.status,
    location: project.location,
    clientName: project.client
      ? `${project.client.firstName} ${project.client.lastName}`
      : null,
    createdByName: `${project.createdBy.firstName} ${project.createdBy.lastName}`,
    memberCount: project._count.members,
  }));
}

export async function getProjectMembersForAdmin(projectId: string) {
  await requirePermission(Permission.PROJECT_MEMBER_MANAGE);

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      name: true,
      clientId: true,
      createdById: true,
      members: {
        select: {
          createdAt: true,
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true,
              isActive: true,
            },
          },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!project) {
    return null;
  }

  const memberIds = new Set(project.members.map((member) => member.user.id));

  const candidates = await prisma.user.findMany({
    where: {
      isActive: true,
      role: { not: Role.SYSTEM_ADMIN },
      id: { notIn: [...memberIds] },
    },
    select: { id: true, firstName: true, lastName: true, role: true },
    orderBy: [{ role: "asc" }, { firstName: "asc" }],
  });

  const members: ProjectMemberItem[] = project.members.map((member) => ({
    userId: member.user.id,
    firstName: member.user.firstName,
    lastName: member.user.lastName,
    email: member.user.email,
    role: member.user.role,
    isActive: member.user.isActive,
    addedAt: member.createdAt.toISOString(),
    isClient: member.user.id === project.clientId,
    isCreator: member.user.id === project.createdById,
  }));

  const availableUsers: UserOption[] = candidates.map((user) => ({
    id: user.id,
    name: `${user.firstName} ${user.lastName}`,
    role: user.role,
  }));

  return {
    project: { id: project.id, name: project.name },
    members,
    availableUsers,
  };
}

export async function addProjectMember(input: unknown) {
  const admin = await requirePermission(Permission.PROJECT_MEMBER_MANAGE);

  const data = projectMemberSchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
      const [project, user, existing] = await Promise.all([
        tx.project.findUnique({
          where: { id: data.projectId },
          select: { id: true, name: true },
        }),
        tx.user.findUnique({
          where: { id: data.userId },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            role: true,
            isActive: true,
          },
        }),
        tx.projectMember.findUnique({
          where: {
            projectId_userId: {
              projectId: data.projectId,
              userId: data.userId,
            },
          },
        }),
      ]);

      if (!project) {
        throw new DomainError("Project not found.");
      }

      if (!user || !user.isActive) {
        throw new DomainError("Only active users can be assigned.", "userId");
      }

      if (user.role === Role.SYSTEM_ADMIN) {
        throw new DomainError(
          "Administrators already have access to every project.",
          "userId"
        );
      }

      if (existing) {
        return { changed: false };
      }

      await tx.projectMember.create({
        data: {
          projectId: project.id,
          userId: user.id,
          addedById: admin.id,
        },
      });

      await createAuditLog(
        {
          actorId: admin.id,
          action: "PROJECT_MEMBER_ADDED",
          entityType: "Project",
          entityId: project.id,
          description: `Assigned ${user.firstName} ${user.lastName} to project ${project.name}.`,
          metadata: { userId: user.id, role: user.role },
        },
        tx
      );

      return { changed: true };
    },
    { isolationLevel: "Serializable" }
  );
}

export async function removeProjectMember(input: unknown) {
  const admin = await requirePermission(Permission.PROJECT_MEMBER_MANAGE);

  const data = projectMemberSchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
      const project = await tx.project.findUnique({
        where: { id: data.projectId },
        select: { id: true, name: true, clientId: true },
      });

      if (!project) {
        throw new DomainError("Project not found.");
      }

      const membership = await tx.projectMember.findUnique({
        where: {
          projectId_userId: {
            projectId: data.projectId,
            userId: data.userId,
          },
        },
        select: {
          id: true,
          user: { select: { firstName: true, lastName: true, role: true } },
        },
      });

      if (!membership) {
        return { changed: false };
      }

      // Keep project records consistent: the client and anyone still
      // responsible for site work must be replaced before removal.

      if (project.clientId === data.userId) {
        throw new DomainError(
          "This user is the project's client. Change the client on the project first."
        );
      }

      const [supervisedTasks, activeAssignments] = await Promise.all([
        tx.task.count({
          where: { projectId: project.id, supervisorId: data.userId },
        }),
        tx.taskAssignment.count({
          where: {
            workerId: data.userId,
            unassignedAt: null,
            task: { projectId: project.id },
          },
        }),
      ]);

      if (supervisedTasks > 0 || activeAssignments > 0) {
        throw new DomainError(
          "This user still supervises or is assigned to tasks in this project. Reassign those tasks first."
        );
      }

      await tx.projectMember.delete({ where: { id: membership.id } });

      await createAuditLog(
        {
          actorId: admin.id,
          action: "PROJECT_MEMBER_REMOVED",
          entityType: "Project",
          entityId: project.id,
          description: `Removed ${membership.user.firstName} ${membership.user.lastName} from project ${project.name}.`,
          metadata: { userId: data.userId, role: membership.user.role },
        },
        tx
      );

      return { changed: true };
    },
    { isolationLevel: "Serializable" }
  );
}
