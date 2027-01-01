"use server";

import { revalidatePath } from "next/cache";

import { toActionState } from "@/lib/action-errors";
import { formFields } from "@/lib/form-data";

import { reportSiteIssue, resolveSiteIssue } from "@/services/site-issues.service";

import type { ActionState } from "@/types/action.types";

function revalidateIssues() {
  revalidatePath("/dashboard/site/issues");
  revalidatePath("/dashboard/projects", "layout");
  revalidatePath("/dashboard");
}

export async function reportSiteIssueAction(
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const issue = await reportSiteIssue(
      formFields(formData, [
        "taskId",
        "type",
        "description",
        "equipmentName",
        "equipmentId",
        "estimatedDelayDays",
      ])
    );

    revalidateIssues();

    revalidatePath("/dashboard/procurement/equipment", "layout");

    return {
      success: true,
      message: issue.equipmentUnderRepair
        ? `${issue.code} reported. ${issue.equipmentName} is now under repair in the Equipment Register.`
        : `${issue.code} reported. The task's supervisor and the Project Manager can see it now.`,
    };
  } catch (error) {
    return toActionState(error, "Unable to report the issue.");
  }
}

export async function resolveSiteIssueAction(
  issueId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const result = await resolveSiteIssue({
      issueId,
      ...formFields(formData, ["resolutionNote"]),
    });

    revalidateIssues();

    return { success: true, message: `${result.code} resolved.` };
  } catch (error) {
    return toActionState(error, "Unable to resolve the issue.");
  }
}
