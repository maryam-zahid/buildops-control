"use client";

import { useState } from "react";

import Button, { LinkButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import FilterBar from "@/components/ui/filter-bar";
import { CheckboxFilter, SelectFilter } from "@/components/ui/filter-controls";
import FormDialog from "@/components/ui/form-dialog";
import StatGrid from "@/components/ui/stat-grid";
import ReadinessBadge from "@/components/readiness/readiness-badge";
import { useReadinessDemo } from "@/components/demo/demo-project-data-provider";

import { formatDate } from "@/constants/project";
import { checkColors, checkLabels, readinessLabels, type TaskReadiness } from "@/demo/readiness";

import type { ReadinessStatus } from "@/lib/project-rules";

/* E1 Readiness Board: READY / AT_RISK / BLOCKED columns with the
   main reason and responsible record; a drawer shows all six checks. */

const columns: ReadinessStatus[] = ["READY", "AT_RISK", "BLOCKED"];
const columnBorder: Record<ReadinessStatus, string> = { READY: "border-t-success", AT_RISK: "border-t-warning", BLOCKED: "border-t-danger" };

/* Where the responsible record lives, so the card can link to it. */
function recordHref(projectId: string, reference: string | null) {
  if (!reference) {
    return null;
  }

  if (reference.startsWith("PO-")) return `/dashboard/procurement/purchase-orders/${reference}?project=${projectId}`;
  if (reference.startsWith("MR-")) return `/dashboard/procurement/material-requests?project=${projectId}`;
  if (reference.startsWith("RFI-")) return `/dashboard/projects/${projectId}/rfis/${reference}`;
  if (reference.startsWith("DEF-")) return `/dashboard/projects/${projectId}/inspections/defects`;
  if (/^[AESP]-\d{2}$/.test(reference)) return `/dashboard/projects/${projectId}/drawings`;
  if (/^[A-Z]{2}-/.test(reference)) return `/dashboard/procurement/equipment?project=${projectId}`;

  return null;
}

export default function ReadinessBoard({ projectId, today }: { projectId: string; today: string }) {
  const rows = useReadinessDemo(projectId, today);
  const [phase, setPhase] = useState("ALL");
  const [supervisor, setSupervisor] = useState("ALL");
  const [criticalOnly, setCriticalOnly] = useState(false);
  const [open, setOpen] = useState<TaskReadiness | null>(null);

  const phases = [...new Set(rows.map((row) => row.task.phase))];
  const supervisors = [...new Set(rows.map((row) => row.task.supervisorName))];
  const filtered = rows.filter(
    (row) => (phase === "ALL" || row.task.phase === phase) && (supervisor === "ALL" || row.task.supervisorName === supervisor) && (!criticalOnly || row.task.critical)
  );
  const count = (status: ReadinessStatus) => rows.filter((row) => row.status === status).length;
  const detail = open ? rows.find((row) => row.task.id === open.task.id) ?? open : null;

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <StatGrid
        label="Readiness statistics"
        statistics={[
          { label: "Ready", value: count("READY"), description: "All six checks pass", tone: "success" },
          { label: "At Risk", value: count("AT_RISK"), description: "Can start if a pending item arrives", tone: "warning" },
          { label: "Blocked", value: count("BLOCKED"), description: "Cannot start", tone: "danger" },
          { label: "Critical Blocked", value: rows.filter((row) => row.status === "BLOCKED" && row.task.critical).length, description: "Delay the project end date", tone: "danger" },
        ]}
      />

      <FilterBar
        resultText={`Showing ${filtered.length} of ${rows.length} upcoming and in-progress tasks`}
        canReset={phase !== "ALL" || supervisor !== "ALL" || criticalOnly}
        onReset={() => {
          setPhase("ALL");
          setSupervisor("ALL");
          setCriticalOnly(false);
        }}
      >
        <SelectFilter id="rd-phase" label="Phase" value={phase} allLabel="All phases" options={phases.map((value) => ({ value, label: value }))} onChange={setPhase} />
        <SelectFilter id="rd-sup" label="Supervisor" value={supervisor} allLabel="All supervisors" options={supervisors.map((value) => ({ value, label: value }))} onChange={setSupervisor} />
        <CheckboxFilter id="rd-critical" label="Critical tasks only" checked={criticalOnly} onChange={setCriticalOnly} />
      </FilterBar>

      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-3">
        {columns.map((status) => {
          const cards = filtered.filter((row) => row.status === status);

          return (
            <section key={status} aria-label={readinessLabels[status]} className={`min-w-0 space-y-3 rounded-xl border border-t-4 border-border bg-surface-hover/50 p-3 ${columnBorder[status]}`}>
              <h2 className="flex items-center justify-between px-1 font-semibold">
                {readinessLabels[status]}
                <span className="text-sm text-muted">{cards.length}</span>
              </h2>
              {cards.length === 0 && <p className="px-1 py-6 text-center text-sm text-muted">No tasks</p>}
              {cards.map((row) => {
                const href = recordHref(projectId, row.reason?.responsible ?? null);

                return (
                  <Card key={row.task.id} className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold">
                        {row.task.code} {row.task.name}
                      </p>
                      {row.task.critical && <span className="shrink-0 text-xs font-bold text-danger">CRITICAL</span>}
                    </div>
                    <p className="text-sm text-muted">
                      {row.task.status === "IN_PROGRESS" ? `In progress · ends ${formatDate(row.task.end)}` : `Starts ${formatDate(row.task.start)}`}
                    </p>
                    {row.reason ? (
                      <p className={`text-sm ${checkColors[row.reason.state]}`}>
                        {row.reason.label}: {row.reason.detail}
                      </p>
                    ) : (
                      <p className="text-sm text-success">All six checks pass</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" size="small" variant="secondary" onClick={() => setOpen(row)}>
                        Six Checks
                      </Button>
                      {href && (
                        <LinkButton href={href} size="small" variant="ghost">
                          Open {row.reason?.responsible}
                        </LinkButton>
                      )}
                    </div>
                  </Card>
                );
              })}
            </section>
          );
        })}
      </div>

      <FormDialog
        open={detail !== null}
        title={detail ? `${detail.task.code} ${detail.task.name}` : ""}
        description={detail ? `Starts ${formatDate(detail.task.start)} · ${detail.task.supervisorName}` : undefined}
        submitLabel="Close"
        onSubmit={() => setOpen(null)}
        onCancel={() => setOpen(null)}
      >
        {detail && (
          <>
            <ReadinessBadge status={detail.status} demo={false} />
            <ul className="divide-y divide-border text-sm">
              {detail.checks.map((check) => (
                <li key={check.key} className="flex items-start justify-between gap-3 py-3">
                  <span>
                    <span className="font-medium">{check.label}</span>
                    <span className="block text-muted">{check.detail}</span>
                  </span>
                  <span className={`shrink-0 font-semibold ${checkColors[check.state]}`}>{checkLabels[check.state]}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </FormDialog>
    </div>
  );
}
