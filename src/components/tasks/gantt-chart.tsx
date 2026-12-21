import Link from "next/link";

import { formatDate, formatPercent } from "@/constants/project";

import type { PhaseWithTasks } from "@/types/task.types";

/* ========================================
   GANTT CHART (no chart library)
   Bars use the CPM early start / early finish (days from project start).
   Critical tasks use the danger colour; the amber fill inside each bar is
   supervisor-verified progress only.
======================================== */

type GanttChartProps = {
  projectId: string;
  projectStart: string;
  phases: PhaseWithTasks[];
};

const DAY_WIDTH = 14;
const LABEL_WIDTH = 240;
const DAY = 24 * 60 * 60 * 1000;

export default function GanttChart({
  projectId,
  projectStart,
  phases,
}: GanttChartProps) {
  const tasks = phases.flatMap((phase) => phase.tasks);

  const totalDays = Math.max(
    7,
    ...tasks.map((task) => task.earlyFinish ?? 0)
  );

  const weeks = Math.ceil(totalDays / 7);
  const trackWidth = weeks * 7 * DAY_WIDTH;

  const start = new Date(projectStart).getTime();
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const todayOffset = Math.round((today - start) / DAY);
  const showToday = todayOffset >= 0 && todayOffset <= weeks * 7;

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-surface">
      <div style={{ width: LABEL_WIDTH + trackWidth }} className="relative text-sm">
        {/* Week scale */}

        <div className="flex border-b border-border bg-surface-hover">
          <div
            style={{ width: LABEL_WIDTH }}
            className="sticky left-0 z-10 shrink-0 border-r border-border bg-surface-hover px-3 py-2 font-semibold"
          >
            Task
          </div>

          <div className="flex" style={{ width: trackWidth }}>
            {Array.from({ length: weeks }, (_, index) => (
              <div
                key={index}
                style={{ width: 7 * DAY_WIDTH }}
                className="shrink-0 border-r border-border px-2 py-2 text-xs text-muted"
                title={formatDate(new Date(start + index * 7 * DAY).toISOString())}
              >
                W{index + 1}
              </div>
            ))}
          </div>
        </div>

        {phases.map((phase) => (
          <div key={phase.id}>
            <div className="flex border-b border-border bg-background">
              <div
                style={{ width: LABEL_WIDTH }}
                className="sticky left-0 z-10 shrink-0 border-r border-border bg-background px-3 py-2 text-xs font-semibold uppercase tracking-wider text-muted"
              >
                {phase.name}
              </div>
              <div style={{ width: trackWidth }} />
            </div>

            {phase.tasks.map((task) => {
              const left = (task.earlyStart ?? 0) * DAY_WIDTH;
              const width = Math.max(DAY_WIDTH / 2, task.durationDays * DAY_WIDTH);

              return (
                <div key={task.id} className="flex border-b border-border last:border-b-0">
                  <div
                    style={{ width: LABEL_WIDTH }}
                    className="sticky left-0 z-10 shrink-0 border-r border-border bg-surface px-3 py-2"
                  >
                    <Link
                      href={`/dashboard/projects/${projectId}/tasks/${task.id}`}
                      className="block truncate font-medium hover:text-primary-text"
                      title={task.name}
                    >
                      {task.name}
                    </Link>
                    <p className="text-xs text-muted">
                      {formatDate(task.plannedStart)} · {task.durationDays} d
                    </p>
                  </div>

                  <div className="relative" style={{ width: trackWidth, height: 52 }}>
                    {/* week grid */}
                    {Array.from({ length: weeks }, (_, index) => (
                      <div
                        key={index}
                        aria-hidden="true"
                        className="absolute top-0 h-full border-r border-border/60"
                        style={{ left: (index + 1) * 7 * DAY_WIDTH - 1 }}
                      />
                    ))}

                    <div
                      className={`absolute top-1/2 h-5 -translate-y-1/2 overflow-hidden rounded-md border ${
                        task.isCritical
                          ? "border-danger bg-danger/20"
                          : "border-info bg-info/15"
                      }`}
                      style={{ left, width }}
                      title={`${task.name}: ${formatPercent(task.progressPercent)} verified${task.isCritical ? " (critical)" : `, float ${task.totalFloat ?? 0} days`}`}
                    >
                      <div
                        className="h-full bg-primary"
                        style={{ width: `${task.progressPercent}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}

        {showToday && (
          <div
            aria-hidden="true"
            title="Today"
            className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-primary-text"
            style={{ left: LABEL_WIDTH + todayOffset * DAY_WIDTH }}
          />
        )}
      </div>
    </div>
  );
}
