import ReadinessBadge from "@/components/readiness/readiness-badge";

import { sampleReadinessForLiveTask } from "@/demo/readiness";

/* Readiness next to a live task (P5, S2, W1, P6), marked DEMO until
   the readiness checks (M8) read real stock, drawings and RFIs. */

export default function LiveTaskReadiness({ taskId, name, status }: { taskId: string; name: string; status: string }) {
  if (status === "COMPLETED") {
    return <span className="text-sm text-muted">Done</span>;
  }

  const sample = sampleReadinessForLiveTask(taskId, name);

  return <ReadinessBadge status={sample.status} reason={`Sample readiness: ${sample.reason}`} />;
}
