"use client";

import { useState } from "react";
import Link from "next/link";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import ProgressBar from "@/components/ui/progress-bar";

import { formatPercent } from "@/constants/project";

import type { PhaseWithTasks } from "@/types/task.types";

/* P8 additions: progress by zone (grouped in the browser from the
   live task list, weighted by planned effort) and phase → task
   drill-down. No service change and no demo data. */

export default function ProgressDrilldown({
  projectId,
  phases,
  phasePercents,
}: {
  projectId: string;
  phases: PhaseWithTasks[];
  phasePercents: Record<string, number>;
}) {
  const [openPhase, setOpenPhase] = useState<string | null>(null);
  const tasks = phases.flatMap((phase) => phase.tasks);
  const zones = new Map<string, { effort: number; done: number; count: number }>();

  for (const task of tasks) {
    const zone = task.zone?.trim() || "No zone";
    const weight = task.plannedEffort > 0 ? task.plannedEffort : 1;
    const current = zones.get(zone) ?? { effort: 0, done: 0, count: 0 };
    zones.set(zone, { effort: current.effort + weight, done: current.done + (weight * task.progressPercent) / 100, count: current.count + 1 });
  }

  const zoneRows = [...zones.entries()]
    .map(([zone, value]) => ({ zone, count: value.count, percent: value.effort ? Math.round((value.done / value.effort) * 1000) / 10 : 0 }))
    .sort((a, b) => (a.zone === "No zone" ? 1 : b.zone === "No zone" ? -1 : a.zone.localeCompare(b.zone)));

  return (
    <div className="grid grid-cols-1 gap-6 desktop:grid-cols-2">
      <Card className="space-y-5">
        <CardHeader title="Progress by Zone" description="From the zone recorded on each task, weighted by planned effort." />
        <ul className="grid grid-cols-2 gap-3 tablet:grid-cols-3">
          {zoneRows.map((row) => (
            <li
              key={row.zone}
              className={`rounded-lg border p-3 ${row.percent >= 100 ? "border-success/40 bg-success/10" : row.percent > 0 ? "border-primary/50 bg-primary/10" : "border-border"}`}
            >
              <p className="break-words text-sm font-semibold">{row.zone}</p>
              <p className="text-2xl font-bold tabular-nums">{formatPercent(row.percent)}</p>
              <p className="text-xs text-muted">{row.count} tasks</p>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="space-y-4">
        <CardHeader title="Phase Drill-down" description="Open a phase to see the verified progress of its tasks." />
        <ul className="space-y-4">
          {phases.map((phase) => {
            const open = openPhase === phase.id;

            return (
              <li key={phase.id} className="space-y-3">
                <div className="flex items-end gap-3">
                  <div className="min-w-0 flex-1">
                    <ProgressBar value={phasePercents[phase.id] ?? 0} label={`${phase.name} (${phase.tasks.length} tasks)`} />
                  </div>
                  <Button type="button" size="small" variant="secondary" aria-expanded={open} onClick={() => setOpenPhase(open ? null : phase.id)} disabled={phase.tasks.length === 0}>
                    {open ? "Hide Tasks" : "Show Tasks"}
                  </Button>
                </div>
                {open && (
                  <ul className="space-y-2 border-l-2 border-border pl-4 text-sm">
                    {phase.tasks.map((task) => (
                      <li key={task.id} className="flex items-center justify-between gap-3">
                        <Link href={`/dashboard/projects/${projectId}/tasks/${task.id}`} className="min-w-0 break-words hover:text-primary-text">
                          {task.name}
                          {task.isCritical && <span className="ml-2 text-xs font-semibold text-danger">Critical</span>}
                        </Link>
                        <span className="shrink-0 font-semibold tabular-nums">{formatPercent(task.progressPercent)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
