"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";

import { createUser } from "@/services/users.service";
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