"use client";

import { calculateItemCost, costPerArea, sharePercent, sumCosts } from "@/lib/boq";
import { formatNumber, formatPKR, formatPKRMillions } from "@/constants/format";

import Card, { CardHeader } from "@/components/ui/card";
import StatGrid from "@/components/ui/stat-grid";
import CostSplitChart from "@/components/cost/cost-split-chart";
import { useCostDemo } from "@/components/demo/demo-project-data-provider";

import { boqPhases } from "@/types/boq.types";

/* B1 Estimated Cost, calculated from the shared demo BOQ of this
   project and the project's real covered area. */

export default function EstimatedCostView({
  projectId,
  coveredArea,
}: {
  projectId: string;
  coveredArea: number;
}) {
  const { state } = useCostDemo(projectId);
  const items = state.items;
  const costs = items.map((item) => ({ item, cost: calculateItemCost(item) }));
  const totals = sumCosts(costs.map(({ cost }) => cost));

  const phases = boqPhases
    .map((phase) => {
      const total = costs
        .filter(({ item }) => item.phase === phase)
        .reduce((sum, { cost }) => sum + cost.total, 0);

      return { phase, total };
    })
    .filter((row) => row.total > 0);

  // Main material quantities: quantity × consumption × (1 + wastage).
  const materials = new Map<string, { unit: string; quantity: number; amount: number; rate: number }>();

  for (const { item } of costs) {
    for (const line of item.rateLines) {
      const quantity = item.quantity * line.consumptionPerUnit * (1 + line.wastagePercent / 100);
      const current = materials.get(line.materialName) ?? {
        unit: line.materialUnit,
        quantity: 0,
        amount: 0,
        rate: line.rate,
      };

      current.quantity += quantity;
      current.amount += quantity * line.rate;
      materials.set(line.materialName, current);
    }
  }

  const area = coveredArea;

  return (
    <div className="space-y-6 desktop:space-y-8">
      <p className="text-sm text-muted">
        BOQ version {state.version} · {state.stage === "LOCKED" ? "locked baseline" : "draft, not yet approved"}
      </p>

      <StatGrid
        label="Estimated cost summary"
        statistics={[
          { label: "Estimated Project Cost", value: formatPKRMillions(totals.total), description: "Total of all BOQ items" },
          { label: "Cost per sq ft", value: formatPKR(costPerArea(totals.total, area)), description: `Total ÷ ${formatNumber(area)} sq ft` },
          { label: "Material", value: formatPKRMillions(totals.material), description: `${sharePercent(totals.material, totals.total)}% of the estimate` },
          { label: "Labour and Other", value: formatPKRMillions(totals.labour + totals.other), description: `${sharePercent(totals.labour + totals.other, totals.total)}% of the estimate` },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-2">
        <Card className="space-y-5">
          <CardHeader title="Cost Split" description="Material, labour and other costs from every BOQ item." />
          <CostSplitChart
            caption="PKR estimate"
            parts={[
              { label: "Material", value: totals.material, color: "#0f172a" },
              { label: "Labour", value: totals.labour, color: "#fbbf24" },
              { label: "Other (equipment, transport, overheads)", value: totals.other, color: "#94a3b8" },
              ...(totals.adjustment > 0
                ? [{ label: "Approved budget changes", value: totals.adjustment, color: "#dc2626" }]
                : []),
            ]}
          />
        </Card>

        <Card className="space-y-5">
          <CardHeader title="Estimate by Phase" />
          <div className="overflow-x-auto">
            <table className="app-table w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="p-3">Phase</th>
                  <th scope="col" className="p-3 text-right">Estimate (PKR)</th>
                  <th scope="col" className="p-3 text-right">Share</th>
                  <th scope="col" className="p-3 text-right">Per sq ft</th>
                </tr>
              </thead>
              <tbody>
                {phases.map((row) => (
                  <tr key={row.phase} className="border-b border-border">
                    <td className="p-3">{row.phase}</td>
                    <td className="p-3 text-right tabular-nums">{formatNumber(row.total)}</td>
                    <td className="p-3 text-right tabular-nums">{sharePercent(row.total, totals.total)}%</td>
                    <td className="p-3 text-right tabular-nums">{formatNumber(costPerArea(row.total, area))}</td>
                  </tr>
                ))}
                <tr className="font-bold">
                  <td className="p-3">Total</td>
                  <td className="p-3 text-right tabular-nums">{formatNumber(totals.total)}</td>
                  <td className="p-3 text-right tabular-nums">100%</td>
                  <td className="p-3 text-right tabular-nums">{formatNumber(costPerArea(totals.total, area))}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card className="space-y-5">
        <CardHeader
          title="Main Material Quantities"
          description="Item quantity × consumption × (1 + wastage), added up across all items with rate analysis."
        />
        <div className="overflow-x-auto">
          <table className="app-table w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="p-3">Material</th>
                <th scope="col" className="p-3 text-right">Total quantity</th>
                <th scope="col" className="p-3">Unit</th>
                <th scope="col" className="p-3 text-right">Rate used (PKR)</th>
                <th scope="col" className="p-3 text-right">Amount (PKR)</th>
              </tr>
            </thead>
            <tbody>
              {[...materials.entries()]
                .sort((a, b) => b[1].amount - a[1].amount)
                .map(([name, material]) => (
                  <tr key={name} className="border-b border-border last:border-b-0">
                    <td className="p-3">{name}</td>
                    <td className="p-3 text-right tabular-nums">{formatNumber(material.quantity)}</td>
                    <td className="p-3">{material.unit}</td>
                    <td className="p-3 text-right tabular-nums">{formatNumber(material.rate)}</td>
                    <td className="p-3 text-right tabular-nums">{formatNumber(material.amount)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
