"use client";

import Card, { CardHeader } from "@/components/ui/card";
import DemoBadge from "@/components/demo/demo-badge";
import { useProjectRecordsDemo } from "@/components/demo/demo-project-data-provider";

import { formatDate } from "@/constants/project";

/* CL1 addition: confirmed delays summary (demo, M9). Only delays the
   Project Manager confirmed are shown, with their confirmed causes. */

export default function ConfirmedDelays({ projectId }: { projectId: string }) {
  const { state } = useProjectRecordsDemo(projectId);
  const confirmed = state.delays.filter((delay) => delay.status === "CONFIRMED");

  return (
    <Card className="space-y-4">
      <CardHeader
        title="Confirmed Delays"
        description={`${confirmed.reduce((sum, delay) => sum + delay.days, 0)} days in total. Only delays confirmed by the Project Manager are shown.`}
      />
      <p className="text-sm">
        Demo data <DemoBadge />
      </p>
      {confirmed.length === 0 ? (
        <p className="text-sm text-muted">No confirmed delays.</p>
      ) : (
        <ul className="divide-y divide-border text-sm">
          {confirmed.map((delay) => (
            <li key={delay.id} className="flex items-start justify-between gap-3 py-3 first:pt-0">
              <span>
                <span className="font-semibold">{delay.taskName}</span> · {delay.title}
                <span className="block text-muted">
                  Cause: {delay.links.filter((link) => link.status === "CONFIRMED").map((link) => link.description).join("; ")} · confirmed {formatDate(delay.decidedOn)}
                </span>
              </span>
              <span className="shrink-0 font-semibold text-danger">{delay.days} days</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
