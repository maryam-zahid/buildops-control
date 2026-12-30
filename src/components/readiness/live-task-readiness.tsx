import ReadinessBadge from "@/components/readiness/readiness-badge";

import type { ReadinessStatus } from "@/lib/readiness-engine";

/* Readiness badge next to a live task (task list, My Tasks, Supervised
   Tasks), calculated by the live readiness engine (Module 8). */

export type ReadinessBadgeData = {
  status: ReadinessStatus;
  summary: string;
  label: string;
  notEvaluatedCount: number;
};

export default function LiveTaskReadiness({
  status,
  readiness,
}: {
  status: string;
  readiness?: ReadinessBadgeData | null;
}) {
  if (status === "COMPLETED") {
    return <span className="text-sm text-muted">Done</span>;
  }

  if (!readiness) {
    return <span className="text-sm text-muted">Not checked</span>;
  }

  return (
    <ReadinessBadge
      status={readiness.status}
      reason={readiness.summary}
      label={readiness.label}
      notEvaluatedCount={readiness.notEvaluatedCount}
      demo={false}
    />
  );
}
