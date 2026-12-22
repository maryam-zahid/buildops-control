"use client";

import { useState } from "react";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import DataList from "@/components/ui/data-list";
import FilterBar from "@/components/ui/filter-bar";
import { SearchFilter, SelectFilter } from "@/components/ui/filter-controls";
import { FormErrorSummary, SelectInput, TextArea, TextInput } from "@/components/ui/inputs";
import StatGrid from "@/components/ui/stat-grid";
import DemoResultMessage from "@/components/demo/demo-result-message";
import { useCostDemo, useProjectRecordsDemo } from "@/components/demo/demo-project-data-provider";

import { todayInPakistan } from "@/lib/dates";
import { calculateItemCost } from "@/lib/boq";
import { validateCostEntry } from "@/lib/project-rules";
import { formatPKR } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { addCostEntry } from "@/demo/project-records";

import type { CostEntryType } from "@/types/project-records.types";

/* K5 Labour and Other Costs: entry form against a BOQ item and the
   list, compared with each item's labour and other budget. Marked as
   awaiting team approval in D1. */

const typeLabels: Record<CostEntryType, string> = { LABOUR: "Labour", OTHER: "Other (hire, fuel, sundries)" };

export default function CostEntries({ projectId, canRecord, recorderName }: { projectId: string; canRecord: boolean; recorderName: string }) {
  const { state: cost } = useCostDemo(projectId);
  const { state, update } = useProjectRecordsDemo(projectId);
  const [form, setForm] = useState(() => ({ boqItemCode: "", type: "LABOUR", amount: "", date: todayInPakistan(), description: "" }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [type, setType] = useState("ALL");
  const [search, setSearch] = useState("");

  const items = cost.items;
  const label = (code: string) => {
    const item = items.find((candidate) => candidate.code === code);
    return item ? `${item.code} ${item.description}` : code;
  };
  const filtered = state.costEntries.filter((entry) => {
    const term = search.trim().toLowerCase();
    return (type === "ALL" || entry.type === type) && (!term || `${entry.code} ${label(entry.boqItemCode)} ${entry.description}`.toLowerCase().includes(term));
  });
  const labourBudget = items.reduce((sum, item) => sum + calculateItemCost(item).labourCost, 0);
  const otherBudget = items.reduce((sum, item) => sum + calculateItemCost(item).otherCost, 0);
  const labourSpent = state.costEntries.filter((entry) => entry.type === "LABOUR").reduce((sum, entry) => sum + entry.amount, 0);
  const otherSpent = state.costEntries.filter((entry) => entry.type === "OTHER").reduce((sum, entry) => sum + entry.amount, 0);
  const selected = items.find((item) => item.code === form.boqItemCode);
  const selectedBudget = selected ? calculateItemCost(selected) : null;
  const selectedSpent = state.costEntries.filter((entry) => entry.boqItemCode === form.boqItemCode && entry.type === form.type).reduce((sum, entry) => sum + entry.amount, 0);
  const typeBudget = selectedBudget ? (form.type === "LABOUR" ? selectedBudget.labourCost : selectedBudget.otherCost) : 0;
  const over = selectedBudget && selectedSpent + Number(form.amount || 0) > typeBudget;

  function submit() {
    const amount = Number(form.amount);
    const nextErrors = validateCostEntry({ ...form, amount, today: todayInPakistan() });
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const result = addCostEntry(state, {
      boqItemCode: form.boqItemCode,
      type: form.type as CostEntryType,
      amount,
      date: form.date,
      description: form.description.trim(),
      recordedByName: recorderName,
    });

    update(() => result.state);
    setMessage(`${result.code} for ${formatPKR(amount)} is shown on ${form.boqItemCode}; cost reports include it as actual cost.`);
    setForm({ ...form, amount: "", description: "" });
  }

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <p role="note" className="rounded-lg border border-border bg-surface-hover px-4 py-3 text-sm">
        Labour and other costs are still marked “awaiting team approval” in the D1 design. This screen shows the proposed workflow.
      </p>

      <StatGrid
        label="Labour and other cost statistics"
        statistics={[
          { label: "Labour Spent", value: formatPKR(labourSpent), description: `of ${formatPKR(labourBudget)} BOQ labour`, tone: labourSpent > labourBudget ? "danger" : "default" },
          { label: "Other Spent", value: formatPKR(otherSpent), description: `of ${formatPKR(otherBudget)} BOQ other`, tone: otherSpent > otherBudget ? "danger" : "default" },
          { label: "Entries", value: state.costEntries.length, description: "Recorded on this project" },
          { label: "Items with Costs", value: new Set(state.costEntries.map((entry) => entry.boqItemCode)).size, description: "BOQ items" },
        ]}
      />

      <DemoResultMessage message={message} />

      {canRecord && (
        <Card className="space-y-5">
          <CardHeader title="Record Cost" description="Material costs come from supplier invoices; record labour and other costs here." />
          <div className="grid grid-cols-1 gap-5 tablet:grid-cols-2 desktop:grid-cols-4">
            <SelectInput name="ce-item" label="BOQ item" required value={form.boqItemCode} onChange={(boqItemCode) => setForm({ ...form, boqItemCode })} placeholder="Select item" options={items.map((item) => ({ value: item.code, label: `${item.code} ${item.description}` }))} error={errors.boqItemCode} />
            <SelectInput name="ce-type" label="Type" required value={form.type} onChange={(value) => setForm({ ...form, type: value })} options={Object.entries(typeLabels).map(([value, text]) => ({ value, label: text }))} error={errors.type} />
            <TextInput name="ce-amount" label="Amount (PKR)" type="number" required value={form.amount} onChange={(amount) => setForm({ ...form, amount })} error={errors.amount} />
            <TextInput name="ce-date" label="Date" type="date" required value={form.date} onChange={(date) => setForm({ ...form, date })} error={errors.date} />
          </div>
          <TextArea name="ce-desc" label="Description" required value={form.description} onChange={(description) => setForm({ ...form, description })} error={errors.description} />
          {selectedBudget && (
            <p className={`text-sm ${over ? "font-semibold text-warning" : "text-muted"}`}>
              {form.boqItemCode} {form.type === "LABOUR" ? "labour" : "other"} budget {formatPKR(typeBudget)} · recorded {formatPKR(selectedSpent)}
              {over && " · this entry goes over the budget; consider a budget change request"}
            </p>
          )}
          <FormErrorSummary show={Object.keys(errors).length > 0} />
          <div className="flex justify-end">
            <Button type="button" onClick={submit}>
              Record Cost
            </Button>
          </div>
        </Card>
      )}

      <FilterBar
        resultText={`Showing ${filtered.length} of ${state.costEntries.length} entries`}
        canReset={type !== "ALL" || search !== ""}
        onReset={() => {
          setType("ALL");
          setSearch("");
        }}
      >
        <SelectFilter id="ce-filter-type" label="Type" value={type} allLabel="All types" options={Object.entries(typeLabels).map(([value, text]) => ({ value, label: text }))} onChange={setType} />
        <SearchFilter id="ce-search" placeholder="Entry, item or description" value={search} onChange={setSearch} />
      </FilterBar>

      <DataList
        label="Cost entries"
        rows={filtered}
        rowKey={(entry) => entry.id}
        title={(entry) => `${entry.code} · ${formatPKR(entry.amount)}`}
        emptyTitle="No matching entries"
        columns={[
          { key: "code", header: "Entry", cell: (entry) => <span className="font-semibold">{entry.code}</span> },
          { key: "date", header: "Date", mobile: true, cell: (entry) => formatDate(entry.date) },
          { key: "item", header: "BOQ item", mobile: true, cell: (entry) => label(entry.boqItemCode) },
          { key: "type", header: "Type", mobile: true, cell: (entry) => typeLabels[entry.type] },
          { key: "desc", header: "Description", cell: (entry) => entry.description },
          { key: "amount", header: "Amount", align: "right", cell: (entry) => formatPKR(entry.amount) },
        ]}
      />
    </div>
  );
}
