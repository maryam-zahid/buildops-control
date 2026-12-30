import Link from "next/link";

import Card, { CardHeader } from "@/components/ui/card";

import type { DelayImpactView } from "@/types/delay.types";

/* ========================================
   SCHEDULE IMPACT (Module 9, live)
   CPM is re-run with the delayed task extended by the delay days.
   Float absorbs part of the delay; the rest moves the successors
   and the project finish.
======================================== */

export default function DelayImpactPanel({ projectId, impact }: { projectId: string; impact: DelayImpactView }) {
  const moved = impact.affected.filter((task) => task.startShiftDays > 0);

  return (
    <Card className="space-y-4">
      <CardHeader
        title="Schedule Impact"
        description="Calculated with the Critical Path Method on the current plan: the delayed task is extended by the delay days."
      />

      <dl className="grid grid-cols-1 gap-3 text-sm tablet:grid-cols-2 desktop:grid-cols-4">
        <div>
          <dt className="app-description">Delay on the task</dt>
          <dd className="font-semibold">{impact.delayDays} days</dd>
        </div>
        <div>
          <dt className="app-description">Task float</dt>
          <dd className="font-semibold">
            {impact.taskFloat} days{impact.taskWasCritical ? " (critical task)" : ""}
          </dd>
        </div>
        <div>
          <dt className="app-description">Absorbed by float</dt>
          <dd className="font-semibold">{impact.absorbedByFloat} days</dd>
        </div>
        <div>
          <dt className="app-description">Project finish moves</dt>
          <dd className={`font-semibold ${impact.projectImpactDays > 0 ? "text-danger" : "text-success"}`}>
            {impact.projectImpactDays > 0 ? `+${impact.projectImpactDays} days` : "No change"} ({impact.baseProjectDuration} → {impact.newProjectDuration} days)
          </dd>
        </div>
      </dl>

      {impact.confirmed && (
        <p className="rounded-lg bg-surface-hover p-3 text-sm">
          Recorded when confirmed: float {impact.confirmed.taskFloat ?? "—"} days, project +{impact.confirmed.impactDays ?? 0} days,{" "}
          {impact.confirmed.affectedCount ?? 0} successor{impact.confirmed.affectedCount === 1 ? "" : "s"} moved. The figures above follow the current plan.
        </p>
      )}

      <section aria-label="Affected successors" className="space-y-2">
        <h3 className="text-sm font-semibold">
          Following tasks ({impact.affected.length}, {moved.length} moved)
        </h3>
        {impact.affected.length === 0 ? (
          <p className="text-sm text-muted">No tasks depend on the delayed task.</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border text-sm">
            {impact.affected.map((task) => (
              <li key={task.id} className="flex flex-col gap-1 p-3 tablet:flex-row tablet:items-center tablet:justify-between">
                <Link href={`/dashboard/projects/${projectId}/tasks/${task.id}`} className="font-medium hover:text-primary-text">
                  {task.name}
                </Link>
                <span className={task.startShiftDays > 0 ? "text-danger" : "text-muted"}>
                  {task.startShiftDays > 0 ? `starts ${task.startShiftDays} days later` : "absorbed by float"} · float {task.floatBefore} → {task.floatAfter}
                  {task.becomesCritical ? " · becomes critical" : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Card>
  );
}
