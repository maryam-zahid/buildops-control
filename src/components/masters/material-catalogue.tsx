"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { saveMaterialAction, setMaterialActiveAction } from "@/actions/material.actions";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import DataList from "@/components/ui/data-list";
import FilterBar from "@/components/ui/filter-bar";
import { CheckboxFilter, SearchFilter, SelectFilter } from "@/components/ui/filter-controls";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";
import StatGrid from "@/components/ui/stat-grid";
import StatusText from "@/components/ui/status-text";

import { materialUnitValues } from "@/validations/material.schema";

import type { ActionState } from "@/types/action.types";
import type { MaterialItem } from "@/types/master-data.types";

const initialState: ActionState = { success: false, message: "" };

/* ========================================
   MATERIAL CATALOGUE (LIVE)
   Company-wide list. The Procurement Officer adds, edits and
   deactivates materials; everyone with procurement access can view.
======================================== */

function MaterialForm({ material, onDone }: { material: MaterialItem | null; onDone: () => void }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(async (previous: ActionState, formData: FormData) => {
    const result = await saveMaterialAction(material?.id ?? null, previous, formData);

    if (result.success) {
      router.refresh();
      if (material) onDone();
    }

    return result;
  }, initialState);

  return (
    <Card>
      <CardHeader
        title={material ? `Edit ${material.code}` : "Add Material"}
        description="Materials are shared by all projects. Name and unit together must be unique."
        actions={material && (
          <Button type="button" variant="ghost" size="small" onClick={onDone}>
            Cancel
          </Button>
        )}
      />
      <form action={action} className="space-y-4" key={material?.id ?? "new"}>
        <FormMessage state={state} />
        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-3">
          <FormField name="name" label="Material Name" required errors={state.errors?.name}>
            <input id="name" name="name" className="app-input" defaultValue={material?.name} placeholder="OPC Cement" />
          </FormField>
          <FormField name="unit" label="Unit" required errors={state.errors?.unit}>
            <select id="unit" name="unit" className="app-input" defaultValue={material?.unit ?? ""}>
              <option value="">Select unit</option>
              {materialUnitValues.map((unit) => (
                <option key={unit} value={unit}>{unit}</option>
              ))}
            </select>
          </FormField>
          <FormField name="category" label="Category" required errors={state.errors?.category}>
            <input id="category" name="category" className="app-input" defaultValue={material?.category} placeholder="Cement" />
          </FormField>
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving..." : material ? "Save Changes" : "Add Material"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default function MaterialCatalogue({ materials, canManage }: { materials: MaterialItem[]; canManage: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<MaterialItem | null>(null);
  const [category, setCategory] = useState("ALL");
  const [search, setSearch] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);
  const [toggleState, setToggleState] = useState<ActionState>(initialState);
  const [toggling, startTransition] = useTransition();

  const categories = [...new Set(materials.map((material) => material.category))].sort();
  const term = search.trim().toLowerCase();
  const filtered = materials.filter(
    (material) =>
      (category === "ALL" || material.category === category) &&
      (!activeOnly || material.isActive) &&
      (!term || `${material.code} ${material.name}`.toLowerCase().includes(term))
  );

  function toggle(material: MaterialItem) {
    startTransition(async () => {
      const result = await setMaterialActiveAction(material.id, !material.isActive);
      setToggleState(result);
      if (result.success) router.refresh();
    });
  }

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <StatGrid
        label="Material statistics"
        statistics={[
          { label: "Materials", value: materials.length, description: "In the company catalogue" },
          { label: "Active", value: materials.filter((material) => material.isActive).length, description: "Can be used in new records", tone: "success" },
          { label: "Categories", value: categories.length, description: categories.slice(0, 3).join(", ") || "None yet" },
        ]}
      />

      {canManage && (editing ? <MaterialForm key={editing.id} material={editing} onDone={() => setEditing(null)} /> : <MaterialForm key="new" material={null} onDone={() => undefined} />)}

      <FormMessage state={toggleState} />

      <FilterBar
        resultText={`Showing ${filtered.length} of ${materials.length} materials`}
        canReset={category !== "ALL" || search !== "" || activeOnly}
        onReset={() => {
          setCategory("ALL");
          setSearch("");
          setActiveOnly(false);
        }}
      >
        <SelectFilter id="mat-category" label="Category" value={category} allLabel="All categories" options={categories.map((value) => ({ value, label: value }))} onChange={setCategory} />
        <SearchFilter id="mat-search" placeholder="Code or name" value={search} onChange={setSearch} />
        <CheckboxFilter id="mat-active" label="Active only" checked={activeOnly} onChange={setActiveOnly} />
      </FilterBar>

      <DataList
        label="Materials"
        rows={filtered}
        rowKey={(material) => material.id}
        title={(material) => `${material.code} ${material.name}`}
        status={(material) => <StatusText label={material.isActive ? "Active" : "Inactive"} colorClass={material.isActive ? "text-success" : "text-muted"} />}
        emptyTitle={materials.length === 0 ? "No materials yet" : "No matching materials"}
        emptyDescription={materials.length === 0 ? "The Procurement Officer adds the first material above." : "Try another filter."}
        columns={[
          { key: "code", header: "Code", cell: (material) => <span className="font-semibold">{material.code}</span> },
          { key: "name", header: "Material", cell: (material) => material.name },
          { key: "unit", header: "Unit", mobile: true, cell: (material) => material.unit },
          { key: "category", header: "Category", mobile: true, cell: (material) => material.category },
          {
            key: "status",
            header: "Status",
            cell: (material) => <StatusText label={material.isActive ? "Active" : "Inactive"} colorClass={material.isActive ? "text-success" : "text-muted"} />,
          },
        ]}
        actions={canManage ? (material) => (
          <>
            <Button type="button" variant="secondary" size="small" onClick={() => setEditing(material)}>
              Edit
            </Button>
            <Button type="button" variant="ghost" size="small" disabled={toggling} onClick={() => toggle(material)}>
              {material.isActive ? "Deactivate" : "Activate"}
            </Button>
          </>
        ) : undefined}
      />
    </div>
  );
}
