"use client";

import { useActionState, useState } from "react";

import { recordHoldPointInspectionAction } from "@/actions/inspection.actions";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";
import StatusText from "@/components/ui/status-text";

import type { ActionState } from "@/types/action.types";
import type { HoldPointPanelData } from "@/types/inspection.types";

/* ========================================
   HOLD-POINT INSPECTION (G5, LIVE)
   Shown on Task Details when the task requires a hold point.
   The task's Site Supervisor records PASS or FAIL; everyone with
   access sees the status and the full inspection history.
======================================== */

const initialState: ActionState = { success: false, message: "" };

const dateTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Karachi",
});

function statusLine(data: HoldPointPanelData) {
  if (data.taskStatus === "COMPLETED") {
    return { text: "Inspection passed. The task is completed.", color: "text-success" };
  }

  if (data.taskStatus === "AWAITING_INSPECTION") {
    return { text: "All work is verified. Waiting for the hold-point inspection.", color: "text-warning" };
  }

  if (data.history[0]?.result === "FAIL") {
    return {
      text: "Last inspection failed. Correct the work on site, then re-inspect. Verified quantity stays as it is.",
      color: "text-danger",
    };
  }

  return {
    text: "The inspection is recorded once all planned work is verified (100%). Dependent tasks stay blocked until it passes.",
    color: "text-muted",
  };
}

export default function HoldPointPanel({
  projectId,
  taskId,
  data,
}: {
  projectId: string;
  taskId: string;
  data: HoldPointPanelData;
}) {
  const [state, formAction, pending] = useActionState(
    recordHoldPointInspectionAction.bind(null, projectId, taskId),
    initialState
  );
  const [result, setResult] = useState<"" | "PASS" | "FAIL">("");
  const [handledState, setHandledState] = useState(state);

  if (state !== handledState) {
    setHandledState(state);

    if (state.success) {
      setResult("");
    }
  }

  const line = statusLine(data);
  const isReinspection = data.history.length > 0;

  return (
    <Card id="hold-point-inspection" className="scroll-mt-24 space-y-5">
      <CardHeader
        title="Hold-point Inspection"
        description="Verified progress and inspection approval are separate: verification counts the work, the inspection decides whether the task may be completed."
      />

      <p className={`text-sm font-semibold ${line.color}`}>{line.text}</p>

      {data.canRecord ? (
        <form action={formAction} className="space-y-4" aria-busy={pending}>
          <FormMessage state={state} />

          <fieldset disabled={pending} className="min-w-0 space-y-4">
            <legend className="app-label mb-2">
              {isReinspection ? `Re-inspection (attempt ${data.history.length + 1})` : "Inspection result"}
            </legend>

            <div className="flex flex-col gap-3 tablet:flex-row">
              {(["PASS", "FAIL"] as const).map((value) => (
                <label
                  key={value}
                  className={`flex min-h-11 flex-1 cursor-pointer items-center gap-3 rounded-lg border px-4 py-2 text-sm font-semibold ${
                    result === value
                      ? value === "PASS"
                        ? "border-success bg-success/10"
                        : "border-danger bg-danger/10"
                      : "border-border bg-surface hover:bg-surface-hover"
                  }`}
                >
                  <input
                    type="radio"
                    name="result"
                    value={value}
                    required
                    checked={result === value}
                    onChange={() => setResult(value)}
                  />
                  {value === "PASS" ? "PASS — complete the task" : "FAIL — return for correction"}
                </label>
              ))}
            </div>
            {state.errors?.result && (
              <p className="text-sm text-danger">{state.errors.result.join(" ")}</p>
            )}

            {result === "FAIL" && (
              <FormField
                name="failureReason"
                label="Rejection reason"
                required
                description="What must be corrected before re-inspection, e.g. cover blocks missing at grid B2."
                errors={state.errors?.failureReason}
              >
                <textarea
                  id="failureReason"
                  name="failureReason"
                  rows={3}
                  minLength={5}
                  maxLength={1000}
                  required
                  className="app-input"
                  aria-invalid={Boolean(state.errors?.failureReason)}
                />
              </FormField>
            )}

            <FormField name="notes" label="Notes" errors={state.errors?.notes}>
              <textarea id="notes" name="notes" rows={2} maxLength={1000} className="app-input" />
            </FormField>

            <Button type="submit" disabled={pending || result === ""} variant={result === "FAIL" ? "danger" : "primary"}>
              {pending ? "Saving..." : "Record Inspection"}
            </Button>
          </fieldset>
        </form>
      ) : (
        data.blockedReason &&
        data.taskStatus !== "COMPLETED" && <p className="text-sm text-muted">{data.blockedReason}</p>
      )}

      <section aria-label="Inspection history" className="space-y-3">
        <h3 className="text-sm font-semibold">History</h3>

        {data.history.length === 0 ? (
          <p className="text-sm text-muted">No inspections recorded yet.</p>
        ) : (
          <ol className="space-y-3">
            {data.history.map((item) => (
              <li key={item.id} className="rounded-lg border border-border p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    {item.code} · {item.attempt === 1 ? "Inspection" : `Re-inspection ${item.attempt}`}
                  </span>
                  <StatusText
                    label={item.result === "PASS" ? "PASS" : "FAIL"}
                    colorClass={item.result === "PASS" ? "text-success" : "text-danger"}
                  />
                </div>
                <p className="mt-1 text-muted">
                  {dateTime.format(new Date(item.inspectedAt))} · {item.inspectorName} · progress at inspection{" "}
                  {item.progressPercentAtInspection}%
                </p>
                {item.failureReason && (
                  <p className="mt-2 whitespace-pre-line break-words">
                    <span className="font-medium">Reason: </span>
                    {item.failureReason}
                  </p>
                )}
                {item.notes && (
                  <p className="mt-1 whitespace-pre-line break-words">
                    <span className="font-medium">Notes: </span>
                    {item.notes}
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
    </Card>
  );
}
