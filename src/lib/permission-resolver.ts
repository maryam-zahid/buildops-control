import "server-only";

import { Role } from "@/generated/prisma/enums";

import { prisma } from "@/lib/prisma";

import {
  allPermissions,
  getPermissionsByRole,
  type Permission,
} from "@/constants/permissions";

import {
  isRegisteredRole,
  isRegisteredPermission,
  isMandatoryPermission,
  isPermissionAllowedForRole,
  isPermissionConfigurable,
} from "@/constants/permission-policy";

/* ========================================
   EFFECTIVE ROLE PERMISSIONS
======================================== */

export async function getEffectivePermissions(
  role: Role
): Promise<Permission[]> {
  // Reject unregistered roles.

  if (!isRegisteredRole(role)) {
    return [];
  }

  // Administrators always receive all registered permissions.

  if (role === Role.SYSTEM_ADMIN) {
    return [...allPermissions];
  }
  // Start with registered default permissions.

  const effectivePermissions = new Set<Permission>(
    getPermissionsByRole(role).filter(
      (permission) =>
        isPermissionAllowedForRole(role, permission)
    )
  );

  // Ensure mandatory permissions remain enabled.

  for (const permission of allPermissions) {
    if (isMandatoryPermission(permission)) {
      effectivePermissions.add(permission);
    }
  }

  // Retrieve database permission overrides.

  const overrides = await prisma.rolePermission.findMany({
    where: {
      role,
    },

    select: {
      permissionKey: true,
      isGranted: true,
    },
  });

  // Apply only valid and configurable overrides.

  for (const override of overrides) {
    const permission = override.permissionKey;

    if (!isRegisteredPermission(permission)) {
      continue;
    }

    if (!isPermissionAllowedForRole(role, permission)) {
      continue;
    }

    if (!isPermissionConfigurable(role, permission)) {
      continue;
    }

    if (override.isGranted) {
      effectivePermissions.add(permission);
    } else {
      effectivePermissions.delete(permission);
    }
  }

  return allPermissions.filter((permission) =>
    effectivePermissions.has(permission)
  );
}

/* ========================================
   EFFECTIVE PERMISSION HELPERS
======================================== */

export async function hasEffectivePermission(
  role: Role,
  permission: Permission
): Promise<boolean> {
  const permissions = await getEffectivePermissions(role);

  return permissions.includes(permission);
}

export async function hasAllEffectivePermissions(
  role: Role,
  requiredPermissions: readonly Permission[]
): Promise<boolean> {
  const permissions = await getEffectivePermissions(role);

  return requiredPermissions.every((permission) =>
    permissions.includes(permission)
  );
}

export async function hasAnyEffectivePermission(
  role: Role,
  requiredPermissions: readonly Permission[]
): Promise<boolean> {
  const permissions = await getEffectivePermissions(role);

  return requiredPermissions.some((permission) =>
    permissions.includes(permission)
  );
}