"use client";

import { useState } from "react";

import { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import DemoBadge from "@/components/demo/demo-badge";
import { useProcurementDemo } from "@/components/demo/demo-project-data-provider";

import { formatNumber } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { getDemoMaterial } from "@/demo/materials";
import { getPurchaseOrder, getSupplier } from "@/demo/procurement";

/* S4 addition: read-only "Received today" panel from the demo goods
   receipts, and a link to structured issue reports (S5). The live
   daily report form below it is unchanged. */

export default function ReceivedToday({ projects, today }: { projects: { id: string; name: string }[]; today: string }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const { state } = useProcurementDemo(projectId);

  if (!projectId) {
    return null;
  }

  const todays = state.receipts.filter((receipt) => receipt.date === today);
  const latestDate = state.receipts.map((receipt) => receipt.date).sort().at(-1) ?? null;
  const shown = todays.length > 0 ? todays : state.receipts.filter((receipt) => receipt.date === latestDate);

  return (
    <Card className="space-y-4">
      <CardHeader
        title="Received Today"
        description={todays.length > 0 ? "Goods receipts recorded by Procurement today. Read only." : `Nothing received today; latest receipts from ${formatDate(latestDate)}. Read only.`}
        actions={
          <LinkButton href="/dashboard/site/issues" variant="secondary" size="small">
            Report Issue
          </LinkButton>
        }
      />
      <p className="text-sm">
        Demo data <DemoBadge />
      </p>
      {projects.length > 1 && (
        <select aria-label="Project" value={projectId} onChange={(event) => setProjectId(event.target.value)} className="app-input tablet:max-w-md">
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
      )}
      <ul className="divide-y divide-border text-sm">
        {shown.flatMap((receipt) =>
          receipt.lines.map((line) => {
            const material = getDemoMaterial(line.materialId);
            const order = getPurchaseOrder(state, receipt.poCode);

            return (
              <li key={`${receipt.id}-${line.materialId}`} className="flex flex-col gap-1 py-3 first:pt-0 tablet:flex-row tablet:justify-between">
                <span>
                  <span className="font-semibold">{receipt.code}</span> · {material?.name} · {order ? getSupplier(state, order.supplierId)?.name : receipt.poCode}
                </span>
                <span className="tabular-nums">
                  {formatNumber(line.accepted)} {material?.unit} accepted
                  {line.rejected > 0 && <span className="text-danger"> · {formatNumber(line.rejected)} rejected</span>}
                </span>
              </li>
            );
          })
        )}
      </ul>
    </Card>
  );
}
