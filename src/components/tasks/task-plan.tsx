"use client";

import { useMemo, useState } from "react";

import Button, { LinkButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import LiveTaskReadiness, { type ReadinessBadgeData } from "@/components/readiness/live-task-readiness";
import ProgressBar from "@/components/ui/progress-bar";
import StatusText from "@/components/ui/status-text";

import {
  formatDate,
  taskPriorityColors,
  taskPriorityLabels,
  taskStatusColors,
  taskStatusLabels,
  formatPercent,
} from "@/constants/project";

import type { TaskStatus } from "@/generated/prisma/enums";
import type { PhaseWithTasks, TaskListItem } from "@/types/task.types";

type TaskPlanProps = {
  projectId: string;
  phases: PhaseWithTasks[];
  /* Live readiness per task id (Module 8). */
  readiness?: Record<string, ReadinessBadgeData>;
};

function CriticalMark({ task }: { task: TaskListItem }) {
  if (!task.isCritical) {
    return (
      <span className="text-xs text-muted">
        Float {task.totalFloat ?? "-"} d
      </span>
    );
  }

  return <span className="text-xs font-semibold text-danger">Critical</span>;
}

export default function TaskPlan({ projectId, phases, readiness = {} }: TaskPlanProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "ALL">("ALL");
  const [criticalOnly, setCriticalOnly] = useState(false);

  const filteredPhases = useMemo(() => {
    const query = search.trim().toLowerCase();

    return phases.map((phase) => ({
      ...phase,
      tasks: phase.tasks.filter(
        (task) =>
          (query === "" ||
            task.name.toLowerCase().includes(query) ||
            (task.floor ?? "").toLowerCase().includes(query) ||
            (task.zone ?? "").toLowerCase().includes(query)) &&
          (statusFilter === "ALL" || task.status === statusFilter) &&
          (!criticalOnly || task.isCritical)
      ),
    }));
  }, [phases, search, statusFilter, criticalOnly]);

  const total = phases.reduce((sum, phase) => sum + phase.tasks.length, 0);
  const shown = filteredPhases.reduce((sum, phase) => sum + phase.tasks.length, 0);
  const hasFilters = search !== "" || statusFilter !== "ALL" || criticalOnly;

  function resetFilters() {
    setSearch("");
    setStatusFilter("ALL");
    setCriticalOnly(false);
  }

  if (phases.length === 0) {
    return (
      <EmptyState
        title="No phases yet"
        description="Add a phase first, then create tasks inside it."
      />
    );
  }

  const taskHref = (task: TaskListItem) =>
    `/dashboard/projects/${projectId}/tasks/${task.id}`;

  return (
    <div className="min-w-0 space-y-5">
      <Card className="space-y-5">
        <div className="space-y-1">
          <h2 className="app-section-title">Search and Filter</h2>
          <p className="app-description">
            Find tasks by name, floor or zone, or show only the critical path.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-4">
          <div className="min-w-0 space-y-2 tablet:col-span-2">
            <label htmlFor="task-search" className="app-label">
              Search Tasks
            </label>
            <input
              id="task-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search task, floor or zone"
              className="app-input"
            />
          </div>

          <div className="min-w-0 space-y-2">
            <label htmlFor="task-status-filter" className="app-label">
              Status
            </label>
            <select
              id="task-status-filter"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as TaskStatus | "ALL")}
              className="app-input"
            >
              <option value="ALL">All Statuses</option>
              {Object.entries(taskStatusLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <label className="flex min-h-11 items-center gap-3 self-end rounded-lg border border-border px-4 py-2.5 text-sm">
            <input
              type="checkbox"
              checked={criticalOnly}
              onChange={(event) => setCriticalOnly(event.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            Critical path only
          </label>
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-4 tablet:flex-row tablet:items-center tablet:justify-between">
          <p aria-live="polite" className="app-description">
            Showing {shown} of {total} tasks
          </p>
          <Button type="button" variant="secondary" onClick={resetFilters} disabled={!hasFilters}>
            Reset Filters
          </Button>
        </div>
      </Card>

      {filteredPhases.map((phase) => (
        <section key={phase.id} className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="app-section-title">
              {phase.sortOrder}. {phase.name}
            </h2>
            <p className="app-description">{phase.tasks.length} tasks</p>
          </div>

          {phase.tasks.length === 0 ? (
            <Card>
              <p className="app-description">
                {hasFilters ? "No tasks match the filters in this phase." : "No tasks in this phase yet."}
              </p>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:hidden">
                {phase.tasks.map((task) => (
                  <Card key={task.id} className="space-y-4">
                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                      <h3 className="min-w-0 break-words font-semibold">{task.name}</h3>
                      <CriticalMark task={task} />
                    </div>

                    <dl className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <dt className="app-description">Planned</dt>
                        <dd>{formatDate(task.plannedStart)} – {formatDate(task.plannedEnd)}</dd>
                      </div>
                      <div>
                        <dt className="app-description">Duration</dt>
                        <dd>{task.durationDays} days</dd>
                      </div>
                      <div>
                        <dt className="app-description">Status</dt>
                        <dd>
                          <StatusText label={taskStatusLabels[task.status]} colorClass={taskStatusColors[task.status]} />
                        </dd>
                      </div>
                      <div>
                        <dt className="app-description">Priority</dt>
                        <dd>
                          <StatusText label={taskPriorityLabels[task.priority]} colorClass={taskPriorityColors[task.priority]} />
                        </dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="app-description">Readiness</dt>
                        <dd>
                          <LiveTaskReadiness status={task.status} readiness={readiness[task.id]} />
                        </dd>
                      </div>
                    </dl>

                    <ProgressBar value={task.progressPercent} label="Verified progress" />

                    <div className="border-t border-border pt-4">
                      <LinkButton href={taskHref(task)} size="small" fullWidth>
                        Open Task
                      </LinkButton>
                    </div>
                  </Card>
                ))}
              </div>

              <Card className="hidden desktop:block">
                <div className="overflow-x-auto">
                  <table className="app-table w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <th scope="col" className="p-3">Task</th>
                        <th scope="col" className="p-3">Floor / Zone</th>
                        <th scope="col" className="p-3">Duration</th>
                        <th scope="col" className="p-3">Planned Dates</th>
                        <th scope="col" className="p-3">CPM</th>
                        <th scope="col" className="p-3">Supervisor</th>
                        <th scope="col" className="p-3">Progress</th>
                        <th scope="col" className="p-3">Readiness</th>
                        <th scope="col" className="p-3">Status</th>
                        <th scope="col" className="p-3">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {phase.tasks.map((task) => (
                        <tr key={task.id} className="border-b border-border last:border-b-0 hover:bg-background/50">
                          <td className="p-3 font-medium">
                            {task.name}
                            <span className={`block text-xs ${taskPriorityColors[task.priority]}`}>
                              {taskPriorityLabels[task.priority]} priority
                            </span>
                          </td>
                          <td className="p-3">
                            {[task.floor, task.zone].filter(Boolean).join(" / ") || "Not specified"}
                          </td>
                          <td className="p-3 tabular-nums">{task.durationDays} d</td>
                          <td className="whitespace-nowrap p-3">
                            {formatDate(task.plannedStart)} – {formatDate(task.plannedEnd)}
                          </td>
                          <td className="p-3"><CriticalMark task={task} /></td>
                          <td className="p-3">{task.supervisorName ?? "Not assigned"}</td>
                          <td className="p-3 tabular-nums">{formatPercent(task.progressPercent)}</td>
                          <td className="p-3">
                            <LiveTaskReadiness status={task.status} readiness={readiness[task.id]} />
                          </td>
                          <td className="p-3">
                            <StatusText label={taskStatusLabels[task.status]} colorClass={taskStatusColors[task.status]} />
                          </td>
                          <td className="p-3">
                            <LinkButton href={taskHref(task)} size="small">Open Task</LinkButton>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}
        </section>
      ))}
    </div>
  );
}
