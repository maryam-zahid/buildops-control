"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { toActionState } from "@/lib/action-errors";
import { formFields, formFiles, formText } from "@/lib/form-data";

import {
  addEvidence,
  submitProgress,
} from "@/services/progress-reports.service";
import { reviewProgressReport } from "@/services/verification.service";
import { saveDailyReport } from "@/services/daily-reports.service";

import type { ActionState } from "@/types/action.types";

function revalidateSiteWork() {
  revalidatePath("/dashboard", "layout");
}

export async function submitProgressAction(
  taskId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await submitProgress(
      {
        taskId,
        ...formFields(formData, ["workDate", "quantity", "note", "delayReason"]),
      },
      formFiles(formData, "photos")
    );
  } catch (error) {
    return toActionState(error, "Unable to submit progress.");
  }

  revalidateSiteWork();

  redirect("/dashboard/site/submissions");
}

export async function addEvidenceAction(
  reportId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await addEvidence(
      { reportId, note: formText(formData, "note") },
      formFiles(formData, "photos")
    );

    revalidateSiteWork();

    return {
      success: true,
      message: "Evidence added. The report is back in the verification queue.",
    };
  } catch (error) {
    return toActionState(error, "Unable to add evidence.");
  }
}

export async function reviewProgressAction(
  reportId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const result = await reviewProgressReport({
      reportId,
      ...formFields(formData, ["decision", "verifiedQuantity", "feedback"]),
    });

    revalidateSiteWork();

    const messages: Record<string, string> = {
      VERIFIED: "Progress verified. Task progress has been updated.",
      REJECTED: "Report rejected. The worker can see your feedback.",
      EVIDENCE_REQUESTED: "More evidence requested from the worker.",
    };

    return { success: true, message: messages[result.status] ?? "Report reviewed." };
  } catch (error) {
    return toActionState(error, "Unable to review the report.");
  }
}

export async function saveDailyReportAction(
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const result = await saveDailyReport(
      formFields(formData, [
        "projectId",
        "reportDate",
        "manpowerCount",
        "materialNote",
        "equipmentNote",
        "issues",
        "workPerformed",
        "weather",
        "remarks",
      ])
    );

    revalidatePath("/dashboard/site/daily-reports");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: result.updated
        ? "Daily site report updated."
        : "Daily site report submitted.",
    };
  } catch (error) {
    return toActionState(error, "Unable to save the daily site report.");
  }
}
