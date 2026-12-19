import "server-only";

import { Role } from "@/generated/prisma/enums";

import { prisma } from "@/lib/prisma";

import {
  requirePermission,
} from "@/lib/permissions";

import {
  Permission,
  allPermissions,
  getPermissionsByRole,
} from "@/constants/permissions";

import {
  isRegisteredPermission,
  isMandatoryPermission,
  isProtectedAdminPermission,
  isPermissionAllowedForRole,
  isPermissionConfigurable,
} from "@/constants/permission-policy";

import {
  getEffectivePermissions,
} from "@/lib/permission-resolver";

import {
  updateRolePermissionSchema,
} from "@/validations/permission.schema";

import {
  createAuditLog,
} from "@/services/audit.service";

/* ========================================
   GET ROLE PERMISSION DETAILS
======================================== */

export async function getRolePermissionDetails(
  role: Role
) {
  await requirePermission(
    Permission.PERMISSION_VIEW
  );

  const effectivePermissions =
    await getEffectivePermissions(role);

  const defaultPermissions =
    getPermissionsByRole(role);

  const overrides =
    role === Role.SYSTEM_ADMIN
      ? []
      : await prisma.rolePermission.findMany({
          where: {
            role,
          },

          select: {
            permissionKey: true,
            isGranted: true,
          },
        });

  const overrideMap = new Map(
    overrides.map((override) => [
      override.permissionKey,
      override.isGranted,
    ])
  );

  return allPermissions.map((permission) => {
    const configurable =
      isPermissionConfigurable(role, permission);

    return {
      permissionKey: permission,

      isGranted:
        effectivePermissions.includes(permission),

      defaultGranted:
        defaultPermissions.includes(permission) ||
        isMandatoryPermission(permission),

      isMandatory:
        isMandatoryPermission(permission),

      isProtected:
        role === Role.SYSTEM_ADMIN ||
        isProtectedAdminPermission(permission),

      isAllowed:
        isPermissionAllowedForRole(
          role,
          permission
        ),

      isConfigurable: configurable,

      override: configurable
        ? overrideMap.get(permission) ?? null
        : null,
    };
  });
}

/* ========================================
   GET ALL ROLE PERMISSIONS
======================================== */

export async function getPermissionMatrix() {
  await requirePermission(
    Permission.PERMISSION_VIEW
  );

  return Promise.all(
    Object.values(Role).map(async (role) => ({
      role,

      permissions:
        await getRolePermissionDetails(role),
    }))
  );
}

/* ========================================
   UPDATE ROLE PERMISSION
======================================== */

export async function updateRolePermission(
  input: unknown
) {
  const actor = await requirePermission(
    Permission.PERMISSION_MANAGE
  );

  const data =
    updateRolePermissionSchema.parse(input);

  const permission = data.permissionKey;

  if (!isRegisteredPermission(permission)) {
    throw new Error("Invalid permission.");
  }

  if (
    !isPermissionConfigurable(
      data.role,
      permission
    )
  ) {
    throw new Error(
      "This permission cannot be modified."
    );
  }

  return prisma.$transaction(
    async (tx) => {
      const existing =
        await tx.rolePermission.findUnique({
          where: {
            role_permissionKey: {
              role: data.role,
              permissionKey: permission,
            },
          },
        });

      const previousOverride =
        existing?.isGranted ?? null;

      const defaultGranted =
        getPermissionsByRole(data.role).includes(
          permission
        );

      const previousGranted =
        previousOverride ?? defaultGranted;

      const nextOverride =
        data.operation === "RESTORE_DEFAULT"
          ? null
          : data.operation === "GRANT";

      const nextGranted =
        nextOverride ?? defaultGranted;

      /* Prevent unnecessary database writes */

      if (previousOverride === nextOverride) {
        return {
          changed: false,
          role: data.role,
          permissionKey: permission,
          isGranted: previousGranted,
        };
      }

      /* Restore default permission */

      if (nextOverride === null) {
        await tx.rolePermission.deleteMany({
          where: {
            role: data.role,
            permissionKey: permission,
          },
        });
      } else {
        /* Grant or revoke permission */

        await tx.rolePermission.upsert({
          where: {
            role_permissionKey: {
              role: data.role,
              permissionKey: permission,
            },
          },

          create: {
            role: data.role,
            permissionKey: permission,
            isGranted: nextOverride,
            updatedById: actor.id,
          },

          update: {
            isGranted: nextOverride,
            updatedById: actor.id,
          },
        });
      }

      /* Record permission change */

      await createAuditLog(
        {
          actorId: actor.id,

          action: "ROLE_PERMISSION_UPDATED",

          entityType: "ROLE_PERMISSION",

          entityId: `${data.role}:${permission}`,

          description:
            `${data.operation}: ${permission} ` +
            `for ${data.role}.`,

          metadata: {
            role: data.role,

            permissionKey: permission,

            operation: data.operation,

            previousOverride,

            nextOverride,

            previousGranted,

            nextGranted,
          },
        },
        tx
      );

      return {
        changed: true,

        role: data.role,

        permissionKey: permission,

        isGranted: nextGranted,
      };
    },
    {
      isolationLevel: "Serializable",
    }
  );
}