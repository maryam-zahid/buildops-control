"use server";

import { revalidatePath } from "next/cache";

import { toActionState } from "@/lib/action-errors";
import { formFields } from "@/lib/form-data";

import { decideBoq, deleteBoqItem, saveBoqItem, submitBoq } from "@/services/boq.service";

import type { ActionState } from "@/types/action.types";

const itemKeys = [
  "code",
  "phase",
  "description",
  "unit",
  "isLumpSum",
  "quantity",
  "labourRate",
  "otherRate",
  "lumpSumMaterial",
  "lumpSumLabour",
  "lumpSumOther",
  "taskId",
  "rateLines",
] as const;

async function revalidateBoq(projectId: string) {
  revalidatePath(`/dashboard/projects/${projectId}`, "layout");
  revalidatePath("/dashboard");
}

export async function saveBoqItemAction(
  projectId: string,
  itemId: string | null,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const item = await saveBoqItem(projectId, itemId, formFields(formData, itemKeys));

    await revalidateBoq(projectId);

    return { success: true, message: `BOQ item ${item.code} ${itemId ? "updated" : "added"}.` };
  } catch (error) {
    return toActionState(error, "Unable to save the BOQ item.");
  }
}

export async function deleteBoqItemAction(projectId: string, itemId: string): Promise<ActionState> {
  try {
    const item = await deleteBoqItem(projectId, itemId);

    await revalidateBoq(projectId);

    return { success: true, message: `BOQ item ${item.code} removed.` };
  } catch (error) {
    return toActionState(error, "Unable to remove the BOQ item.");
  }
}

export async function submitBoqAction(projectId: string): Promise<ActionState> {
  try {
    const result = await submitBoq(projectId);

    await revalidateBoq(projectId);

    return { success: true, message: `BOQ v${result.versionNumber} submitted to the Client for approval.` };
  } catch (error) {
    return toActionState(error, "Unable to submit the BOQ.");
  }
}

export async function decideBoqAction(projectId: string, _previousState: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const result = await decideBoq(projectId, formFields(formData, ["decision", "note"]));

    await revalidateBoq(projectId);

    if (!result.locked) {
      return { success: true, message: "Changes requested. The Project Manager will revise the BOQ and submit it again." };
    }

    return {
      success: true,
      message: result.activated
        ? `BOQ v${result.versionNumber} approved and locked. Both baselines are approved, so the project is now active.`
        : `BOQ v${result.versionNumber} approved and locked as the cost baseline.${result.missing.length ? ` The project becomes active after the ${result.missing.join(" and ")}.` : ""}`,
    };
  } catch (error) {
    return toActionState(error, "Unable to record your decision.");
  }
}
