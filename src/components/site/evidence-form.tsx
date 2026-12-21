"use client";

import { useActionState } from "react";

import { addEvidenceAction } from "@/actions/progress.actions";

import Button from "@/components/ui/button";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";
import PhotoInput from "@/components/site/photo-input";

import type { ActionState } from "@/types/action.types";

const initialState: ActionState = { success: false, message: "" };

export default function EvidenceForm({ reportId }: { reportId: string }) {
  const [state, formAction, pending] = useActionState(
    addEvidenceAction.bind(null, reportId),
    initialState
  );

  if (state.success) {
    return <FormMessage state={state} />;
  }

  return (
    <form action={formAction} className="space-y-4 rounded-lg border border-warning/40 p-4" aria-busy={pending}>
      <p className="text-sm font-semibold text-warning">Your supervisor asked for more evidence.</p>

      <FormMessage state={state} />

      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <PhotoInput errors={state.errors?.photos} label="Additional Photos" />

        <FormField name="note" label="Updated Note" errors={state.errors?.note}>
          <textarea id="note" name="note" rows={2} maxLength={500} className="app-input" />
        </FormField>

        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending ? "Sending..." : "Send for Verification Again"}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
