import Link from "next/link";

import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import StatusText from "@/components/ui/status-text";

import { formatDate } from "@/constants/project";
import { delayStatusColors, delayStatusLabels } from "@/constants/delay";
import { delayCauseLabels } from "@/lib/delay-rules";

import type { DelayListItem } from "@/types/delay.types";

/* E2 Delay register (live): every report with its review state. */

export default function DelayList({ projectId, delays }: { projectId: string; delays: DelayListItem[] }) {
  if (delays.length === 0) {
    return <EmptyState title="No delays reported" description="Workers and site supervisors report delays from the Issue and Delay Reports page; the Project Manager can report one here." />;
  }

  return (
    <ul className="grid grid-cols-1 gap-4 desktop:grid-cols-2">
      {delays.map((delay) => (
        <li key={delay.id}>
          <Card className="h-full space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link href={`/dashboard/projects/${projectId}/delays/${delay.id}`} className="font-semibold hover:text-primary-text">
                  {delay.code} · {delay.taskName}
                </Link>
                <p className="text-sm text-muted">
                  {formatDate(delay.reportedAt)} · {delayCauseLabels[delay.causeType]} · {delay.estimatedDays} days
                </p>
              </div>
              <StatusText label={delayStatusLabels[delay.status]} colorClass={delayStatusColors[delay.status]} />
            </div>
            <p className="line-clamp-2 break-words text-sm">{delay.description}</p>
            <p className="text-xs text-muted">
              Reported by {delay.reportedByName} · {delay.confirmedLinkCount} confirmed, {delay.suggestedLinkCount} suggested cause
              {delay.suggestedLinkCount === 1 ? "" : "s"}
            </p>
          </Card>
        </li>
      ))}
    </ul>
  );
}
