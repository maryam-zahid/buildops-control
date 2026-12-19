import "server-only";

import { redirect } from "next/navigation";

import { Role } from "@/generated/prisma/enums";

import {
  requireUser,
  requirePageUser,
} from "@/lib/auth";

import type {
  Permission,
} from "@/constants/permissions";

import {
  hasEffectivePermission,
  hasAllEffectivePermissions,
  hasAnyEffectivePermission,
} from "@/lib/permission-resolver";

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

  const allowed = await hasEffectivePermission(
    user.role,
    permission
  );

  if (!allowed) {
    throw new AuthorizationError();
  }

  return user;
}

export async function requireAllPermissions(
  permissions: readonly Permission[]
) {
  const user = await requireUser();

  const allowed = await hasAllEffectivePermissions(
    user.role,
    permissions
  );

  if (!allowed) {
    throw new AuthorizationError();
  }

  return user;
}

export async function requireAnyPermission(
  permissions: readonly Permission[]
) {
  const user = await requireUser();

  const allowed = await hasAnyEffectivePermission(
    user.role,
    permissions
  );

  if (!allowed) {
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

  const allowed = await hasEffectivePermission(
    user.role,
    permission
  );

  if (!allowed) {
    redirect("/access-denied");
  }

  return user;
}

export async function requirePageAllPermissions(
  permissions: readonly Permission[]
) {
  const user = await requirePageUser();

  const allowed = await hasAllEffectivePermissions(
    user.role,
    permissions
  );

  if (!allowed) {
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