import "server-only";

import { Role } from "@/generated/prisma/enums";

import type { Prisma } from "@/generated/prisma/client";

import { DomainError } from "@/lib/action-errors";

type Db = Prisma.TransactionClient;

/* ========================================
   PROJECT MANAGER OF A PROJECT
   No extra column: the project's manager is the project member
   whose account has the PROJECT_MANAGER role. The membership
   services keep this at exactly one manager per project.
======================================== */

export const projectManagerMemberFilter = {
  user: { role: Role.PROJECT_MANAGER },
} as const;

export async function findProjectManager(db: Db, projectId: string) {
  const membership = await db.projectMember.findFirst({
    where: { projectId, ...projectManagerMemberFilter },
    select: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return membership?.user ?? null;
}

/* The selected user must be an active Project Manager account. */

export async function assertProjectManagerUser(db: Db, userId: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      role: true,
      isActive: true,
    },
  });

  if (!user || !user.isActive || user.role !== Role.PROJECT_MANAGER) {
    throw new DomainError(
      "Select an active Project Manager account.",
      "managerId"
    );
  }

  return user;
}
