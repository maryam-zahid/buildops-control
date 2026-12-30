"use server";

import { revalidatePath } from "next/cache";

import { toActionState } from "@/lib/action-errors";
import { formFields } from "@/lib/form-data";

import { recordHoldPointInspection } from "@/services/inspections.service";

import type { ActionState } from "@/types/action.types";

export async function recordHoldPointInspectionAction(
  projectId: string,
  taskId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const result = await recordHoldPointInspection(projectId, {
      taskId,
      ...formFields(formData, ["result", "notes", "failureReason"]),
    });

    // Task status affects schedule, progress, successors and site lists.
    revalidatePath(`/dashboard/projects/${projectId}`, "layout");
    revalidatePath("/dashboard/site", "layout");
    revalidatePath("/dashboard");

    return {
      success: true,
      message:
        result.result === "PASS"
          ? `${result.code} recorded: inspection passed and the task is completed.`
          : `${result.code} recorded: inspection failed. The task is back In Progress for correction and re-inspection.`,
    };
  } catch (error) {
    return toActionState(error, "Unable to record the inspection.");
  }
}
