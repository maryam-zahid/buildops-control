import { ZodError } from "zod";

import { AuthorizationError } from "@/lib/permissions";

import type { ActionState } from "@/types/action.types";

/* ========================================
   SHARED SERVER ACTION ERROR MAPPING
   Same ActionState contract as the Module 1 user actions.
======================================== */

export class DomainError extends Error {
  field?: string;

  constructor(message: string, field?: string) {
    super(message);
    this.name = "DomainError";
    this.field = field;
  }
}

export function toActionState(
  error: unknown,
  fallbackMessage: string
): ActionState {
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

  if (error instanceof DomainError) {
    return {
      success: false,
      message: error.message,
      errors: error.field
        ? { [error.field]: [error.message] }
        : undefined,
    };
  }

  if (error instanceof AuthorizationError) {
    return {
      success: false,
      message: error.message.startsWith("Forbidden")
        ? "You do not have permission to perform this action."
        : error.message,
    };
  }

  console.error(fallbackMessage, error);

  return {
    success: false,
    message: fallbackMessage,
  };
}
