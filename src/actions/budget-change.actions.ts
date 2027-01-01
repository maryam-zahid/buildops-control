"use server";

import { revalidatePath } from "next/cache";

import { toActionState } from "@/lib/action-errors";
import { formFields } from "@/lib/form-data";

import { decideBudgetChangeAsClient, decideBudgetChangeAsPm, requestBudgetChange } from "@/services/budget-changes.service";

import type { ActionState } from "@/types/action.types";

function revalidateBudget(projectId: string) {
  revalidatePath(`/dashboard/projects/${projectId}`, "layout");
  revalidatePath("/dashboard");
}

export async function requestBudgetChangeAction(projectId: string, _previousState: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const request = await requestBudgetChange(projectId, formFields(formData, ["itemCode", "amount", "reason"]));

    revalidateBudget(projectId);

    return { success: true, message: `${request.code} sent to the Project Manager.` };
  } catch (error) {
    return toActionState(error, "Unable to raise the budget change request.");
  }
}

export async function decideBudgetChangeAction(
  projectId: string,
  requestId: string,
  stage: "PM" | "CLIENT",
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const input = formFields(formData, ["decision", "note"]);
    const result = stage === "PM" ? await decideBudgetChangeAsPm(projectId, requestId, input) : await decideBudgetChangeAsClient(projectId, requestId, input);

    revalidateBudget(projectId);

    const message =
      result.outcome === "REJECTED"
        ? `${result.code} rejected.`
        : result.outcome === "PENDING_CLIENT"
          ? `${result.code} needs the Client's approval: the new total would be above the approved limit.`
          : `${result.code} approved. BOQ v${result.versionNumber} is now the current budget.`;

    return { success: true, message };
  } catch (error) {
    return toActionState(error, "Unable to record the decision.");
  }
}
