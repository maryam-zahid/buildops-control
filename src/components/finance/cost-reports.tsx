"use client";

import { useState } from "react";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import DataList from "@/components/ui/data-list";
import FilterBar from "@/components/ui/filter-bar";
import { SelectFilter } from "@/components/ui/filter-controls";
import { TextInput } from "@/components/ui/inputs";
import StatGrid from "@/components/ui/stat-grid";
import Tabs from "@/components/ui/tabs";
import BarChart from "@/components/charts/bar-chart";
import LineChart from "@/components/charts/line-chart";
import DemoResultMessage from "@/components/demo/demo-result-message";
import { useCostDemo, useProcurementDemo, useProjectRecordsDemo } from "@/components/demo/demo-project-data-provider";

import { shortDate } from "@/lib/dates";
import { formatNumber, formatPKR, formatPKRMillions, formatPKRRate, formatSignedNumber } from "@/constants/format";
import { budgetByPhase, clientCashFlow, costHeadline, priceVariance, rateTrend, supplierPayables, type ReportFilter } from "@/demo/cost-reports";
import { demoMaterials } from "@/demo/materials";

/* K7 Cost Reports: five reports with phase and date filters, all
   derived from the shared demo state. Export buttons are demo only. */

const millions = (value: number) => (value >= 1_000_000 ? `${Math.round(value / 100_000) / 10}M` : `${Math.round(value / 1000)}k`);
const colors = ["fill-info", "fill-primary-hover", "fill-success", "fill-danger"];

export default function CostReports({ projectId, today }: { projectId: string; today: string }) {
  const { state: cost } = useCostDemo(projectId);
  const { state: procurement } = useProcurementDemo(projectId);
  const { state: records } = useProjectRecordsDemo(projectId);
  const [tab, setTab] = useState("budget");
  const [filter, setFilter] = useState<ReportFilter>({ phase: "ALL", from: "", to: "" });
  const [trendMaterials, setTrendMaterials] = useState(["cement", "steel-12", "bricks"]);
  const [message, setMessage] = useState<string | null>(null);

  const headline = costHeadline(cost, procurement, records);
  const phases = [...new Set(cost.items.map((item) => item.phase))];
  const byPhase = budgetByPhase(cost, procurement, records, filter);
  const variance = priceVariance(cost, procurement, filter);
  const trend = rateTrend(procurement, trendMaterials);
  const payables = supplierPayables(procurement, filter, today);
  const cash = clientCashFlow(procurement, records, filter, today);
  const filtered = filter.phase !== "ALL" || filter.from !== "" || filter.to !== "";

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <StatGrid
        label="Cost headline"
        statistics={[
          { label: "Budget", value: formatPKRMillions(headline.budget), description: `Locked BOQ v${cost.version}` },
          { label: "Committed", value: formatPKRMillions(headline.committed), description: "Purchase orders + labour and other" },
          { label: "Actual", value: formatPKRMillions(headline.actual), description: "Recorded payments + labour and other", tone: "warning" },
          { label: "Uncommitted", value: formatPKRMillions(headline.remaining), description: "Budget − committed", tone: headline.remaining < 0 ? "danger" : "success" },
        ]}
      />

      <FilterBar resultText={filtered ? "Filters applied to the reports below" : "All phases and dates"} canReset={filtered} onReset={() => setFilter({ phase: "ALL", from: "", to: "" })}>
        <SelectFilter id="rp-phase" label="Phase" value={filter.phase} allLabel="All phases" options={phases.map((value) => ({ value, label: value }))} onChange={(phase) => setFilter({ ...filter, phase })} />
        <TextInput name="rp-from" label="From" type="date" value={filter.from} onChange={(from) => setFilter({ ...filter, from })} />
        <TextInput name="rp-to" label="To" type="date" value={filter.to} onChange={(to) => setFilter({ ...filter, to })} />
      </FilterBar>

      <div className="flex flex-col gap-3 tablet:flex-row tablet:justify-end">
        <Button type="button" variant="secondary" onClick={() => setMessage("PDF export is not available in the demo; the report would be exported with the current filters.")}>
          Export PDF
        </Button>
        <Button type="button" variant="secondary" onClick={() => setMessage("Excel export is not available in the demo; the report would be exported with the current filters.")}>
          Export Excel
        </Button>
      </div>
      <DemoResultMessage message={message} />

      <Tabs
        label="Cost reports"
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "budget", label: "Budget vs Committed vs Actual" },
          { key: "variance", label: "Price Variance" },
          { key: "trend", label: "Rate Trend" },
          { key: "payables", label: "Supplier Payables" },
          { key: "cash", label: "Client Billing and Cash Flow" },
        ]}
      >
        {tab === "budget" && (
          <div className="space-y-6">
            <Card>
              <CardHeader title="Budget vs Committed vs Actual by Phase" description="Material orders and payments are shared over phases by each material's share in the BOQ; labour and other costs use their BOQ item." />
              <BarChart
                label="Budget, committed and actual cost by phase"
                categories={byPhase.map((row) => row.phase)}
                series={[
                  { name: "Budget", values: byPhase.map((row) => row.budget), colorClass: colors[0] },
                  { name: "Committed", values: byPhase.map((row) => row.committed), colorClass: colors[1] },
                  { name: "Actual", values: byPhase.map((row) => row.actual), colorClass: colors[2] },
                ]}
                formatValue={millions}
              />
            </Card>
            <DataList
              label="Budget by phase"
              rows={byPhase}
              rowKey={(row) => row.phase}
              title={(row) => row.phase}
              columns={[
                { key: "phase", header: "Phase", cell: (row) => <span className="font-semibold">{row.phase}</span> },
                { key: "budget", header: "Budget", align: "right", mobile: true, cell: (row) => formatPKR(row.budget) },
                { key: "committed", header: "Committed", align: "right", mobile: true, cell: (row) => formatPKR(row.committed) },
                { key: "actual", header: "Actual", align: "right", mobile: true, cell: (row) => formatPKR(row.actual) },
                { key: "pct", header: "Committed %", align: "right", mobile: true, cell: (row) => `${row.budget ? Math.round((row.committed / row.budget) * 100) : 0}%` },
              ]}
            />
          </div>
        )}

        {tab === "variance" && (
          <div className="space-y-6">
            <Card>
              <CardHeader title="Price Variance by Material" description="(Average PO rate − BOQ rate) × quantity ordered. Negative means bought below the BOQ rate." />
              <BarChart
                label="BOQ rate and average PO rate by material, as an index"
                categories={variance.map((row) => row.material.name)}
                series={[
                  { name: "BOQ rate (100)", values: variance.map(() => 100), colorClass: colors[0] },
                  { name: "Average PO rate", values: variance.map((row) => (row.poRate && row.boqRate ? Math.round((row.poRate / row.boqRate) * 1000) / 10 : 0)), colorClass: colors[1] },
                ]}
                formatValue={(value) => formatNumber(value)}
              />
            </Card>
            <DataList
              label="Price variance"
              rows={variance}
              rowKey={(row) => row.material.id}
              title={(row) => row.material.name}
              columns={[
                { key: "m", header: "Material", cell: (row) => <span className="font-semibold">{row.material.name}</span> },
                { key: "boq", header: "BOQ rate", align: "right", mobile: true, cell: (row) => formatPKRRate(row.boqRate) },
                { key: "po", header: "Avg PO rate", align: "right", mobile: true, cell: (row) => (row.poRate ? formatPKRRate(row.poRate) : "No orders") },
                { key: "bq", header: "BOQ quantity", align: "right", cell: (row) => `${formatNumber(row.budgetQuantity)} ${row.material.unit}` },
                { key: "oq", header: "Ordered", align: "right", cell: (row) => `${formatNumber(row.orderedQuantity)} ${row.material.unit}` },
                {
                  key: "v",
                  header: "Variance",
                  align: "right",
                  mobile: true,
                  cell: (row) => <span className={row.variance > 0 ? "font-semibold text-danger" : row.variance < 0 ? "text-success" : ""}>{formatSignedNumber(row.variance)}</span>,
                },
              ]}
            />
          </div>
        )}

        {tab === "trend" && (
          <Card className="space-y-4">
            <CardHeader title="Rate Trend" description="Index: first Rate Log entry of each material = 100." />
            <fieldset className="flex flex-wrap gap-x-5 gap-y-2">
              <legend className="app-label mb-2">Materials</legend>
              {demoMaterials.map((material) => (
                <label key={material.id} className="flex min-h-11 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4"
                    checked={trendMaterials.includes(material.id)}
                    disabled={trendMaterials.length >= 4 && !trendMaterials.includes(material.id)}
                    onChange={(event) =>
                      setTrendMaterials(event.target.checked ? [...trendMaterials, material.id] : trendMaterials.filter((id) => id !== material.id))
                    }
                  />
                  {material.name}
                </label>
              ))}
            </fieldset>
            {trendMaterials.length === 0 ? (
              <p className="text-sm text-muted">Choose up to four materials.</p>
            ) : (
              <LineChart
                label="Material rate index over time"
                labels={trend.dates.map(shortDate)}
                series={trend.series.map((series, index) => ({ name: demoMaterials.find((material) => material.id === series.materialId)?.name ?? series.materialId, values: series.values, colorClass: colors[index] }))}
                formatValue={(value) => formatNumber(value)}
              />
            )}
          </Card>
        )}

        {tab === "payables" && (
          <DataList
            label="Supplier payables"
            rows={payables}
            rowKey={(row) => row.supplier.id}
            title={(row) => row.supplier.name}
            emptyTitle="No supplier activity in this period"
            columns={[
              { key: "s", header: "Supplier", cell: (row) => <span className="font-semibold">{row.supplier.name}</span> },
              { key: "c", header: "Committed", align: "right", cell: (row) => formatPKR(row.committed) },
              { key: "i", header: "Invoiced", align: "right", mobile: true, cell: (row) => formatPKR(row.invoiced) },
              { key: "a", header: "Approved", align: "right", cell: (row) => formatPKR(row.approved) },
              { key: "p", header: "Paid", align: "right", mobile: true, cell: (row) => formatPKR(row.paid) },
              { key: "b", header: "Balance", align: "right", mobile: true, cell: (row) => <span className="font-semibold">{formatPKR(row.balance)}</span> },
              { key: "o", header: "Overdue", align: "right", cell: (row) => <span className={row.overdue ? "font-semibold text-danger" : ""}>{formatPKR(row.overdue)}</span> },
            ]}
          />
        )}

        {tab === "cash" && (
          <div className="space-y-6">
            <StatGrid
              label="Client billing"
              statistics={[
                { label: "Billed", value: formatPKRMillions(cash.billed), description: `of ${formatPKRMillions(cash.contractValue)} contract (demo)` },
                { label: "Received", value: formatPKRMillions(cash.received), description: "Client payments recorded", tone: "success" },
                { label: "Outstanding", value: formatPKRMillions(cash.outstanding), description: "Billed but not received", tone: "warning" },
                { label: "Overdue", value: formatPKRMillions(cash.overdue), description: "Past the due date", tone: cash.overdue ? "danger" : "success" },
              ]}
            />
            <Card>
              <CardHeader title="Monthly Cash In and Out" description="Cash in: client payments. Cash out: supplier payments, labour and other costs." />
              <BarChart
                label="Monthly cash in and cash out"
                categories={cash.months.map((row) => new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" }).format(new Date(`${row.month}-01`)))}
                series={[
                  { name: "Cash in", values: cash.months.map((row) => row.cashIn), colorClass: colors[2] },
                  { name: "Cash out", values: cash.months.map((row) => row.cashOut), colorClass: colors[3] },
                ]}
                formatValue={millions}
              />
            </Card>
          </div>
        )}
      </Tabs>
    </div>
  );
}
