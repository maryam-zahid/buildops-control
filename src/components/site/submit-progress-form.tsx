"use client";

import { useActionState } from "react";

import { submitProgressAction } from "@/actions/progress.actions";

import Button, { LinkButton } from "@/components/ui/button";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";
import PhotoInput from "@/components/site/photo-input";
import { useFormFields } from "@/hooks/use-form-fields";
import { addDays, todayInPakistan } from "@/lib/dates";
import { MAX_WORK_DATE_AGE_DAYS } from "@/validations/progress.schema";

import type { ActionState } from "@/types/action.types";
import type { SubmissionTask } from "@/types/progress.types";

const initialState: ActionState = { success: false, message: "" };

export default function SubmitProgressForm({ task }: { task: SubmissionTask }) {
  const [state, formAction, pending] = useActionState(
    submitProgressAction.bind(null, task.id),
    initialState
  );

  const { bind } = useFormFields(
    { workDate: todayInPakistan(), quantity: "", note: "", delayReason: "" },
    state
  );

  const errors = state.errors ?? {};
  const usesQuantity = Boolean(task.plannedQuantity);

  return (
    <form action={formAction} className="app-card space-y-6" aria-busy={pending}>
      <FormMessage state={state} />

      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <legend className="app-section-title mb-4">Work Completed</legend>

        <div className="app-form-grid">
          <FormField name="workDate" label="Work Date" required description={`Today or up to ${MAX_WORK_DATE_AGE_DAYS} days ago.`} errors={errors.workDate}>
            <input type="date" required min={addDays(todayInPakistan(), -MAX_WORK_DATE_AGE_DAYS)} max={todayInPakistan()} className="app-input" {...bind("workDate")} />
          </FormField>

          <FormField
            name="quantity"
            label={usesQuantity ? `Quantity Completed (${task.unit})` : "Percent Completed"}
            required
            description={
              task.remainingQuantity !== null
                ? `Remaining: ${task.remainingQuantity}${usesQuantity ? ` ${task.unit}` : "%"}`
                : undefined
            }
            errors={errors.quantity}
          >
            <input
              type="number"
              required
              min={0.01}
              max={task.remainingQuantity ?? undefined}
              step="any"
              inputMode="decimal"
              className="app-input"
              {...bind("quantity", task.remainingQuantity !== null)}
            />
          </FormField>
        </div>

        <PhotoInput errors={errors.photos} />

        <FormField name="note" label="Note" description="Optional details for your supervisor." errors={errors.note}>
          <textarea rows={3} maxLength={500} className="app-input" {...bind("note", true)} />
        </FormField>

        <FormField
          name="delayReason"
          label="Delay Reason"
          description="Only if the work is behind schedule, e.g. material shortage or weather."
          errors={errors.delayReason}
        >
          <input type="text" maxLength={300} className="app-input" {...bind("delayReason", true)} />
        </FormField>
      </fieldset>

      <div className="app-form-actions">
        <LinkButton href="/dashboard/site/my-tasks" variant="secondary">
          Cancel
        </LinkButton>
        <Button type="submit" disabled={pending}>
          {pending ? "Submitting..." : "Submit for Verification"}
        </Button>
      </div>
    </form>
  );
}
