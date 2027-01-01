"use server";

import { revalidatePath } from "next/cache";

import { toActionState } from "@/lib/action-errors";
import { formFields } from "@/lib/form-data";

import { deleteBoqItem, saveBoqItem } from "@/services/boq.service";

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
