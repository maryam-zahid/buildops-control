"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { saveSupplierAction, setSupplierActiveAction } from "@/actions/supplier.actions";

import Button, { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import DataList from "@/components/ui/data-list";
import DetailList from "@/components/ui/detail-list";
import FilterBar from "@/components/ui/filter-bar";
import { CheckboxFilter, SearchFilter, SelectFilter } from "@/components/ui/filter-controls";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";
import StatGrid from "@/components/ui/stat-grid";
import StatusText from "@/components/ui/status-text";

import type { ActionState } from "@/types/action.types";
import type { MaterialOption, SupplierItem } from "@/types/master-data.types";

const initialState: ActionState = { success: false, message: "" };

/* ========================================
   SUPPLIER REGISTER (LIVE)
   Company-wide list. The Procurement Officer adds, edits and
   deactivates suppliers and the materials they supply.
======================================== */

function activeText(supplier: SupplierItem) {
  return <StatusText label={supplier.isActive ? "Active" : "Inactive"} colorClass={supplier.isActive ? "text-success" : "text-muted"} />;
}

function materialNames(supplier: SupplierItem) {
  return supplier.materials.map((material) => material.name).join(", ");
}

function SupplierForm({
  supplier,
  materials,
  onDone,
}: {
  supplier: SupplierItem | null;
  materials: MaterialOption[];
  onDone: () => void;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(async (previous: ActionState, formData: FormData) => {
    const result = await saveSupplierAction(supplier?.id ?? null, previous, formData);

    if (result.success) {
      router.refresh();
      if (supplier) onDone();
    }

    return result;
  }, initialState);

  // Keep materials already linked to this supplier even if they became inactive.
  const choices = [
    ...materials,
    ...(supplier?.materials.filter((linked) => !materials.some((material) => material.id === linked.id)) ?? []),
  ];
  const selected = new Set(supplier?.materials.map((material) => material.id));

  return (
    <Card>
      <CardHeader
        title={supplier ? `Edit ${supplier.code}` : "Add Supplier"}
        description="Suppliers are shared by all projects."
        actions={supplier && (
          <Button type="button" variant="ghost" size="small" onClick={onDone}>
            Cancel
          </Button>
        )}
      />
      {choices.length === 0 ? (
        <p className="text-sm text-muted">Add materials to the Materials catalogue first. Each supplier must supply at least one material.</p>
      ) : (
        <form action={action} className="space-y-4">
          <FormMessage state={state} />
          <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
            <FormField name="name" label="Supplier Name" required errors={state.errors?.name}>
              <input id="name" name="name" className="app-input" defaultValue={supplier?.name} />
            </FormField>
            <FormField name="category" label="Category" required errors={state.errors?.category}>
              <input id="category" name="category" className="app-input" defaultValue={supplier?.category} placeholder="Cement and steel" />
            </FormField>
            <FormField name="city" label="City" required errors={state.errors?.city}>
              <input id="city" name="city" className="app-input" defaultValue={supplier?.city} />
            </FormField>
            <FormField name="contactName" label="Contact Person" errors={state.errors?.contactName}>
              <input id="contactName" name="contactName" className="app-input" defaultValue={supplier?.contactName ?? ""} />
            </FormField>
            <FormField name="phone" label="Phone" required errors={state.errors?.phone}>
              <input id="phone" name="phone" type="tel" className="app-input" defaultValue={supplier?.phone} placeholder="0300-5551234" />
            </FormField>
          </div>
          <fieldset className="space-y-2">
            <legend className="app-label">
              Materials Supplied <span className="text-danger" aria-hidden="true">*</span>
            </legend>
            <div className="grid grid-cols-1 gap-2 tablet:grid-cols-2 desktop:grid-cols-3">
              {choices.map((material) => (
                <label key={material.id} className="flex min-h-11 items-center gap-3 text-sm">
                  <input type="checkbox" name="materialIds" value={material.id} defaultChecked={selected.has(material.id)} className="size-4" />
                  {material.name} ({material.unit})
                </label>
              ))}
            </div>
            {state.errors?.materialIds && (
              <p role="alert" className="text-sm text-danger">
                {state.errors.materialIds.join(" ")}
              </p>
            )}
          </fieldset>
          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving..." : supplier ? "Save Changes" : "Add Supplier"}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

export function SupplierRegister({
  suppliers,
  materials,
  canManage,
}: {
  suppliers: SupplierItem[];
  materials: MaterialOption[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<SupplierItem | null>(null);
  const [category, setCategory] = useState("ALL");
  const [search, setSearch] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);
  const [toggleState, setToggleState] = useState<ActionState>(initialState);
  const [toggling, startTransition] = useTransition();

  const categories = [...new Set(suppliers.map((supplier) => supplier.category))].sort();
  const term = search.trim().toLowerCase();
  const filtered = suppliers.filter(
    (supplier) =>
      (category === "ALL" || supplier.category === category) &&
      (!activeOnly || supplier.isActive) &&
      (!term || `${supplier.code} ${supplier.name} ${supplier.city} ${supplier.contactName ?? ""}`.toLowerCase().includes(term))
  );

  function toggle(supplier: SupplierItem) {
    startTransition(async () => {
      const result = await setSupplierActiveAction(supplier.id, !supplier.isActive);
      setToggleState(result);
      if (result.success) router.refresh();
    });
  }

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <StatGrid
        label="Supplier statistics"
        statistics={[
          { label: "Suppliers", value: suppliers.length, description: "In the company register" },
          { label: "Active", value: suppliers.filter((supplier) => supplier.isActive).length, description: "Can receive new orders", tone: "success" },
          { label: "Categories", value: categories.length, description: categories.slice(0, 3).join(", ") || "None yet" },
        ]}
      />

      {canManage && (editing ? (
        <SupplierForm key={editing.id} supplier={editing} materials={materials} onDone={() => setEditing(null)} />
      ) : (
        <SupplierForm key="new" supplier={null} materials={materials} onDone={() => undefined} />
      ))}

      <FormMessage state={toggleState} />

      <FilterBar
        resultText={`Showing ${filtered.length} of ${suppliers.length} suppliers`}
        canReset={category !== "ALL" || search !== "" || activeOnly}
        onReset={() => {
          setCategory("ALL");
          setSearch("");
          setActiveOnly(false);
        }}
      >
        <SelectFilter id="sup-category" label="Category" value={category} allLabel="All categories" options={categories.map((value) => ({ value, label: value }))} onChange={setCategory} />
        <SearchFilter id="sup-search" placeholder="Name, city or contact" value={search} onChange={setSearch} />
        <CheckboxFilter id="sup-active" label="Active only" checked={activeOnly} onChange={setActiveOnly} />
      </FilterBar>

      <DataList
        label="Suppliers"
        rows={filtered}
        rowKey={(supplier) => supplier.id}
        title={(supplier) => `${supplier.code} ${supplier.name}`}
        status={activeText}
        emptyTitle={suppliers.length === 0 ? "No suppliers yet" : "No matching suppliers"}
        emptyDescription={suppliers.length === 0 ? "The Procurement Officer adds the first supplier above." : "Try another filter."}
        columns={[
          { key: "name", header: "Supplier", cell: (supplier) => <span className="font-semibold">{supplier.code} {supplier.name}</span> },
          { key: "category", header: "Category", mobile: true, cell: (supplier) => supplier.category },
          { key: "city", header: "City", mobile: true, cell: (supplier) => supplier.city },
          { key: "contact", header: "Contact", cell: (supplier) => [supplier.contactName, supplier.phone].filter(Boolean).join(" · ") },
          { key: "materials", header: "Materials", cell: materialNames },
          { key: "status", header: "Status", cell: activeText },
        ]}
        actions={(supplier) => (
          <>
            <LinkButton href={`/dashboard/procurement/suppliers/${supplier.id}`} variant="secondary" size="small">
              View
            </LinkButton>
            {canManage && (
              <>
                <Button type="button" variant="secondary" size="small" onClick={() => setEditing(supplier)}>
                  Edit
                </Button>
                <Button type="button" variant="ghost" size="small" disabled={toggling} onClick={() => toggle(supplier)}>
                  {supplier.isActive ? "Deactivate" : "Activate"}
                </Button>
              </>
            )}
          </>
        )}
      />
    </div>
  );
}

export function SupplierProfile({ supplier }: { supplier: SupplierItem }) {
  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <Card>
        <CardHeader
          title={`${supplier.code} ${supplier.name}`}
          description={supplier.isActive ? "Active supplier" : "Inactive: cannot receive new orders"}
          actions={
            <LinkButton href="/dashboard/procurement/suppliers" variant="secondary" size="small">
              Back to Suppliers
            </LinkButton>
          }
        />
        <DetailList
          items={[
            { label: "Category", value: supplier.category },
            { label: "City", value: supplier.city },
            { label: "Contact", value: [supplier.contactName, supplier.phone].filter(Boolean).join(" · ") },
            { label: "Materials", value: materialNames(supplier) },
          ]}
        />
      </Card>

      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-2">
        <Card>
          <CardHeader title="Purchase History" />
          <p className="text-sm text-muted">Purchase orders are not live yet. This supplier&apos;s orders will be listed here once purchasing is connected.</p>
        </Card>
        <Card>
          <CardHeader title="Rate History" />
          <p className="text-sm text-muted">The rate log is not live yet. Rates quoted by this supplier will be listed here once it is connected.</p>
        </Card>
      </div>
    </div>
  );
}
