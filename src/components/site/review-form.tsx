"use client";

import { useActionState, useState } from "react";

import { reviewProgressAction } from "@/actions/progress.actions";

import Button, { LinkButton } from "@/components/ui/button";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";

import type { ActionState } from "@/types/action.types";
import type { ReviewReport } from "@/types/progress.types";

const initialState: ActionState = { success: false, message: "" };

const decisions = [
  { value: "VERIFY", label: "Verify", description: "The reported quantity is correct." },
  { value: "CORRECT", label: "Correct quantity", description: "Verify with a different quantity." },
  { value: "REQUEST_EVIDENCE", label: "Request more evidence", description: "Ask the worker for more photos." },
  { value: "REJECT", label: "Reject", description: "The work is not acceptable; progress does not change." },
] as const;

type Decision = (typeof decisions)[number]["value"];

export default function ReviewForm({ report }: { report: ReviewReport }) {
  const [state, formAction, pending] = useActionState(
    reviewProgressAction.bind(null, report.id),
    initialState
  );

  const [decision, setDecision] = useState<Decision>("VERIFY");
  const [verifiedQuantity, setVerifiedQuantity] = useState("");
  const [feedback, setFeedback] = useState("");

  const errors = state.errors ?? {};
  const unit = report.unit ?? "%";

  if (state.success) {
    return (
      <div className="app-card space-y-5">
        <FormMessage state={state} />
        <div className="app-form-actions">
          <LinkButton href="/dashboard/site/verification">Back to Verification Queue</LinkButton>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="app-card space-y-6" aria-busy={pending}>
      <FormMessage state={state} />

      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <legend className="app-section-title mb-4">Decision</legend>

        <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
          {decisions.map((option) => (
            <label
              key={option.value}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 text-sm ${
                decision === option.value ? "border-primary-text bg-primary/10" : "border-border"
              }`}
            >
              <input
                type="radio"
                name="decision"
                value={option.value}
                checked={decision === option.value}
                onChange={() => setDecision(option.value)}
                className="mt-0.5 h-4 w-4 accent-primary"
              />
              <span>
                <span className="block font-semibold">{option.label}</span>
                <span className="app-description block">{option.description}</span>
              </span>
            </label>
          ))}
        </div>

        {decision === "CORRECT" && (
          <FormField
            name="verifiedQuantity"
            label={`Verified Quantity (${unit})`}
            required
            description={
              report.remainingQuantity !== null
                ? `Reported ${report.quantity} ${unit}; remaining planned work ${report.remainingQuantity} ${unit}.`
                : undefined
            }
            errors={errors.verifiedQuantity}
          >
            <input
              id="verifiedQuantity"
              name="verifiedQuantity"
              type="number"
              required
              min={0.01}
              max={report.remainingQuantity ?? undefined}
              step="any"
              value={verifiedQuantity}
              onChange={(event) => setVerifiedQuantity(event.target.value)}
              className="app-input"
              aria-invalid={Boolean(errors.verifiedQuantity)}
              aria-describedby="verifiedQuantity-description"
            />
          </FormField>
        )}

        {decision !== "CORRECT" && <input type="hidden" name="verifiedQuantity" value="" />}

        <FormField
          name="feedback"
          label="Feedback to Worker"
          required={decision !== "VERIFY"}
          description={decision === "VERIFY" ? "Optional." : "Explain your decision so the worker can act on it."}
          errors={errors.feedback}
        >
          <textarea
            id="feedback"
            name="feedback"
            rows={3}
            maxLength={500}
            required={decision !== "VERIFY"}
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            className="app-input"
            aria-invalid={Boolean(errors.feedback)}
            aria-describedby="feedback-description"
          />
        </FormField>
      </fieldset>

      <div className="app-form-actions">
        <LinkButton href="/dashboard/site/verification" variant="secondary">
          Cancel
        </LinkButton>
        <Button
          type="submit"
          variant={decision === "REJECT" ? "danger" : "primary"}
          disabled={pending}
        >
          {pending ? "Saving..." : "Save Decision"}
        </Button>
      </div>
    </form>
  );
}
