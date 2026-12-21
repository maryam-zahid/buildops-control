"use client";

import { useActionState, useState } from "react";

import { createPhaseAction } from "@/actions/task.actions";

import Button from "@/components/ui/button";
import { CardHeader } from "@/components/ui/card";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";

import type { ActionState } from "@/types/action.types";

const initialState: ActionState = { success: false, message: "" };

export default function PhaseForm({ projectId }: { projectId: string }) {
  const [state, formAction, pending] = useActionState(
    createPhaseAction.bind(null, projectId),
    initialState
  );

  const [name, setName] = useState("");
  const [handledState, setHandledState] = useState(state);

  if (state !== handledState) {
    setHandledState(state);

    if (state.success) {
      setName("");
    }
  }

  return (
    <form action={formAction} className="app-card space-y-4" aria-busy={pending}>
      <CardHeader
        title="Add Phase"
        description="Phases group tasks in the work breakdown structure, e.g. Excavation, Foundation, Grey Structure, Finishing."
      />

      <FormMessage state={state} />

      <fieldset
        disabled={pending}
        className="flex min-w-0 flex-col gap-4 tablet:flex-row tablet:items-end"
      >
        <div className="min-w-0 flex-1">
          <FormField name="phase-name" label="Phase Name" required errors={state.errors?.name}>
            <input
              id="phase-name"
              name="name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="app-input"
              aria-invalid={Boolean(state.errors?.name)}
            />
          </FormField>
        </div>

        <Button type="submit" disabled={pending}>
          {pending ? "Adding..." : "Add Phase"}
        </Button>
      </fieldset>
    </form>
  );
}
