import DemoBadge from "@/components/demo/demo-badge";

import { readinessColors, readinessLabels } from "@/demo/readiness";

import type { ReadinessStatus } from "@/lib/project-rules";

/* Readiness status with an optional DEMO tag (demo screens pass the default). */

const dots: Record<ReadinessStatus, string> = { READY: "bg-success", AT_RISK: "bg-warning", BLOCKED: "bg-danger" };

export default function ReadinessBadge({ status, reason, demo = true }: { status: ReadinessStatus; reason?: string; demo?: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-sm" title={reason}>
      <span aria-hidden="true" className={`size-2.5 rounded-full ${dots[status]}`} />
      <span className={`font-semibold ${readinessColors[status]}`}>{readinessLabels[status]}</span>
      {demo && <DemoBadge />}
    </span>
  );
}
