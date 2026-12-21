import "server-only";

import { Role } from "@/generated/prisma/enums";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { DomainError } from "@/lib/action-errors";
import { requireProjectAccess } from "@/lib/project-access";
import {
  assertProjectManagerUser,
  findProjectManager,
  projectManagerMemberFilter,
} from "@/lib/project-manager";

import { Permission } from "@/constants/permissions";

import { createAuditLog } from "@/services/audit.service";

import {
  projectManagerSchema,
  projectMemberSchema,
} from "@/validations/project.schema";

import type {
  ProjectAccessItem,
  ProjectMemberItem,
  ProjectMembersData,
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
      members: {
        where: projectManagerMemberFilter,
        select: { user: { select: { firstName: true, lastName: true } } },
        orderBy: { createdAt: "asc" },
        take: 1,
      },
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
    managerName: project.members[0]
      ? `${project.members[0].user.firstName} ${project.members[0].user.lastName}`
      : null,
    createdByName: `${project.createdBy.firstName} ${project.createdBy.lastName}`,
    memberCount: project._count.members,
  }));
}

/* Shared loader for both membership screens. */

async function loadProjectMembers(
  projectId: string,
  includeOptions: boolean
): Promise<ProjectMembersData | null> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      name: true,
      clientId: true,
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

  const manager = await findProjectManager(prisma, project.id);

  const members: ProjectMemberItem[] = project.members.map((member) => ({
    userId: member.user.id,
    firstName: member.user.firstName,
    lastName: member.user.lastName,
    email: member.user.email,
    role: member.user.role,
    isActive: member.user.isActive,
    addedAt: member.createdAt.toISOString(),
    isClient: member.user.id === project.clientId,
    isProjectManager: member.user.id === manager?.id,
  }));

  let availableUsers: UserOption[] = [];
  let managerOptions: UserOption[] = [];

  if (includeOptions) {
    const memberIds = project.members.map((member) => member.user.id);

    // Project Managers are set through "Assign Project Manager",
    // so they are not offered in the general member list.

    const candidates = await prisma.user.findMany({
      where: {
        isActive: true,
        role: { notIn: [Role.SYSTEM_ADMIN] },
        id: { notIn: memberIds },
      },
      select: { id: true, firstName: true, lastName: true, role: true },
      orderBy: [{ role: "asc" }, { firstName: "asc" }],
    });

    const toOption = (user: (typeof candidates)[number]): UserOption => ({
      id: user.id,
      name: `${user.firstName} ${user.lastName}`,
      role: user.role,
    });

    availableUsers = candidates
      .filter((user) => user.role !== Role.PROJECT_MANAGER)
      .map(toOption);

    managerOptions = candidates
      .filter((user) => user.role === Role.PROJECT_MANAGER)
      .map(toOption);
  }

  return {
    project: {
      id: project.id,
      name: project.name,
      managerId: manager?.id ?? null,
      managerName: manager ? `${manager.firstName} ${manager.lastName}` : null,
    },
    members,
    availableUsers,
    managerOptions,
  };
}

/* Administrator: members plus the users that can be added. */

export async function getProjectMembersForAdmin(projectId: string) {
  await requirePermission(Permission.PROJECT_MEMBER_MANAGE);

  return loadProjectMembers(projectId, true);
}

/* Project members (any role with project access): read-only team list. */

export async function getProjectTeam(projectId: string) {
  await requireProjectAccess(projectId, Permission.PROJECT_VIEW);

  return loadProjectMembers(projectId, false);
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

      // One Project Manager per project, set via assignProjectManager.

      if (user.role === Role.PROJECT_MANAGER) {
        throw new DomainError(
          "Use \"Assign Project Manager\" to set or change the project's manager.",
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

      if (membership.user.role === Role.PROJECT_MANAGER) {
        throw new DomainError(
          "Every project needs a Project Manager. Assign a different Project Manager instead of removing this one."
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

/* ========================================
   PROJECT MANAGER ASSIGNMENT
   Exactly one Project Manager per project. Reassignment removes the
   previous manager's membership (their past records and audit history
   stay) and adds the new manager in the same transaction.
======================================== */

export async function assignProjectManager(input: unknown) {
  const admin = await requirePermission(Permission.PROJECT_MEMBER_MANAGE);

  const data = projectManagerSchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
      const project = await tx.project.findUnique({
        where: { id: data.projectId },
        select: { id: true, name: true },
      });

      if (!project) {
        throw new DomainError("Project not found.");
      }

      const manager = await assertProjectManagerUser(tx, data.managerId);

      const currentManagers = await tx.projectMember.findMany({
        where: { projectId: project.id, ...projectManagerMemberFilter },
        select: {
          id: true,
          user: { select: { id: true, firstName: true, lastName: true } },
        },
      });

      const alreadyOnlyManager =
        currentManagers.length === 1 &&
        currentManagers[0].user.id === manager.id;

      if (alreadyOnlyManager) {
        return { changed: false };
      }

      const previous = currentManagers.filter(
        (membership) => membership.user.id !== manager.id
      );

      if (previous.length > 0) {
        await tx.projectMember.deleteMany({
          where: { id: { in: previous.map((membership) => membership.id) } },
        });
      }

      await tx.projectMember.upsert({
        where: {
          projectId_userId: { projectId: project.id, userId: manager.id },
        },
        create: {
          projectId: project.id,
          userId: manager.id,
          addedById: admin.id,
        },
        update: {},
      });

      const previousNames = previous
        .map((membership) => `${membership.user.firstName} ${membership.user.lastName}`)
        .join(", ");

      await createAuditLog(
        {
          actorId: admin.id,
          action: "PROJECT_MANAGER_ASSIGNED",
          entityType: "Project",
          entityId: project.id,
          description: previousNames
            ? `Reassigned project ${project.name} from ${previousNames} to ${manager.firstName} ${manager.lastName}.`
            : `Assigned ${manager.firstName} ${manager.lastName} as Project Manager of ${project.name}.`,
          metadata: {
            managerId: manager.id,
            previousManagerIds: previous.map((membership) => membership.user.id),
          },
        },
        tx
      );

      return { changed: true };
    },
    { isolationLevel: "Serializable" }
  );
}
