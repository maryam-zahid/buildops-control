"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { decideBoqAction, submitBoqAction } from "@/actions/boq.actions";

import Button from "@/components/ui/button";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";

import { formatPKR } from "@/constants/format";
import { formatDate } from "@/constants/project";

import type { ActionState } from "@/types/action.types";
import type { ProjectBoq } from "@/types/boq-live.types";

const initialState: ActionState = { success: false, message: "" };

/* Submit (PM) and Approve & Lock / Request changes (Client). */

export default function BoqWorkflowPanel({ boq, canSubmit }: { boq: ProjectBoq; canSubmit: boolean }) {
  const router = useRouter();
  const [submitState, setSubmitState] = useState<ActionState>(initialState);
  const [submitting, startTransition] = useTransition();
  const [decision, setDecision] = useState("APPROVE");
  const [state, action, pending] = useActionState(async (previous: ActionState, formData: FormData) => {
    const result = await decideBoqAction(boq.project.id, previous, formData);
    if (result.success) router.refresh();
    return result;
  }, initialState);
  const current = boq.current;

  function submit() {
    startTransition(async () => {
      const result = await submitBoqAction(boq.project.id);
      setSubmitState(result);
      if (result.success) router.refresh();
    });
  }

  const missing = [
    !boq.project.scheduleApproved && "schedule baseline (the PM approves the plan)",
    !boq.costLocked && "cost baseline (the Client approves and locks the BOQ)",
  ].filter(Boolean);

  return (
    <div className="space-y-4 text-sm">
      <FormMessage state={submitState} />
      <FormMessage state={state} />

      {current?.submittedAt && (
        <p className="text-muted">
          Submitted {formatDate(current.submittedAt)} by {current.submittedBy}
          {current.status === "LOCKED" && current.decidedAt && ` · approved and locked ${formatDate(current.decidedAt)} by ${current.decidedBy}`}
        </p>
      )}

      {boq.project.status === "PLANNING" && missing.length > 0 && (
        <p role="status" className="rounded-lg border border-info/30 bg-info/10 p-3">
          The project becomes active when both baselines are approved. Still needed: {missing.join(" and ")}.
        </p>
      )}

      {canSubmit && (
        <div className="flex flex-col gap-3 tablet:flex-row tablet:items-center tablet:justify-between">
          <p>When the BOQ is complete, send it to the Client. You cannot edit it while it waits for approval.</p>
          <Button type="button" disabled={submitting} onClick={submit}>
            {submitting ? "Submitting..." : "Submit for Client Approval"}
          </Button>
        </div>
      )}

      {current?.status === "SUBMITTED" && !boq.canDecide && (
        <p className="text-muted">Waiting for the Client to approve and lock the BOQ or ask for changes.</p>
      )}

      {boq.canDecide && current && (
        <form action={action} className="space-y-4 rounded-lg border border-border p-4">
          <p className="font-semibold">
            Your decision on BOQ version {current.versionNumber} ({formatPKR(current.total)})
          </p>
          <fieldset className="flex flex-col gap-2 tablet:flex-row tablet:gap-6">
            <label className="flex min-h-11 items-center gap-2">
              <input type="radio" name="decision" value="APPROVE" checked={decision === "APPROVE"} onChange={() => setDecision("APPROVE")} className="size-4" />
              Approve and Lock (this becomes the cost baseline)
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input type="radio" name="decision" value="REQUEST_CHANGES" checked={decision === "REQUEST_CHANGES"} onChange={() => setDecision("REQUEST_CHANGES")} className="size-4" />
              Request Changes
            </label>
          </fieldset>
          <FormField name="note" label={decision === "APPROVE" ? "Note (optional)" : "What should change?"} required={decision !== "APPROVE"} errors={state.errors?.note}>
            <textarea id="note" name="note" rows={3} className="app-input" />
          </FormField>
          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving..." : decision === "APPROVE" ? "Approve and Lock" : "Request Changes"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
