import { z } from "zod";

import { Role } from "@/generated/prisma/enums";

import {
  isRegisteredPermission,
  isPermissionConfigurable,
} from "@/constants/permission-policy";

/* ========================================
   PERMISSION UPDATE VALIDATION
======================================== */

export const updateRolePermissionSchema = z
  .object({
    role: z.enum(Role),

    permissionKey: z.string().trim().min(1),

    operation: z.enum([
      "GRANT",
      "REVOKE",
      "RESTORE_DEFAULT",
    ]),
  })
  .superRefine((data, context) => {
    if (data.role === Role.SYSTEM_ADMIN) {
      context.addIssue({
        code: "custom",
        path: ["role"],
        message:
          "System Administrator permissions cannot be modified.",
      });

      return;
    }

    if (!isRegisteredPermission(data.permissionKey)) {
      context.addIssue({
        code: "custom",
        path: ["permissionKey"],
        message: "Invalid permission.",
      });

      return;
    }

    if (
      !isPermissionConfigurable(
        data.role,
        data.permissionKey
      )
    ) {
      context.addIssue({
        code: "custom",
        path: ["permissionKey"],
        message:
          "This permission cannot be modified for the selected role.",
      });
    }
  });

export type UpdateRolePermissionInput = z.infer<
  typeof updateRolePermissionSchema
>;