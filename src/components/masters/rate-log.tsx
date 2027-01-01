"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";

import { recordMaterialRateAction } from "@/actions/rate.actions";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import DataList from "@/components/ui/data-list";
import FilterBar from "@/components/ui/filter-bar";
import { SelectFilter } from "@/components/ui/filter-controls";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";

import { formatDate } from "@/constants/project";
import { formatPKRRate } from "@/constants/format";

import type { ActionState } from "@/types/action.types";
import type { MaterialLatestRate, MaterialRateEntry, SupplierItem } from "@/types/master-data.types";

const initialState: ActionState = { success: false, message: "" };

/* ========================================
   R7 RATE LOG (LIVE)
   The Procurement Officer records rates; BOQ rate analysis suggests the
   latest rate. A change above 10% needs a note.
======================================== */

function RateForm({ materials, suppliers, today }: { materials: MaterialLatestRate[]; suppliers: SupplierItem[]; today: string }) {
  const router = useRouter();
  const [materialId, setMaterialId] = useState("");
  const [state, action, pending] = useActionState(async (previous: ActionState, formData: FormData) => {
    const result = await recordMaterialRateAction(previous, formData);
    if (result.success) router.refresh();
    return result;
  }, initialState);
  const chosen = materials.find((material) => material.id === materialId);
  const choices = suppliers.filter((supplier) => supplier.isActive && (!materialId || supplier.materials.some((material) => material.id === materialId)));

  return (
    <Card>
      <CardHeader title="Record a Rate" description="A change of more than 10% from the latest rate needs a note." />
      <form action={action} className="space-y-4">
        <FormMessage state={state} />
        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-4">
          <FormField name="materialId" label="Material" required errors={state.errors?.materialId}>
            <select id="materialId" name="materialId" className="app-input" value={materialId} onChange={(event) => setMaterialId(event.target.value)}>
              <option value="">Select material</option>
              {materials.map((material) => (
                <option key={material.id} value={material.id}>
                  {material.name} ({material.unit})
                </option>
              ))}
            </select>
          </FormField>
          <FormField
            name="rate"
            label="Rate (PKR per unit)"
            required
            description={chosen?.latestRate ? `Latest: ${formatPKRRate(chosen.latestRate)} on ${formatDate(chosen.rateDate)}` : undefined}
            errors={state.errors?.rate}
          >
            <input id="rate" name="rate" type="number" min="0" step="0.01" className="app-input" />
          </FormField>
          <FormField name="effectiveDate" label="Date" required errors={state.errors?.effectiveDate}>
            <input id="effectiveDate" name="effectiveDate" type="date" className="app-input" defaultValue={today} />
          </FormField>
          <FormField name="supplierId" label="Supplier" errors={state.errors?.supplierId}>
            <select id="supplierId" name="supplierId" className="app-input" defaultValue="">
              <option value="">Market rate (no supplier)</option>
              {choices.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </select>
          </FormField>
        </div>
        <FormField name="note" label="Note" errors={state.errors?.note}>
          <input id="note" name="note" className="app-input" placeholder="Required when the rate changes by more than 10%" />
        </FormField>
        <div className="flex justify-end">
          <Button type="submit" disabled={pending || materials.length === 0}>
            {pending ? "Saving..." : "Record Rate"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default function RateLog({
  materials,
  entries,
  suppliers,
  canManage,
  today,
}: {
  materials: MaterialLatestRate[];
  entries: MaterialRateEntry[];
  suppliers: SupplierItem[];
  canManage: boolean;
  today: string;
}) {
  const [materialId, setMaterialId] = useState("ALL");
  const names = new Map(materials.map((material) => [material.id, material]));
  const filtered = entries.filter((entry) => materialId === "ALL" || entry.materialId === materialId);

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      {canManage && <RateForm materials={materials} suppliers={suppliers} today={today} />}

      <Card>
        <CardHeader title="Latest Rates" description="Suggested in BOQ rate analysis." />
        {materials.length === 0 ? (
          <p className="text-sm text-muted">Add materials in the Materials catalogue first.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 text-sm tablet:grid-cols-2 desktop:grid-cols-3">
            {materials.map((material) => (
              <li key={material.id} className="rounded-lg border border-border p-3">
                <p className="font-semibold">{material.name}</p>
                <p className="text-muted">
                  {material.latestRate ? `${formatPKRRate(material.latestRate)} / ${material.unit} · ${formatDate(material.rateDate)}` : "No rate recorded"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <FilterBar resultText={`Showing ${filtered.length} of ${entries.length} rates`} canReset={materialId !== "ALL"} onReset={() => setMaterialId("ALL")}>
        <SelectFilter
          id="rate-material"
          label="Material"
          value={materialId}
          allLabel="All materials"
          options={materials.map((material) => ({ value: material.id, label: material.name }))}
          onChange={setMaterialId}
        />
      </FilterBar>

      <DataList
        label="Rate history"
        rows={filtered}
        rowKey={(entry) => entry.id}
        title={(entry) => `${names.get(entry.materialId)?.name ?? "Material"} · ${formatDate(entry.effectiveDate)}`}
        emptyTitle="No rates yet"
        emptyDescription="The Procurement Officer records the first rate above."
        columns={[
          { key: "date", header: "Date", cell: (entry) => formatDate(entry.effectiveDate) },
          { key: "material", header: "Material", cell: (entry) => names.get(entry.materialId)?.name },
          { key: "rate", header: "Rate", align: "right", mobile: true, cell: (entry) => `${formatPKRRate(entry.rate)} / ${names.get(entry.materialId)?.unit ?? ""}` },
          {
            key: "change",
            header: "Change",
            align: "right",
            mobile: true,
            cell: (entry) =>
              entry.changePercent === null ? "First rate" : (
                <span className={Math.abs(entry.changePercent) > 10 ? "font-semibold text-danger" : ""}>
                  {entry.changePercent > 0 ? "+" : ""}
                  {entry.changePercent}%
                </span>
              ),
          },
          { key: "supplier", header: "Supplier", cell: (entry) => entry.supplierName ?? "Market" },
          { key: "note", header: "Note", cell: (entry) => entry.note ?? "" },
          { key: "by", header: "Recorded by", cell: (entry) => entry.recordedBy },
        ]}
      />
    </div>
  );
}
