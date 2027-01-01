import Card, { CardHeader } from "@/components/ui/card";
import StatGrid from "@/components/ui/stat-grid";
import CostSplitChart from "@/components/cost/cost-split-chart";

import { costPerArea, sharePercent } from "@/lib/boq";
import { formatNumber, formatPKR } from "@/constants/format";
import { boqPhases } from "@/types/boq.types";

import type { ProjectBoq } from "@/types/boq-live.types";

/* B1 Estimated Cost (LIVE): totals of the BOQ version on screen. */

export default function BoqSummaryLive({ boq }: { boq: ProjectBoq }) {
  const current = boq.current;

  if (!current) {
    return (
      <Card>
        <p className="text-sm text-muted">{boq.isClient ? "The BOQ has not been submitted for your approval yet." : "No BOQ yet. Add items on the BOQ screen first."}</p>
      </Card>
    );
  }

  const totals = current.totals;
  const phases = boqPhases
    .map((phase) => ({ phase, total: current.items.filter((item) => item.phase === phase).reduce((sum, item) => sum + item.total, 0) }))
    .filter((row) => row.total !== 0);

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <StatGrid
        label="Estimated cost"
        statistics={[
          { label: "Estimated Cost", value: formatPKR(totals.total), description: `BOQ version ${current.versionNumber}` },
          { label: "Cost per sq ft", value: formatPKR(costPerArea(totals.total, boq.project.coveredArea)), description: `${formatNumber(boq.project.coveredArea)} sq ft covered` },
          { label: "Material share", value: `${sharePercent(totals.material, totals.total)}%`, description: formatPKR(totals.material) },
          { label: "Labour share", value: `${sharePercent(totals.labour, totals.total)}%`, description: formatPKR(totals.labour) },
        ]}
      />
      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-2">
        <Card>
          <CardHeader title="Cost Split" />
          <CostSplitChart
            caption={`Version ${current.versionNumber}`}
            parts={[
              { label: "Material", value: totals.material, color: "#0f172a" },
              { label: "Labour", value: totals.labour, color: "#fbbf24" },
              { label: "Other (equipment, transport, overheads)", value: totals.other, color: "#94a3b8" },
              ...(totals.adjustment > 0 ? [{ label: "Approved budget changes", value: totals.adjustment, color: "#dc2626" }] : []),
            ]}
          />
        </Card>
        <Card>
          <CardHeader title="Cost by Phase" />
          <ul className="divide-y divide-border text-sm">
            {phases.map((row) => (
              <li key={row.phase} className="flex justify-between gap-3 py-3 first:pt-0">
                <span>{row.phase}</span>
                <span className="font-semibold tabular-nums">
                  {formatPKR(row.total)} · {sharePercent(row.total, totals.total)}%
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
