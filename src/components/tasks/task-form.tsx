"use client";

import { useActionState } from "react";

import { createTaskAction, updateTaskAction } from "@/actions/task.actions";

import Button, { LinkButton } from "@/components/ui/button";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";
import { useFormFields } from "@/hooks/use-form-fields";

import { taskPriorityOptions } from "@/constants/project";

import type { ActionState } from "@/types/action.types";
import type { PhaseOption, TaskDetails } from "@/types/task.types";

const initialState: ActionState = { success: false, message: "" };

type TaskFormProps = {
  projectId: string;
  phases: PhaseOption[];
  task?: TaskDetails;
  defaultPhaseId?: string;
};

export default function TaskForm({
  projectId,
  phases,
  task,
  defaultPhaseId,
}: TaskFormProps) {
  const action = task
    ? updateTaskAction.bind(null, projectId, task.id)
    : createTaskAction.bind(null, projectId);

  const [state, formAction, pending] = useActionState(action, initialState);

  const { bind, values, setValue, accessibility } = useFormFields(
    {
      phaseId: task?.phaseId ?? defaultPhaseId ?? phases[0]?.id ?? "",
      name: task?.name ?? "",
      floor: task?.floor ?? "",
      zone: task?.zone ?? "",
      priority: task?.priority ?? "MEDIUM",
      durationDays: task ? String(task.durationDays) : "",
      plannedEffort: task ? String(task.plannedEffort) : "",
      plannedQuantity: task?.plannedQuantity ? String(task.plannedQuantity) : "",
      unit: task?.unit ?? "",
      drawingReference: task?.drawingReference ?? "",
      requiresHoldPoint: task?.requiresHoldPoint ?? false,
    },
    state
  );

  const errors = state.errors ?? {};

  const cancelHref = task
    ? `/dashboard/projects/${projectId}/tasks/${task.id}`
    : `/dashboard/projects/${projectId}/tasks`;

  return (
    <form action={formAction} className="app-card space-y-6" aria-busy={pending}>
      <FormMessage state={state} />

      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <legend className="app-section-title mb-4">Task Information</legend>

        <div className="app-form-grid">
          <div className="tablet:col-span-2">
            <FormField name="name" label="Task Name" required errors={errors.name}>
              <input type="text" required minLength={3} maxLength={150} className="app-input" {...bind("name")} />
            </FormField>
          </div>

          <FormField name="phaseId" label="Phase" required errors={errors.phaseId}>
            <select required className="app-input" {...bind("phaseId")}>
              {phases.map((phase) => (
                <option key={phase.id} value={phase.id}>
                  {phase.name}
                </option>
              ))}
            </select>
          </FormField>

          <FormField name="priority" label="Priority" required errors={errors.priority}>
            <select required className="app-input" {...bind("priority")}>
              {taskPriorityOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FormField>

          <FormField name="floor" label="Floor" description="For example Ground, 1, 2 or Roof." errors={errors.floor}>
            <input type="text" maxLength={40} className="app-input" {...bind("floor", true)} />
          </FormField>

          <FormField name="zone" label="Zone" description="Optional area within the floor." errors={errors.zone}>
            <input type="text" maxLength={40} className="app-input" {...bind("zone", true)} />
          </FormField>

          <div className="tablet:col-span-2">
            <FormField
              name="drawingReference"
              label="Drawing Reference"
              description="Drawing number or title this task follows (drawing approval is part of Module 7)."
              errors={errors.drawingReference}
            >
              <input type="text" maxLength={120} className="app-input" {...bind("drawingReference", true)} />
            </FormField>
          </div>
        </div>
      </fieldset>

      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <legend className="app-section-title mb-4">Planning</legend>

        <div className="app-form-grid">
          <FormField
            name="durationDays"
            label="Duration (days)"
            required
            description="Used by the Critical Path Method to plan dates."
            errors={errors.durationDays}
          >
            <input type="number" required min={1} max={1000} step={1} className="app-input" {...bind("durationDays", true)} />
          </FormField>

          <FormField
            name="plannedEffort"
            label="Planned Effort (weight)"
            required
            description="Weight of this task in phase and project progress, e.g. labour-days."
            errors={errors.plannedEffort}
          >
            <input type="number" required min={0.1} step="any" className="app-input" {...bind("plannedEffort", true)} />
          </FormField>

          <FormField
            name="plannedQuantity"
            label="Planned Quantity"
            description="Leave empty to report progress as a percentage."
            errors={errors.plannedQuantity}
          >
            <input type="number" min={0} step="any" className="app-input" {...bind("plannedQuantity", true)} />
          </FormField>

          <FormField name="unit" label="Unit" description="For example cft, sft, rft or nos." errors={errors.unit}>
            <input type="text" maxLength={20} className="app-input" {...bind("unit", true)} />
          </FormField>
        </div>

        <label className="flex min-h-11 items-start gap-3 rounded-lg border border-border p-4 text-sm">
          <input
            type="checkbox"
            name="requiresHoldPoint"
            checked={Boolean(values.requiresHoldPoint)}
            onChange={(event) => setValue("requiresHoldPoint", event.target.checked)}
            className="mt-0.5 h-4 w-4 accent-primary"
            {...accessibility("requiresHoldPoint")}
          />
          <span className="space-y-1">
            <span className="block font-medium">Requires hold-point inspection</span>
            <span className="app-description block">
              Work must be inspected before the next stage continues.
            </span>
          </span>
        </label>
      </fieldset>

      <div className="app-form-actions">
        <LinkButton href={cancelHref} variant="secondary">
          Cancel
        </LinkButton>

        <Button type="submit" disabled={pending || phases.length === 0}>
          {pending ? "Saving..." : task ? "Save Changes" : "Create Task"}
        </Button>
      </div>
    </form>
  );
}
