"use server";

import { revalidatePath } from "next/cache";

import { toActionState } from "@/lib/action-errors";
import { formFields } from "@/lib/form-data";

import {
  addDelayLink,
  decideDelay,
  reportDelay,
  resolveDelay,
  reviewDelayLink,
  saveCorrectiveAction,
} from "@/services/delays.service";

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
    }, formData.getAll("photos").filter((value): value is File => value instanceof File));

    revalidateDelays();

    return {
      success: true,
      message: `${delay.code} reported with ${delay.linkCount} linked record${delay.linkCount === 1 ? "" : "s"}. The Project Manager reviews the causes.`,
    };
  } catch (error) {
    return toActionState(error, "Unable to report the delay.");
  }
}

/* ---------- Project Manager review ---------- */

function revalidateDelay(projectId: string, delayId: string) {
  revalidatePath(`/dashboard/projects/${projectId}/delays/${delayId}`);
  revalidatePath(`/dashboard/projects/${projectId}/delays`);
  revalidatePath(`/dashboard/projects/${projectId}/progress`);
  revalidatePath("/dashboard/site/issues");
}

export async function reviewDelayLinkAction(
  projectId: string,
  delayId: string,
  linkId: string,
  decision: "CONFIRM" | "REMOVE",
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await reviewDelayLink(projectId, { linkId, decision, ...formFields(formData, ["note"]) });
    revalidateDelay(projectId, delayId);
    return { success: true, message: decision === "CONFIRM" ? "Cause confirmed." : "Link removed." };
  } catch (error) {
    return toActionState(error, "Unable to update the link.");
  }
}

export async function addDelayLinkAction(
  projectId: string,
  delayId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const link = await addDelayLink(projectId, { delayId, ...formFields(formData, ["recordKey", "causeType"]) });
    revalidateDelay(projectId, delayId);
    return {
      success: true,
      message: link.status === "CONFIRMED" ? "Record linked and confirmed." : "Record linked as a suggestion for the Project Manager.",
    };
  } catch (error) {
    return toActionState(error, "Unable to link the record.");
  }
}

export async function decideDelayAction(
  projectId: string,
  delayId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const result = await decideDelay(projectId, { delayId, ...formFields(formData, ["decision", "note"]) });
    revalidateDelay(projectId, delayId);
    return { success: true, message: result.status === "CONFIRMED" ? "Delay confirmed." : "Delay dismissed." };
  } catch (error) {
    return toActionState(error, "Unable to decide the delay.");
  }
}

export async function saveCorrectiveActionAction(
  projectId: string,
  delayId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await saveCorrectiveAction(projectId, {
      delayId,
      ...formFields(formData, ["correctiveAction", "actionOwner", "actionDueDate"]),
    });
    revalidateDelay(projectId, delayId);
    return { success: true, message: "Corrective action saved." };
  } catch (error) {
    return toActionState(error, "Unable to save the corrective action.");
  }
}

export async function resolveDelayAction(
  projectId: string,
  delayId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await resolveDelay(projectId, { delayId, ...formFields(formData, ["note"]) });
    revalidateDelay(projectId, delayId);
    return { success: true, message: "Delay resolved." };
  } catch (error) {
    return toActionState(error, "Unable to resolve the delay.");
  }
}
