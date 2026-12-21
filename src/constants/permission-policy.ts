import { Role } from "@/generated/prisma/enums";

import {
  Permission,
  allPermissions,
  getPermissionsByRole,
} from "@/constants/permissions";

/* ========================================
   MANDATORY PERMISSIONS
======================================== */

export const mandatoryPermissions: readonly Permission[] =
  Object.freeze([
    Permission.DASHBOARD_VIEW,
  ]);

/* ========================================
   PROTECTED ADMINISTRATOR PERMISSIONS
======================================== */

export const protectedAdminPermissions: readonly Permission[] =
  Object.freeze([
    Permission.ADMINISTRATION_VIEW,

    Permission.USER_VIEW,
    Permission.USER_CREATE,
    Permission.USER_UPDATE,
    Permission.USER_ASSIGN_ROLE,
    Permission.USER_CHANGE_STATUS,

    Permission.AUDIT_VIEW,

    Permission.PERMISSION_VIEW,
    Permission.PERMISSION_MANAGE,

    Permission.PROJECT_MEMBER_MANAGE,
    Permission.PROJECT_CREATE,
  ]);

/* ========================================
   CONFIGURABLE ROLE BOUNDARIES
======================================== */

export const configurableRolePermissions: Readonly<
  Record<Role, readonly Permission[]>
> = {
  [Role.SYSTEM_ADMIN]: [],

  [Role.PROJECT_MANAGER]: [],

  [Role.SITE_SUPERVISOR]: [],

  [Role.WORKER]: [],

  [Role.PROCUREMENT_OFFICER]: [],

  [Role.ARCHITECT]: [],

  [Role.CLIENT]: [],
};

/* ========================================
   PERMISSION POLICY HELPERS
======================================== */
export function isRegisteredRole(
  value: unknown
): value is Role {
  return Object.values(Role).some(
    (role) => role === value
  );
}
export function isRegisteredPermission(
  value: string
): value is Permission {
  return allPermissions.some(
    (permission) => permission === value
  );
}

export function isMandatoryPermission(
  permission: Permission
): boolean {
  return mandatoryPermissions.includes(permission);
}

export function isProtectedAdminPermission(
  permission: Permission
): boolean {
  return protectedAdminPermissions.includes(permission);
}

export function isPermissionAllowedForRole(
  role: Role,
  permission: Permission
): boolean {
  if (!isRegisteredRole(role)) {
    return false;
  }

  if (!isRegisteredPermission(permission)) {
    return false;
  }

  if (role === Role.SYSTEM_ADMIN) {
    return true;
  }

  if (isProtectedAdminPermission(permission)) {
    return false;
  }

  if (isMandatoryPermission(permission)) {
    return true;
  }

  return (
    getPermissionsByRole(role).includes(permission) ||
    configurableRolePermissions[role].includes(permission)
  );
}

export function isPermissionConfigurable(
  role: Role,
  permission: Permission
): boolean {
  if (!isRegisteredRole(role)) {
    return false;
  }

  if (role === Role.SYSTEM_ADMIN) {
    return false;
  }

  if (!isRegisteredPermission(permission)) {
    return false;
  }

  if (isMandatoryPermission(permission)) {
    return false;
  }

  if (isProtectedAdminPermission(permission)) {
    return false;
  }

  return configurableRolePermissions[role].includes(
    permission
  );
}