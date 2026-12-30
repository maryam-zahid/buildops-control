import DemoBadge from "@/components/demo/demo-badge";

import { readinessColors, readinessLabels } from "@/demo/readiness";

import type { ReadinessStatus } from "@/lib/project-rules";

/* Readiness status badge.
   Demo screens pass only the status (DEMO tag shown).
   Live screens pass the engine's label and the unevaluated count: a READY
   result with unevaluated checks is shown as "Live checks passed · N not
   evaluated" in the information colour, never as a green "Ready". */

const dots: Record<ReadinessStatus, string> = { READY: "bg-success", AT_RISK: "bg-warning", BLOCKED: "bg-danger" };

export default function ReadinessBadge({
  status,
  reason,
  demo = true,
  label,
  notEvaluatedCount = 0,
}: {
  status: ReadinessStatus;
  reason?: string;
  demo?: boolean;
  label?: string;
  notEvaluatedCount?: number;
}) {
  const partialReady = status === "READY" && notEvaluatedCount > 0;
  const [main, ...rest] = (label ?? readinessLabels[status]).split(" · ");

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-sm" title={reason}>
      <span
        aria-hidden="true"
        className={`size-2.5 rounded-full ${partialReady ? "border-2 border-info bg-transparent" : dots[status]}`}
      />
      <span className={`font-semibold ${partialReady ? "text-info" : readinessColors[status]}`}>{main}</span>
      {rest.length > 0 && <span className="text-muted">· {rest.join(" · ")}</span>}
      {demo && <DemoBadge />}
    </span>
  );
}
