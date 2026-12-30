"use client";

import { useState } from "react";
import Link from "next/link";

import { formatDate, formatPercent } from "@/constants/project";

import type { PhaseWithTasks } from "@/types/task.types";

/* ========================================
   GANTT CHART (no chart library)
   Bars use the CPM early start / early finish (days from project start).
   Critical tasks use the danger colour; the amber fill inside each bar is
   supervisor-verified progress only. The thin grey bar under a task is
   the approved baseline (when the plan has been approved).
   Week / month zoom changes only the scale (frontend only).
======================================== */

type GanttChartProps = {
  projectId: string;
  projectStart: string;
  phases: PhaseWithTasks[];
};

const DAY_WIDTHS = { WEEK: 14, MONTH: 4 } as const;
const LABEL_WIDTH = 240;
const DAY = 24 * 60 * 60 * 1000;

export default function GanttChart({
  projectId,
  projectStart,
  phases,
}: GanttChartProps) {
  const [zoom, setZoom] = useState<keyof typeof DAY_WIDTHS>("WEEK");
  const DAY_WIDTH = DAY_WIDTHS[zoom];
  const tasks = phases.flatMap((phase) => phase.tasks);
  const start = new Date(projectStart).getTime();

  // Baseline dates are calendar dates; convert to day offsets.
  const baselineOf = (task: (typeof tasks)[number]) => {
    if (!task.baselineStart || !task.baselineEnd) {
      return null;
    }

    const from = Math.round((new Date(task.baselineStart).getTime() - start) / DAY);
    const to = Math.round((new Date(task.baselineEnd).getTime() - start) / DAY) + 1;

    return { from, to };
  };

  const totalDays = Math.max(
    7,
    ...tasks.map((task) => task.earlyFinish ?? 0),
    ...tasks.map((task) => baselineOf(task)?.to ?? 0)
  );

  const weeks = Math.ceil(totalDays / 7);
  const trackWidth = weeks * 7 * DAY_WIDTH;

  const [today] = useState(() => {
    const now = new Date();
    return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  });
  const todayOffset = Math.round((today - start) / DAY);
  const showToday = todayOffset >= 0 && todayOffset <= weeks * 7;

  // Scale cells: one per week, or one per calendar month.
  const cells: { label: string; title: string; days: number }[] = [];

  if (zoom === "WEEK") {
    for (let index = 0; index < weeks; index += 1) {
      cells.push({ label: `W${index + 1}`, title: formatDate(new Date(start + index * 7 * DAY).toISOString()), days: 7 });
    }
  } else {
    let offset = 0;

    while (offset < weeks * 7) {
      const date = new Date(start + offset * DAY);
      const nextMonth = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
      const days = Math.min(weeks * 7 - offset, Math.round((nextMonth - (start + offset * DAY)) / DAY));
      cells.push({
        label: new Intl.DateTimeFormat("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" }).format(date),
        title: formatDate(date.toISOString()),
        days: Math.max(1, days),
      });
      offset += Math.max(1, days);
    }
  }

  const boundaries = cells.reduce<number[]>((list, cell) => [...list, (list.at(-1) ?? 0) + cell.days], []);

  return (
    <div className="space-y-3">
    <div role="group" aria-label="Gantt zoom" className="flex justify-end gap-2">
      {(["WEEK", "MONTH"] as const).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={zoom === value}
          onClick={() => setZoom(value)}
          className={`min-h-11 rounded-lg border px-4 text-sm font-semibold ${zoom === value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface hover:bg-surface-hover"}`}
        >
          {value === "WEEK" ? "Week" : "Month"}
        </button>
      ))}
    </div>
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
            {cells.map((cell, index) => (
              <div
                key={index}
                style={{ width: cell.days * DAY_WIDTH }}
                className="shrink-0 overflow-hidden whitespace-nowrap border-r border-border px-2 py-2 text-xs text-muted"
                title={cell.title}
              >
                {cell.label}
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
              const baseline = baselineOf(task);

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
                    {/* scale grid */}
                    {boundaries.map((boundary) => (
                      <div
                        key={boundary}
                        aria-hidden="true"
                        className="absolute top-0 h-full border-r border-border/60"
                        style={{ left: boundary * DAY_WIDTH - 1 }}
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

                    {baseline && (
                      <div
                        className="absolute bottom-2 h-1.5 rounded-sm border border-muted bg-muted/40"
                        style={{
                          left: Math.max(0, baseline.from) * DAY_WIDTH,
                          width: Math.max(DAY_WIDTH / 2, (baseline.to - baseline.from) * DAY_WIDTH),
                        }}
                        title={`Baseline: ${formatDate(task.baselineStart)} to ${formatDate(task.baselineEnd)}`}
                      />
                    )}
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
    </div>
  );
}
