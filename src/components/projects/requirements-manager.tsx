"use client";

import { useActionState, useState } from "react";

import { saveRequirementAction } from "@/actions/project.actions";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";
import { useFormFields } from "@/hooks/use-form-fields";

import type { ActionState } from "@/types/action.types";
import type { RequirementItem } from "@/types/project.types";

const initialState: ActionState = { success: false, message: "" };

type RequirementFormProps = {
  projectId: string;
  requirement?: RequirementItem;
  onDone?: () => void;
};

function RequirementForm({ projectId, requirement, onDone }: RequirementFormProps) {
  const [state, formAction, pending] = useActionState(
    saveRequirementAction.bind(null, projectId, requirement?.id ?? null),
    initialState
  );

  const { bind, reset } = useFormFields(
    {
      room: requirement?.room ?? "",
      length: requirement?.length ? String(requirement.length) : "",
      width: requirement?.width ? String(requirement.width) : "",
      specification: requirement?.specification ?? "",
    },
    state
  );

  // Clear the "add" form after a successful save
  // (state adjusted during render, as recommended by React).
  const [handledState, setHandledState] = useState(state);

  if (state !== handledState) {
    setHandledState(state);

    if (state.success && !requirement) {
      reset();
    }
  }

  const errors = state.errors ?? {};
  const prefix = requirement ? `${requirement.id}-` : "new-";

  // Field ids must be unique when several forms are on one page.
  const field = (name: "room" | "length" | "width" | "specification") => ({
    ...bind(name),
    id: `${prefix}${name}`,
    "aria-describedby": errors[name] ? `${prefix}${name}-error` : undefined,
  });

  return (
    <form action={formAction} className="space-y-4" aria-busy={pending}>
      <FormMessage state={state} />

      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-3">
          <FormField name={`${prefix}room`} label="Room or Area" required errors={errors.room}>
            <input type="text" required minLength={2} maxLength={80} className="app-input" {...field("room")} />
          </FormField>

          <FormField name={`${prefix}length`} label="Length (ft)" errors={errors.length}>
            <input type="number" min={0} step="any" className="app-input" {...field("length")} />
          </FormField>

          <FormField name={`${prefix}width`} label="Width (ft)" errors={errors.width}>
            <input type="number" min={0} step="any" className="app-input" {...field("width")} />
          </FormField>
        </div>

        <FormField
          name={`${prefix}specification`}
          label="Specification"
          required
          errors={errors.specification}
        >
          <textarea
            required
            rows={3}
            minLength={3}
            maxLength={1000}
            className="app-input"
            {...field("specification")}
          />
        </FormField>

        <div className="app-form-actions">
          {onDone && (
            <Button type="button" variant="secondary" onClick={onDone}>
              Close
            </Button>
          )}
          <Button type="submit" disabled={pending}>
            {pending ? "Saving..." : requirement ? "Save as New Revision" : "Add Requirement"}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}

type RequirementsManagerProps = {
  projectId: string;
  requirements: RequirementItem[];
  canManage: boolean;
};

export default function RequirementsManager({
  projectId,
  requirements,
  canManage,
}: RequirementsManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);

  return (
    <div className="min-w-0 space-y-6">
      {canManage && (
        <Card>
          <CardHeader
            title="Add Requirement"
            description="Record a room or area and the client's specification for it."
          />
          <RequirementForm projectId={projectId} />
        </Card>
      )}

      {requirements.length === 0 ? (
        <EmptyState
          title="No requirements recorded"
          description={
            canManage
              ? "Add the client's room-wise requirements above."
              : "The Project Manager has not recorded requirements yet."
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 desktop:grid-cols-2">
          {requirements.map((requirement) => (
            <Card key={requirement.id} className="space-y-4">
              <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                <h3 className="min-w-0 break-words text-lg font-semibold">
                  {requirement.room}
                </h3>
                <p className="text-xs font-medium text-primary-text">
                  Revision {requirement.revision}
                </p>
              </div>

              {editingId === requirement.id ? (
                <RequirementForm
                  projectId={projectId}
                  requirement={requirement}
                  onDone={() => setEditingId(null)}
                />
              ) : (
                <>
                  <dl className="space-y-3">
                    <div>
                      <dt className="app-description">Size</dt>
                      <dd className="text-sm">
                        {requirement.length && requirement.width
                          ? `${requirement.length} ft × ${requirement.width} ft`
                          : "Not specified"}
                      </dd>
                    </div>
                    <div>
                      <dt className="app-description">Specification</dt>
                      <dd className="whitespace-pre-line break-words text-sm">
                        {requirement.specification}
                      </dd>
                    </div>
                  </dl>

                  {canManage && (
                    <div className="border-t border-border pt-4">
                      <Button
                        type="button"
                        variant="secondary"
                        size="small"
                        onClick={() => setEditingId(requirement.id)}
                      >
                        Edit Requirement
                      </Button>
                    </div>
                  )}
                </>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
