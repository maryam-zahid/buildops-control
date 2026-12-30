"use server";

import { revalidatePath } from "next/cache";

import { toActionState } from "@/lib/action-errors";
import { formFields } from "@/lib/form-data";

import { reportDelay } from "@/services/delays.service";

import type { ActionState } from "@/types/action.types";

function revalidateDelays() {
  revalidatePath("/dashboard/site/issues");
  revalidatePath("/dashboard/projects", "layout");
  revalidatePath("/dashboard");
}

export async function reportDelayAction(
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const delay = await reportDelay({
      ...formFields(formData, ["taskId", "causeType", "description", "estimatedDays", "siteIssueId"]),
      suggestionKeys: formData.getAll("suggestionKeys").filter((value): value is string => typeof value === "string"),
    });

    revalidateDelays();

    return {
      success: true,
      message: `${delay.code} reported with ${delay.linkCount} linked record${delay.linkCount === 1 ? "" : "s"}. The Project Manager reviews the causes.`,
    };
  } catch (error) {
    return toActionState(error, "Unable to report the delay.");
  }
}
