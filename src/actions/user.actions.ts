"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";

import {
  createUser,
  updateUser,
  updateUserStatus,
  UserManagementError,
} from "@/services/users.service";
import type { ActionState } from "@/types/action.types";

export async function createUserAction(
  previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
   const input = {
  firstName: formData.get("firstName"),
  lastName: formData.get("lastName"),
  email: formData.get("email"),
  phoneNumber: formData.get("phoneNumber") ?? "",
  password: formData.get("password"),
  role: formData.get("role"),
};

    await createUser(input);
  } catch (error) {
    if (error instanceof ZodError) {
      const errors: Record<string, string[]> = {};

      for (const issue of error.issues) {
        const field = String(issue.path[0] ?? "form");

        if (!errors[field]) {
          errors[field] = [];
        }

        errors[field].push(issue.message);
      }

      return {
        success: false,
        message: "Please correct the highlighted fields.",
        errors,
      };
    }

    if (
      error instanceof Error &&
      error.message ===
        "A user with this email already exists."
    ) {
      return {
        success: false,
        message: "A user with this email already exists.",
        errors: {
          email: ["This email is already registered."],
        },
      };
    }

    return {
      success: false,
      message:
        "Unable to create user. Check your permissions and account details, or contact the administrator.",
    };
  }

  revalidatePath("/dashboard/admin/users");

  return {
    success: true,
    message: "User created successfully.",
  };
}

export async function updateUserAction(
  userId: string,
  previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  void previousState;

  try {
    const input = {
      firstName: formData.get("firstName"),
      lastName: formData.get("lastName"),

      phoneNumber:
        formData.get("phoneNumber") ?? "",

      role: formData.get("role"),
    };

    const result = await updateUser(
      userId,
      input
    );

    revalidatePath("/dashboard/admin/users");

    revalidatePath(
      `/dashboard/admin/users/${userId}/edit`
    );

    revalidatePath("/dashboard/admin");

    revalidatePath("/dashboard");

    if (result.identitySyncPending) {
      return {
        success: true,
        message:
          "User information is saved, but Clerk name synchronization failed. Save again to retry synchronization.",
      };
    }

    return {
      success: true,

      message: result.changed
        ? "User information updated successfully."
        : "User information is already up to date.",
    };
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
          "Please correct the highlighted fields.",
        errors,
      };
    }

    if (error instanceof UserManagementError) {
      return {
        success: false,
        message: error.message,
      };
    }

    console.error(
      "User update failed:",
      error instanceof Error
        ? error.name
        : "Unknown error"
    );

    return {
      success: false,
      message:
        "Unable to update user. Please try again.",
    };
  }
}

export async function updateUserStatusAction(
  userId: string,
  isActive: boolean
): Promise<ActionState> {
  try {
    const result = await updateUserStatus({
      userId,
      isActive,
    });

    revalidatePath("/dashboard/admin/users");

    revalidatePath("/dashboard/admin");

    revalidatePath(
      `/dashboard/admin/users/${userId}/edit`
    );

    if (result.identitySyncPending) {
      return {
        success: true,
        message:
          "Application access is disabled, but Clerk account synchronization failed. Contact the administrator to retry synchronization.",
      };
    }

    if (!result.changed) {
      return {
        success: true,
        message: result.isActive
          ? "User account is already active."
          : "User account is already inactive.",
      };
    }

    return {
      success: true,

      message: result.isActive
        ? "User activated successfully."
        : "User deactivated successfully.",
    };
  } catch (error) {
    if (error instanceof UserManagementError) {
      return {
        success: false,
        message: error.message,
      };
    }

    if (error instanceof ZodError) {
      return {
        success: false,
        message:
          "Invalid account status request.",
      };
    }

    console.error(
      "Account status update failed:",
      error instanceof Error
        ? error.name
        : "Unknown error"
    );

    return {
      success: false,
      message:
        "Unable to update account status. Please try again.",
    };
  }
}