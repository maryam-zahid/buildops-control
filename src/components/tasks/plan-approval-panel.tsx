"use client";

import { useActionState } from "react";

import { approvePlanAction } from "@/actions/task.actions";

import Button from "@/components/ui/button";
import { CardHeader } from "@/components/ui/card";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";

import type { ActionState } from "@/types/action.types";
import type { ScheduleSummary } from "@/types/task.types";

const initialState: ActionState = { success: false, message: "" };

/* ========================================
   PLAN APPROVAL (Module 2, section H)
   First approval: baseline v1 and project Planning -> Active.
   Later: re-baseline with a reason. The PM sees the form;
   everyone else sees the baseline state only.
======================================== */

export default function PlanApprovalPanel({
  projectId,
  summary,
  canApprove,
}: {
  projectId: string;
  summary: ScheduleSummary;
  canApprove: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    approvePlanAction.bind(null, projectId),
    initialState
  );

  const hasBaseline = summary.baselineVersion > 0;
  const blocked = summary.approvalProblems.length > 0;
  const completed = summary.status === "COMPLETED";

  const description = hasBaseline
    ? `Baseline v${summary.baselineVersion} is the approved plan. The S-curve planned line and the baseline bars in the chart come from it; later changes move the current plan only.`
    : "The plan is not approved yet. Approving copies today's CPM dates into the schedule baseline. The project becomes active (workers can report progress) when this plan is approved and the Client has approved and locked the BOQ.";

  return (
    <section className="app-card space-y-4" aria-labelledby="plan-approval-title">
      <div id="plan-approval-title">
        <CardHeader
          title={hasBaseline ? "Approved Plan (Baseline)" : "Plan Approval"}
          description={description}
        />
      </div>

      {blocked && !completed && (
        <div className="rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm">
          <p className="font-semibold">Before the plan can be approved:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {summary.approvalProblems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </div>
      )}

      {canApprove && !completed && (
        <form action={formAction} className="space-y-4" aria-busy={pending}>
          <FormMessage state={state} />

          <fieldset disabled={pending || blocked} className="space-y-4">
            {hasBaseline && (
              <FormField
                name="baseline-reason"
                label="Reason for a new baseline"
                required
                description="For example: client added a basement, approved delay of 10 days. Saved in the audit log."
                errors={state.errors?.reason}
              >
                <textarea
                  id="baseline-reason"
                  name="reason"
                  rows={3}
                  maxLength={500}
                  required
                  className="app-input"
                  aria-invalid={Boolean(state.errors?.reason)}
                />
              </FormField>
            )}

            <Button type="submit" variant={hasBaseline ? "secondary" : "primary"}>
              {pending
                ? "Saving..."
                : hasBaseline
                  ? `Set baseline v${summary.baselineVersion + 1}`
                  : "Approve plan and set baseline"}
            </Button>
          </fieldset>
        </form>
      )}
    </section>
  );
}
