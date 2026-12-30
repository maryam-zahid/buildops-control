"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import FilterBar from "@/components/ui/filter-bar";
import ReadinessBadge from "@/components/readiness/readiness-badge";
import ReadinessChecks from "@/components/readiness/readiness-checks";

import { formatDate, taskStatusLabels } from "@/constants/project";
import { READINESS_LOOK_AHEAD_DAYS, type ReadinessStatus } from "@/lib/readiness-engine";

import type { TaskReadinessRow } from "@/types/readiness.types";

/* ========================================
   LIVE READINESS BOARD (Module 8, E1)
   Look-ahead list of unfinished tasks with status, the first reason
   and the full six checks with linked evidence.
======================================== */

const order: Record<ReadinessStatus, number> = { BLOCKED: 0, AT_RISK: 1, READY: 2 };

export default function LiveReadinessBoard({ projectId, rows }: { projectId: string; rows: TaskReadinessRow[] }) {
  const [statusFilter, setStatusFilter] = useState<ReadinessStatus | "ALL">("ALL");
  const [showAll, setShowAll] = useState(false);

  const visible = useMemo(
    () =>
      rows
        .filter((row) => (showAll || row.inLookAhead) && (statusFilter === "ALL" || row.readiness.status === statusFilter))
        .sort((a, b) => order[a.readiness.status] - order[b.readiness.status]),
    [rows, showAll, statusFilter]
  );

  const total = showAll ? rows.length : rows.filter((row) => row.inLookAhead).length;

  return (
    <section className="space-y-4" aria-label="Task readiness">
      <FilterBar
        resultText={`Showing ${visible.length} of ${total} tasks`}
        canReset={statusFilter !== "ALL" || showAll}
        onReset={() => {
          setStatusFilter("ALL");
          setShowAll(false);
        }}
      >
        <div className="min-w-0 space-y-2">
          <label htmlFor="readiness-status" className="app-label">
            Status
          </label>
          <select
            id="readiness-status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as ReadinessStatus | "ALL")}
            className="app-input"
          >
            <option value="ALL">All statuses</option>
            <option value="BLOCKED">Blocked</option>
            <option value="AT_RISK">At risk</option>
            <option value="READY">Live checks passed / Ready</option>
          </select>
        </div>

        <div className="min-w-0 space-y-2">
          <label htmlFor="readiness-window" className="app-label">
            Tasks
          </label>
          <select
            id="readiness-window"
            value={showAll ? "ALL" : "WINDOW"}
            onChange={(event) => setShowAll(event.target.value === "ALL")}
            className="app-input"
          >
            <option value="WINDOW">Not started, starting within {READINESS_LOOK_AHEAD_DAYS} days</option>
            <option value="ALL">All unfinished tasks</option>
          </select>
        </div>
      </FilterBar>

      {visible.length === 0 ? (
        <EmptyState
          title={rows.length === 0 ? "No unfinished tasks" : "No matching tasks"}
          description={rows.length === 0 ? "Readiness is checked for tasks that are not completed." : "Try another status or show all unfinished tasks."}
        />
      ) : (
        <ul className="space-y-3">
          {visible.map((row) => (
            <li key={row.taskId}>
              <Card className="space-y-3">
                <div className="flex flex-col gap-2 tablet:flex-row tablet:items-start tablet:justify-between">
                  <div className="min-w-0">
                    <Link
                      href={`/dashboard/projects/${projectId}/tasks/${row.taskId}`}
                      className="font-semibold hover:text-primary-text"
                    >
                      {row.taskName}
                    </Link>
                    <p className="text-sm text-muted">
                      {row.phaseName} · {taskStatusLabels[row.taskStatus]} · {row.progressPercent}% verified · starts{" "}
                      {formatDate(row.plannedStart)}
                      {row.isCritical ? " · critical" : ""}
                    </p>
                  </div>
                  <ReadinessBadge
                    status={row.readiness.status}
                    label={row.readiness.label}
                    notEvaluatedCount={row.readiness.notEvaluatedCount}
                    demo={false}
                  />
                </div>

                <p className="break-words text-sm">{row.readiness.summary}</p>

                <details className="group">
                  <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold text-primary-text">
                    Show all checks and evidence
                  </summary>
                  <div className="mt-3">
                    <ReadinessChecks projectId={projectId} taskId={row.taskId} result={row.readiness} />
                  </div>
                </details>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
