import Card, { CardHeader } from "@/components/ui/card";
import StatusText from "@/components/ui/status-text";

import { formatDate } from "@/constants/project";

import type { ConfirmedDelaySummaryItem } from "@/types/delay.types";

/* CL1 addition: confirmed delays summary (live, Module 9). Only delays the
   Project Manager confirmed are shown, with the main cause and the days
   the project finish moved after float. Internal links and record owners
   are not shown here (the client sees this card). */

export default function ConfirmedDelays({ delays }: { delays: ConfirmedDelaySummaryItem[] }) {
  const projectDays = delays.reduce((sum, delay) => sum + Math.max(0, delay.projectImpactDays ?? 0), 0);

  return (
    <Card className="space-y-4">
      <CardHeader
        title="Confirmed Delays"
        description={`${delays.length} confirmed delay${delays.length === 1 ? "" : "s"}; ${projectDays} day${projectDays === 1 ? "" : "s"} added to the project finish after float. Only delays confirmed by the Project Manager are shown.`}
      />
      {delays.length === 0 ? (
        <p className="text-sm text-muted">No confirmed delays.</p>
      ) : (
        <ul className="divide-y divide-border text-sm">
          {delays.map((delay) => (
            <li key={delay.id} className="flex flex-col gap-1 py-3 first:pt-0 tablet:flex-row tablet:items-start tablet:justify-between tablet:gap-3">
              <span className="min-w-0">
                <span className="font-semibold">
                  {delay.code} · {delay.taskName}
                </span>
                <span className="block text-muted">
                  {delay.causeLabel} · {delay.estimatedDays} days on the task · confirmed {formatDate(delay.confirmedAt)}
                  {delay.resolvedAt ? ` · resolved ${formatDate(delay.resolvedAt)}` : ""}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-3">
                <span className={`font-semibold ${delay.projectImpactDays ? "text-danger" : "text-success"}`}>
                  {delay.projectImpactDays ? `+${delay.projectImpactDays} days to project` : "No project impact"}
                </span>
                <StatusText label={delay.status === "RESOLVED" ? "Resolved" : "Confirmed"} colorClass={delay.status === "RESOLVED" ? "text-success" : "text-danger"} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
