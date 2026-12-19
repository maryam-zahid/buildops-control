"use server";

import { revalidatePath } from "next/cache";

import { ZodError } from "zod";

import {
  updateRolePermission,
} from "@/services/permissions.service";

import {
  AuthorizationError,
} from "@/lib/permissions";

import type {
  ActionState,
} from "@/types/action.types";

/* ========================================
   UPDATE ROLE PERMISSION ACTION
======================================== */

export async function updateRolePermissionAction(
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  let changed: boolean;

  try {
    const result = await updateRolePermission({
      role: formData.get("role"),

      permissionKey:
        formData.get("permissionKey"),

      operation:
        formData.get("operation"),
    });

    changed = result.changed;
  } catch (error) {
    if (error instanceof ZodError) {
      const errors: Record<string, string[]> = {};

      for (const issue of error.issues) {
        const field = String(
          issue.path[0] ?? "form"
        );

        if (!errors[field]) {
          errors[field] = [];
        }

        errors[field].push(issue.message);
      }

      return {
        success: false,

        message:
          "Please review the permission request.",

        errors,
      };
    }

    if (error instanceof AuthorizationError) {
      return {
        success: false,

        message:
          "You are not authorized to modify permissions.",
      };
    }

    console.error(
      "Permission update failed:",
      error
    );

    return {
      success: false,

      message:
        "Unable to update permission. Please try again.",
    };
  }

  if (changed) {
    revalidatePath(
      "/dashboard/admin/permissions"
    );

    revalidatePath(
      "/dashboard",
      "layout"
    );
  }

  return {
    success: true,

    message: changed
      ? "Permission updated successfully."
      : "No permission changes were required.",
  };
}