"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  addDependencyAction,
  removeDependencyAction,
} from "@/actions/task.actions";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";
import StatusText from "@/components/ui/status-text";

import { taskStatusColors, taskStatusLabels } from "@/constants/project";

import type { ActionState } from "@/types/action.types";
import type { TaskDependencyItem } from "@/types/task.types";

const initialState: ActionState = { success: false, message: "" };

type DependencyManagerProps = {
  projectId: string;
  taskId: string;
  predecessors: TaskDependencyItem[];
  successors: TaskDependencyItem[];
  taskOptions: { id: string; name: string }[];
  canManage: boolean;
};

function DependencyList({
  title,
  items,
  emptyText,
  onRemove,
  pending,
}: {
  title: string;
  items: TaskDependencyItem[];
  emptyText: string;
  onRemove?: (dependencyId: string) => void;
  pending: boolean;
}) {
  return (
    <div className="space-y-3">
      <h3 className="font-semibold">{title}</h3>

      {items.length === 0 ? (
        <p className="app-description">{emptyText}</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {items.map((item) => (
            <li
              key={item.dependencyId}
              className="flex flex-col gap-2 p-3 tablet:flex-row tablet:items-center tablet:justify-between"
            >
              <div className="min-w-0">
                <p className="break-words text-sm font-medium">{item.name}</p>
                <StatusText
                  label={taskStatusLabels[item.status]}
                  colorClass={taskStatusColors[item.status]}
                  className="text-xs"
                />
              </div>

              {onRemove && (
                <Button
                  type="button"
                  variant="ghost"
                  size="small"
                  disabled={pending}
                  onClick={() => onRemove(item.dependencyId)}
                >
                  Remove
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function DependencyManager({
  projectId,
  taskId,
  predecessors,
  successors,
  taskOptions,
  canManage,
}: DependencyManagerProps) {
  const router = useRouter();

  const [state, formAction, pending] = useActionState(
    addDependencyAction.bind(null, projectId, taskId),
    initialState
  );

  const [removeState, setRemoveState] = useState<ActionState>(initialState);
  const [removing, startTransition] = useTransition();

  const existing = new Set(predecessors.map((item) => item.taskId));
  const available = taskOptions.filter((option) => !existing.has(option.id));

  function remove(dependencyId: string) {
    startTransition(async () => {
      const result = await removeDependencyAction(projectId, dependencyId);
      setRemoveState(result);

      if (result.success) {
        router.refresh();
      }
    });
  }

  return (
    <Card className="space-y-5">
      <CardHeader
        title="Dependencies"
        description="Finish-to-Start: this task starts after all of its predecessors finish."
      />

      <FormMessage state={removeState} />

      <div className="grid grid-cols-1 gap-5 desktop:grid-cols-2">
        <DependencyList
          title="Predecessors"
          items={predecessors}
          emptyText="No predecessors. This task can start at the project start."
          onRemove={canManage ? remove : undefined}
          pending={removing}
        />

        <DependencyList
          title="Successors"
          items={successors}
          emptyText="No task depends on this one."
          pending={removing}
        />
      </div>

      {canManage && (
        <form action={formAction} className="space-y-4 border-t border-border pt-5" aria-busy={pending}>
          <FormMessage state={state} />

          <fieldset
            disabled={pending}
            className="flex min-w-0 flex-col gap-4 tablet:flex-row tablet:items-end"
          >
            <div className="min-w-0 flex-1">
              <FormField
                name="predecessorId"
                label="Add Predecessor"
                errors={state.errors?.predecessorId}
              >
                <select
                  id="predecessorId"
                  name="predecessorId"
                  required
                  defaultValue=""
                  className="app-input"
                  aria-invalid={Boolean(state.errors?.predecessorId)}
                >
                  <option value="" disabled>
                    {available.length === 0 ? "No other tasks available" : "Select a task"}
                  </option>
                  {available.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <Button type="submit" disabled={pending || available.length === 0}>
              {pending ? "Adding..." : "Add Dependency"}
            </Button>
          </fieldset>
        </form>
      )}
    </Card>
  );
}
