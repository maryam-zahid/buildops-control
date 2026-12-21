"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  assignWorkerAction,
  setTaskSupervisorAction,
  unassignWorkerAction,
} from "@/actions/task.actions";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";

import type { ActionState } from "@/types/action.types";
import type { UserOption } from "@/types/project.types";
import type { TaskAssignmentItem } from "@/types/task.types";

const initialState: ActionState = { success: false, message: "" };

const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Karachi",
});

type TaskTeamManagerProps = {
  projectId: string;
  taskId: string;
  supervisorId: string | null;
  supervisorName: string | null;
  assignments: TaskAssignmentItem[];
  supervisors: UserOption[];
  workers: UserOption[];
  canSetSupervisor: boolean;
  canAssignWorkers: boolean;
};

export default function TaskTeamManager({
  projectId,
  taskId,
  supervisorId,
  supervisorName,
  assignments,
  supervisors,
  workers,
  canSetSupervisor,
  canAssignWorkers,
}: TaskTeamManagerProps) {
  const router = useRouter();

  const [supervisorState, supervisorAction, supervisorPending] = useActionState(
    setTaskSupervisorAction.bind(null, projectId, taskId),
    initialState
  );

  const [workerState, workerAction, workerPending] = useActionState(
    assignWorkerAction.bind(null, projectId, taskId),
    initialState
  );

  const [removeState, setRemoveState] = useState<ActionState>(initialState);
  const [removing, startTransition] = useTransition();

  const active = assignments.filter((assignment) => !assignment.unassignedAt);
  const activeIds = new Set(active.map((assignment) => assignment.workerId));
  const availableWorkers = workers.filter((worker) => !activeIds.has(worker.id));

  function unassign(assignmentId: string) {
    startTransition(async () => {
      const result = await unassignWorkerAction(projectId, assignmentId);
      setRemoveState(result);

      if (result.success) {
        router.refresh();
      }
    });
  }

  return (
    <Card className="space-y-6">
      <CardHeader
        title="Team"
        description="The site supervisor verifies progress; assigned workers submit it."
      />

      {/* Supervisor */}

      <div className="space-y-3">
        <h3 className="font-semibold">Site Supervisor</h3>

        {canSetSupervisor ? (
          <form action={supervisorAction} className="space-y-3" aria-busy={supervisorPending}>
            <FormMessage state={supervisorState} />

            <fieldset
              disabled={supervisorPending}
              className="flex min-w-0 flex-col gap-4 tablet:flex-row tablet:items-end"
            >
              <div className="min-w-0 flex-1">
                <FormField name="supervisorId" label="Supervisor" errors={supervisorState.errors?.supervisorId}>
                  <select
                    id="supervisorId"
                    name="supervisorId"
                    defaultValue={supervisorId ?? ""}
                    className="app-input"
                  >
                    <option value="">No supervisor</option>
                    {supervisors.map((supervisor) => (
                      <option key={supervisor.id} value={supervisor.id}>
                        {supervisor.name}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              <Button type="submit" variant="secondary" disabled={supervisorPending}>
                {supervisorPending ? "Saving..." : "Save Supervisor"}
              </Button>
            </fieldset>

            {supervisors.length === 0 && (
              <p className="app-description">
                No site supervisor is a member of this project. Ask the administrator to assign one.
              </p>
            )}
          </form>
        ) : (
          <p className="text-sm">{supervisorName ?? "Not assigned"}</p>
        )}
      </div>

      {/* Workers */}

      <div className="space-y-3 border-t border-border pt-5">
        <h3 className="font-semibold">Assigned Workers</h3>

        <FormMessage state={removeState} />

        {active.length === 0 ? (
          <p className="app-description">No workers are assigned to this task.</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {active.map((assignment) => (
              <li
                key={assignment.assignmentId}
                className="flex flex-col gap-2 p-3 tablet:flex-row tablet:items-center tablet:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">{assignment.workerName}</p>
                  <p className="text-xs text-muted">
                    Since {dateTimeFormatter.format(new Date(assignment.assignedAt))}
                  </p>
                </div>

                {canAssignWorkers && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="small"
                    disabled={removing}
                    onClick={() => unassign(assignment.assignmentId)}
                  >
                    Remove
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}

        {canAssignWorkers && (
          <form action={workerAction} className="space-y-3" aria-busy={workerPending}>
            <FormMessage state={workerState} />

            <fieldset
              disabled={workerPending}
              className="flex min-w-0 flex-col gap-4 tablet:flex-row tablet:items-end"
            >
              <div className="min-w-0 flex-1">
                <FormField name="workerId" label="Assign Worker" errors={workerState.errors?.workerId}>
                  <select id="workerId" name="workerId" required defaultValue="" className="app-input">
                    <option value="" disabled>
                      {availableWorkers.length === 0 ? "No more workers in this project" : "Select a worker"}
                    </option>
                    {availableWorkers.map((worker) => (
                      <option key={worker.id} value={worker.id}>
                        {worker.name}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              <Button type="submit" disabled={workerPending || availableWorkers.length === 0}>
                {workerPending ? "Assigning..." : "Assign Worker"}
              </Button>
            </fieldset>
          </form>
        )}
      </div>

      {/* History */}

      {assignments.length > 0 && (
        <details className="border-t border-border pt-5">
          <summary className="cursor-pointer font-semibold">
            Assignment History ({assignments.length})
          </summary>

          <ul className="mt-3 space-y-2">
            {assignments.map((assignment) => (
              <li key={assignment.assignmentId} className="text-sm">
                <span className="font-medium">{assignment.workerName}</span>
                <span className="text-muted">
                  {" "}
                  · assigned by {assignment.assignedByName} on{" "}
                  {dateTimeFormatter.format(new Date(assignment.assignedAt))}
                  {assignment.unassignedAt
                    ? ` · removed ${dateTimeFormatter.format(new Date(assignment.unassignedAt))}`
                    : " · active"}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}
