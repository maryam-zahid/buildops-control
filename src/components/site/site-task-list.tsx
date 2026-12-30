import { LinkButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import ProgressBar from "@/components/ui/progress-bar";
import StatusText from "@/components/ui/status-text";
import LiveTaskReadiness, { type ReadinessBadgeData } from "@/components/readiness/live-task-readiness";

import {
  formatDate,
  formatQuantity,
  taskPriorityColors,
  taskPriorityLabels,
  taskStatusColors,
  taskStatusLabels,
  formatPercent,
} from "@/constants/project";

import type { WorkerTaskItem } from "@/types/progress.types";

/* Task list for site roles: cards on mobile/tablet, table on desktop. */

type SiteTaskListProps = {
  tasks: (WorkerTaskItem & { activeWorkers?: number })[];
  action: (task: WorkerTaskItem) => { href: string; label: string } | null;
  /* Live readiness per task id (Module 8). */
  readiness?: Record<string, ReadinessBadgeData>;
};

export default function SiteTaskList({ tasks, action, readiness = {} }: SiteTaskListProps) {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:hidden">
        {tasks.map((task) => {
          const link = action(task);

          return (
            <Card key={task.id} className="space-y-4">
              <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="break-words text-lg font-semibold">{task.name}</h3>
                  <p className="text-sm text-muted">
                    {task.projectName} · {task.phaseName}
                  </p>
                </div>
                <StatusText label={taskStatusLabels[task.status]} colorClass={taskStatusColors[task.status]} />
              </div>

              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="app-description">Deadline</dt>
                  <dd>{formatDate(task.plannedEnd)}</dd>
                </div>
                <div>
                  <dt className="app-description">Priority</dt>
                  <dd>
                    <StatusText label={taskPriorityLabels[task.priority]} colorClass={taskPriorityColors[task.priority]} />
                  </dd>
                </div>
                <div>
                  <dt className="app-description">Floor / Zone</dt>
                  <dd>{[task.floor, task.zone].filter(Boolean).join(" / ") || "Not specified"}</dd>
                </div>
                <div>
                  <dt className="app-description">Verified</dt>
                  <dd>
                    {formatQuantity(task.verifiedQuantity, task.unit)}
                    {task.plannedQuantity ? ` of ${formatQuantity(task.plannedQuantity, task.unit)}` : "%"}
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

              {task.pendingReports > 0 && (
                <p className="text-sm text-info">
                  {task.pendingReports} report{task.pendingReports > 1 ? "s" : ""} awaiting review
                </p>
              )}

              {link && (
                <div className="border-t border-border pt-4">
                  <LinkButton href={link.href} size="small" fullWidth>
                    {link.label}
                  </LinkButton>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <Card className="hidden desktop:block">
        <div className="overflow-x-auto">
          <table className="app-table w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="p-3">Task</th>
                <th scope="col" className="p-3">Project</th>
                <th scope="col" className="p-3">Floor / Zone</th>
                <th scope="col" className="p-3">Deadline</th>
                <th scope="col" className="p-3">Priority</th>
                <th scope="col" className="p-3">Progress</th>
                <th scope="col" className="p-3">Readiness</th>
                {tasks.some((task) => task.activeWorkers !== undefined) && (
                  <th scope="col" className="p-3">Workers</th>
                )}
                <th scope="col" className="p-3">Status</th>
                <th scope="col" className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => {
                const link = action(task);

                return (
                  <tr key={task.id} className="border-b border-border last:border-b-0 hover:bg-background/50">
                    <td className="p-3 font-medium">
                      {task.name}
                      {task.pendingReports > 0 && (
                        <span className="block text-xs text-info">
                          {task.pendingReports} awaiting review
                        </span>
                      )}
                    </td>
                    <td className="p-3">{task.projectName}</td>
                    <td className="p-3">{[task.floor, task.zone].filter(Boolean).join(" / ") || "Not specified"}</td>
                    <td className="whitespace-nowrap p-3">{formatDate(task.plannedEnd)}</td>
                    <td className="p-3">
                      <StatusText label={taskPriorityLabels[task.priority]} colorClass={taskPriorityColors[task.priority]} />
                    </td>
                    <td className="p-3 tabular-nums">{formatPercent(task.progressPercent)}</td>
                    <td className="p-3">
                      <LiveTaskReadiness status={task.status} readiness={readiness[task.id]} />
                    </td>
                    {task.activeWorkers !== undefined && (
                      <td className="p-3 tabular-nums">{task.activeWorkers}</td>
                    )}
                    <td className="p-3">
                      <StatusText label={taskStatusLabels[task.status]} colorClass={taskStatusColors[task.status]} />
                    </td>
                    <td className="p-3">
                      {link ? (
                        <LinkButton href={link.href} size="small">
                          {link.label}
                        </LinkButton>
                      ) : (
                        <span className="text-xs text-muted">No action</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
