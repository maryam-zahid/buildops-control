"use server";

import { revalidatePath } from "next/cache";

import { toActionState } from "@/lib/action-errors";
import { formFields } from "@/lib/form-data";

import { recordMaterialRate } from "@/services/rates.service";

import type { ActionState } from "@/types/action.types";

export async function recordMaterialRateAction(_previousState: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const result = await recordMaterialRate(formFields(formData, ["materialId", "rate", "effectiveDate", "supplierId", "note"]));

    revalidatePath("/dashboard/procurement/rates");

    return { success: true, message: `Rate PKR ${result.rate} per ${result.unit} recorded for ${result.name}.` };
  } catch (error) {
    return toActionState(error, "Unable to record the rate.");
  }
}
