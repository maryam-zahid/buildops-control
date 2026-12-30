import Link from "next/link";

import type { CheckState, Evidence, ReadinessResult } from "@/lib/readiness-engine";

/* ========================================
   READINESS CHECKS (Module 8, live)
   Lists the six checks and the warnings of one task. Every blocker
   or risk shows the responsible record as a link (SRS: "responsible
   record hamesha dikhaya jata hai, aur us par click karke record khulta hai").
   No hooks: usable from server and client components.
======================================== */

const stateLabels: Record<CheckState, string> = {
  OK: "Pass",
  RISK: "At risk",
  BLOCKED: "Blocked",
  NOT_APPLICABLE: "Not applicable",
  NOT_EVALUATED: "Not evaluated",
};

const stateColors: Record<CheckState, string> = {
  OK: "text-success",
  RISK: "text-warning",
  BLOCKED: "text-danger",
  NOT_APPLICABLE: "text-muted",
  NOT_EVALUATED: "text-info",
};

const stateDots: Record<CheckState, string> = {
  OK: "bg-success",
  RISK: "bg-warning",
  BLOCKED: "bg-danger",
  NOT_APPLICABLE: "bg-border",
  NOT_EVALUATED: "border-2 border-info bg-transparent",
};

export function evidenceHref(projectId: string, taskId: string, evidence: Evidence): string {
  switch (evidence.kind) {
    case "TASK":
      return `/dashboard/projects/${projectId}/tasks/${evidence.id}`;
    case "SITE_ISSUE":
      return `/dashboard/projects/${projectId}/reports#issue-${evidence.id}`;
    case "INSPECTION":
      return `/dashboard/projects/${projectId}/tasks/${taskId}#hold-point-inspection`;
    case "ASSIGNMENT":
      return `/dashboard/projects/${projectId}/tasks/${taskId}`;
  }
}

function EvidenceLinks({ projectId, taskId, evidence, linkable }: { projectId: string; taskId: string; evidence: Evidence[]; linkable: boolean }) {
  if (evidence.length === 0) {
    return null;
  }

  return (
    <ul className="mt-1 flex flex-wrap gap-2">
      {evidence.map((item) => (
        <li key={`${item.kind}-${item.id}`}>
          {linkable ? (
            <Link
              href={evidenceHref(projectId, taskId, item)}
              className="inline-flex min-h-8 items-center rounded-md border border-border px-2 text-xs font-semibold hover:bg-surface-hover hover:text-primary-text"
            >
              {item.label} · {item.detail}
            </Link>
          ) : (
            <span className="inline-flex min-h-8 items-center rounded-md border border-border px-2 text-xs">
              {item.label} · {item.detail}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function ReadinessChecks({
  projectId,
  taskId,
  result,
  linkable = true,
}: {
  projectId: string;
  taskId: string;
  result: ReadinessResult;
  /* Workers cannot open project records, so evidence is plain text for them. */
  linkable?: boolean;
}) {
  return (
    <div className="space-y-4">
      {result.notEvaluatedCount > 0 && (
        <p className="rounded-lg border border-info/40 bg-info/10 p-3 text-sm">
          <span className="font-semibold">{result.notEvaluatedCount} applicable check{result.notEvaluatedCount === 1 ? " is" : "s are"} not evaluated</span>{" "}
          because their modules are not live yet. This result covers the live checks only; full readiness (SRS 6.8)
          is pending live integration.
        </p>
      )}
      <ul className="divide-y divide-border rounded-lg border border-border">
        {result.checks.map((check) => (
          <li key={check.key} className="flex flex-col gap-1 p-3 tablet:flex-row tablet:items-start tablet:gap-4">
            <div className="flex min-w-48 items-center gap-2">
              <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${stateDots[check.state]}`} />
              <span className="text-sm font-semibold">{check.label}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm">
                <span className={`font-semibold ${stateColors[check.state]}`}>{stateLabels[check.state]}</span>
                <span className="text-muted"> · </span>
                <span className="break-words">{check.detail}</span>
              </p>
              <EvidenceLinks projectId={projectId} taskId={taskId} evidence={check.evidence} linkable={linkable} />
            </div>
          </li>
        ))}
      </ul>

      {result.warnings.length > 0 && (
        <div className="rounded-lg border border-warning/40 bg-warning/10 p-3">
          <p className="text-sm font-semibold">Warnings</p>
          <ul className="mt-2 space-y-2">
            {result.warnings.map((warning, index) => (
              <li key={`${warning.key}-${index}`} className="text-sm">
                <span className="break-words">{warning.detail}</span>
                <EvidenceLinks projectId={projectId} taskId={taskId} evidence={warning.evidence} linkable={linkable} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
