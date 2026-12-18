import "server-only";

import { redirect } from "next/navigation";

import { Role } from "@/generated/prisma/enums";

import {
  requireUser,
  requirePageUser,
} from "@/lib/auth";

import {
  Permission,
  hasPermission,
  hasAllPermissions,
  hasAnyPermission,
} from "@/constants/permissions";

/* ========================================
   AUTHORIZATION ERROR
======================================== */

export class AuthorizationError extends Error {
  constructor(
    message = "Forbidden: Insufficient permissions."
  ) {
    super(message);

    this.name = "AuthorizationError";
  }
}

/* ========================================
   OPERATION-LEVEL PERMISSIONS
======================================== */

export async function requirePermission(
  permission: Permission
) {
  const user = await requireUser();

  if (!hasPermission(user.role, permission)) {
    throw new AuthorizationError();
  }

  return user;
}

export async function requireAllPermissions(
  permissions: readonly Permission[]
) {
  const user = await requireUser();

  if (!hasAllPermissions(user.role, permissions)) {
    throw new AuthorizationError();
  }

  return user;
}

export async function requireAnyPermission(
  permissions: readonly Permission[]
) {
  const user = await requireUser();

  if (!hasAnyPermission(user.role, permissions)) {
    throw new AuthorizationError();
  }

  return user;
}

/* ========================================
   PAGE-LEVEL PERMISSIONS
======================================== */

export async function requirePagePermission(
  permission: Permission
) {
  const user = await requirePageUser();

  if (!hasPermission(user.role, permission)) {
    redirect("/access-denied");
  }

  return user;
}

export async function requirePageAllPermissions(
  permissions: readonly Permission[]
) {
  const user = await requirePageUser();

  if (!hasAllPermissions(user.role, permissions)) {
    redirect("/access-denied");
  }

  return user;
}

/* ========================================
   EXISTING ROLE-BASED GUARDS
======================================== */

export async function requireRole(
  allowedRoles: readonly Role[]
) {
  const user = await requireUser();

  if (!allowedRoles.includes(user.role)) {
    throw new AuthorizationError();
  }

  return user;
}

export async function requirePageRole(
  allowedRoles: readonly Role[]
) {
  const user = await requirePageUser();

  if (!allowedRoles.includes(user.role)) {
    redirect("/access-denied");
  }

  return user;
}

/* ========================================
   ADMINISTRATOR GUARDS
======================================== */

export async function requireAdmin() {
  return requireRole([Role.SYSTEM_ADMIN]);
}

export async function requireAdminPage() {
  return requirePageRole([Role.SYSTEM_ADMIN]);
}