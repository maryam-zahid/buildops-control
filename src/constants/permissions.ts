import { Role } from "@/generated/prisma/enums";

/* ========================================
   PERMISSION DEFINITIONS
======================================== */

export const Permission = {
  DASHBOARD_VIEW: "DASHBOARD_VIEW",

  ADMINISTRATION_VIEW: "ADMINISTRATION_VIEW",

  USER_VIEW: "USER_VIEW",
  USER_CREATE: "USER_CREATE",
  USER_UPDATE: "USER_UPDATE",
  USER_ASSIGN_ROLE: "USER_ASSIGN_ROLE",
  USER_CHANGE_STATUS: "USER_CHANGE_STATUS",

  AUDIT_VIEW: "AUDIT_VIEW",

  PERMISSION_VIEW: "PERMISSION_VIEW",
  PERMISSION_MANAGE: "PERMISSION_MANAGE",
} as const;

export type Permission =
  (typeof Permission)[keyof typeof Permission];

/* ========================================
   ALL REGISTERED PERMISSIONS
======================================== */

export const allPermissions: readonly Permission[] =
  Object.freeze(Object.values(Permission));

/* ========================================
   ROLE-PERMISSION MAPPING
======================================== */

export const rolePermissions: Readonly<
  Record<Role, readonly Permission[]>
> = {
  [Role.SYSTEM_ADMIN]: allPermissions,

  [Role.PROJECT_MANAGER]: [
    Permission.DASHBOARD_VIEW,
  ],

  [Role.SITE_SUPERVISOR]: [
    Permission.DASHBOARD_VIEW,
  ],

  [Role.WORKER]: [
    Permission.DASHBOARD_VIEW,
  ],

  [Role.PROCUREMENT_OFFICER]: [
    Permission.DASHBOARD_VIEW,
  ],

  [Role.ARCHITECT]: [
    Permission.DASHBOARD_VIEW,
  ],

  [Role.CLIENT]: [
    Permission.DASHBOARD_VIEW,
  ],
};

/* ========================================
   PERMISSION HELPERS
======================================== */

export function getPermissionsByRole(
  role: Role
): readonly Permission[] {
  return rolePermissions[role] ?? [];
}

export function hasPermission(
  role: Role,
  permission: Permission
): boolean {
  return getPermissionsByRole(role).includes(
    permission
  );
}

export function hasAllPermissions(
  role: Role,
  permissions: readonly Permission[]
): boolean {
  return permissions.every((permission) =>
    hasPermission(role, permission)
  );
}

export function hasAnyPermission(
  role: Role,
  permissions: readonly Permission[]
): boolean {
  return permissions.some((permission) =>
    hasPermission(role, permission)
  );
}