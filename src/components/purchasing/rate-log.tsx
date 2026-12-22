"use client";

import { useState } from "react";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import FormDialog from "@/components/ui/form-dialog";
import { SelectInput, TextArea, TextInput } from "@/components/ui/inputs";
import StatGrid from "@/components/ui/stat-grid";
import LineChart from "@/components/charts/line-chart";
import DemoResultMessage from "@/components/demo/demo-result-message";
import { useProcurementDemo } from "@/components/demo/demo-project-data-provider";

import { todayInPakistan } from "@/lib/dates";
import { RATE_ALERT_PERCENT, isLargeRateChange } from "@/lib/purchasing";
import { rateChangePercent } from "@/lib/stock";
import { formatNumber } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { demoMaterials, getDemoMaterial } from "@/demo/materials";
import { addRate, getSupplier, latestRate, rateHistory } from "@/demo/procurement";

/* R7 Rate Log: material selector, rate table, trend chart and the
   Add Rate form with a warning when the change is more than 10%. */

const shortDate = (value: string) => new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(new Date(value));

export default function RateLog({
  projectId,
  canManage,
  recorderName,
  initialMaterialId,
}: {
  projectId: string;
  canManage: boolean;
  recorderName: string;
  initialMaterialId: string | null;
}) {
  const { state, update } = useProcurementDemo(projectId);
  const [materialId, setMaterialId] = useState(
    initialMaterialId && getDemoMaterial(initialMaterialId) ? initialMaterialId : demoMaterials[0].id
  );
  const [open, setOpen] = useState(false);
  const [rate, setRate] = useState("");
  const [date, setDate] = useState(todayInPakistan);
  const [supplierId, setSupplierId] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  const material = getDemoMaterial(materialId)!;
  const history = rateHistory(state, materialId);
  const current = latestRate(state, materialId);
  const previous = history[history.length - 2]?.rate ?? current;
  const change = rateChangePercent(previous, current);
  const proposed = Number(rate);
  const large = proposed > 0 && isLargeRateChange(current, proposed);
  const orders = state.purchaseOrders.filter((order) => order.status !== "CANCELLED" && order.lines.some((line) => line.materialId === materialId));
  const ordered = orders.flatMap((order) => order.lines.filter((line) => line.materialId === materialId));
  const averagePo = ordered.length
    ? ordered.reduce((sum, line) => sum + line.rate * line.quantity, 0) / ordered.reduce((sum, line) => sum + line.quantity, 0)
    : 0;

  function submit() {
    const nextErrors: Record<string, string> = {};

    if (!(proposed > 0)) {
      nextErrors.rate = "Enter a rate more than zero.";
    }

    if (!date) {
      nextErrors.date = "Enter the date.";
    } else if (date > todayInPakistan()) {
      nextErrors.date = "The rate date cannot be in the future.";
    } else if (history.length && date < history[history.length - 1].date) {
      nextErrors.date = `The date cannot be before the latest entry (${formatDate(history[history.length - 1].date)}).`;
    }

    if (large && note.trim().length < 10) {
      nextErrors.note = `The change is more than ${RATE_ALERT_PERCENT}%. Explain it (at least 10 characters).`;
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    update((state) =>
      addRate(state, {
        materialId,
        rate: proposed,
        date,
        supplierId: supplierId || null,
        source: supplierId ? "Supplier quotation" : "Market survey",
        note: note.trim() || null,
        recordedByName: recorderName,
      })
    );
    setMessage(
      `${material.name} is shown at PKR ${formatNumber(proposed)} per ${material.unit} (${rateChangePercent(current, proposed) > 0 ? "+" : ""}${rateChangePercent(current, proposed)}%). New PO lines suggest this rate; the locked BOQ does not change.`
    );
    setOpen(false);
    setRate("");
    setNote("");
  }

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <div className="flex flex-col gap-4 tablet:flex-row tablet:items-end tablet:justify-between">
        <div className="w-full tablet:max-w-sm">
          <SelectInput
            name="rate-material"
            label="Material"
            value={materialId}
            onChange={setMaterialId}
            options={demoMaterials.map((item) => ({ value: item.id, label: `${item.name} (${item.unit})` }))}
          />
        </div>
        {canManage && (
          <Button type="button" onClick={() => setOpen(true)}>
            Add Rate
          </Button>
        )}
      </div>

      <DemoResultMessage message={message} />

      <StatGrid
        label="Rate statistics"
        statistics={[
          { label: "Latest Rate", value: `PKR ${formatNumber(current)}`, description: `per ${material.unit}` },
          { label: "Previous Rate", value: `PKR ${formatNumber(previous)}`, description: history.length > 1 ? formatDate(history[history.length - 2].date) : "—" },
          {
            label: "Change",
            value: `${change > 0 ? "+" : ""}${change}%`,
            description: `Alert above ${RATE_ALERT_PERCENT}%`,
            tone: Math.abs(change) > RATE_ALERT_PERCENT ? "danger" : change > 0 ? "warning" : "success",
          },
          { label: "Average PO Rate", value: averagePo ? `PKR ${formatNumber(Math.round(averagePo * 100) / 100)}` : "—", description: `${orders.length} purchase orders` },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-[3fr_2fr]">
        <Card>
          <CardHeader title="Rate Trend" description={`${material.name}, PKR per ${material.unit}`} />
          <LineChart
            label={`Rate trend for ${material.name}`}
            labels={history.map((entry) => shortDate(entry.date))}
            series={[{ name: material.name, values: history.map((entry) => entry.rate), colorClass: "fill-primary-hover" }]}
            formatValue={(value) => formatNumber(Math.round(value))}
          />
        </Card>
        <Card>
          <CardHeader title="Rate Entries" />
          <ul className="divide-y divide-border text-sm">
            {[...history].reverse().map((entry, index, list) => {
              const before = list[index + 1]?.rate;
              const delta = before ? rateChangePercent(before, entry.rate) : 0;

              return (
                <li key={entry.id} className="flex items-start justify-between gap-3 py-3 first:pt-0">
                  <span>
                    <span className="font-semibold">{formatDate(entry.date)}</span>
                    <span className="block text-muted">
                      {entry.supplierId ? getSupplier(state, entry.supplierId)?.name : entry.source} · {entry.recordedByName}
                    </span>
                    {entry.note && <span className="block break-words text-muted">&ldquo;{entry.note}&rdquo;</span>}
                  </span>
                  <span className="text-right tabular-nums">
                    <span className="block font-semibold">PKR {formatNumber(entry.rate)}</span>
                    {before !== undefined && (
                      <span className={`block text-xs ${Math.abs(delta) > RATE_ALERT_PERCENT ? "font-semibold text-danger" : "text-muted"}`}>
                        {delta > 0 ? "+" : ""}
                        {delta}%
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <FormDialog
        open={open}
        title={`Add Rate · ${material.name}`}
        description={`Current rate PKR ${formatNumber(current)} per ${material.unit}.`}
        submitLabel="Add Rate"
        onSubmit={submit}
        onCancel={() => setOpen(false)}
      >
        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
          <TextInput name="rate-value" label={`Rate (PKR per ${material.unit})`} type="number" step="0.01" required value={rate} onChange={setRate} error={errors.rate} />
          <TextInput name="rate-date" label="Date" type="date" required value={date} onChange={setDate} error={errors.date} />
        </div>
        <SelectInput
          name="rate-supplier"
          label="Supplier"
          value={supplierId}
          onChange={setSupplierId}
          placeholder="Market survey (no supplier)"
          options={state.suppliers.filter((item) => item.materialIds.includes(materialId)).map((item) => ({ value: item.id, label: item.name }))}
        />
        {large && (
          <p role="alert" className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm font-medium text-warning">
            This is a {rateChangePercent(current, proposed) > 0 ? "+" : ""}
            {rateChangePercent(current, proposed)}% change from the current rate. Check the quotation and explain the change.
          </p>
        )}
        <TextArea name="rate-note" label="Note" required={large} value={note} onChange={setNote} error={errors.note} />
      </FormDialog>
    </div>
  );
}
