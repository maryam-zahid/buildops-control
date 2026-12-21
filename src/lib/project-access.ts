import "server-only";

import { notFound, redirect } from "next/navigation";

import { Role } from "@/generated/prisma/enums";

import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";

import {
  AuthorizationError,
  requirePermission,
  requirePageAllPermissions,
} from "@/lib/permissions";

import type { Permission } from "@/constants/permissions";

type AccessUser = {
  id: string;
  role: Role;
};

/* ========================================
   PROJECT MEMBERSHIP CHECKS
   Permission keys decide WHAT a role may do;
   project membership decides WHERE it may do it.
======================================== */

export async function hasProjectAccess(
  user: AccessUser,
  projectId: string
): Promise<boolean> {
  if (user.role === Role.SYSTEM_ADMIN) {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });

    return Boolean(project);
  }

  const membership = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: {
        projectId,
        userId: user.id,
      },
    },
    select: { id: true },
  });

  return Boolean(membership);
}

/* Prisma filter that limits project queries to the user's projects. */

export function projectScopeFor(
  user: AccessUser
): Prisma.ProjectWhereInput {
  if (user.role === Role.SYSTEM_ADMIN) {
    return {};
  }

  return {
    members: {
      some: {
        userId: user.id,
      },
    },
  };
}

/* Operation guard: permission key + project membership. */

export async function requireProjectAccess(
  projectId: string,
  permission: Permission
) {
  const user = await requirePermission(permission);

  if (!(await hasProjectAccess(user, projectId))) {
    throw new AuthorizationError(
      "You do not have access to this project."
    );
  }

  return user;
}

/* Page guard: missing project -> 404, no membership -> access denied.
   Accepts one permission or several that are all required. */

export async function requirePageProjectAccess(
  projectId: string,
  permission: Permission | readonly Permission[]
) {
  const user = await requirePageAllPermissions(
    Array.isArray(permission) ? permission : [permission as Permission]
  );

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true },
  });

  if (!project) {
    notFound();
  }

  if (!(await hasProjectAccess(user, projectId))) {
    redirect("/access-denied");
  }

  return user;
}
