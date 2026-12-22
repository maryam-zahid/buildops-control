"use client";

import { useState } from "react";

import Button, { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import DataList from "@/components/ui/data-list";
import DetailList from "@/components/ui/detail-list";
import EmptyState from "@/components/ui/empty-state";
import FilterBar from "@/components/ui/filter-bar";
import { CheckboxFilter, SearchFilter, SelectFilter } from "@/components/ui/filter-controls";
import FormDialog from "@/components/ui/form-dialog";
import { TextInput } from "@/components/ui/inputs";
import StatGrid from "@/components/ui/stat-grid";
import StatusText from "@/components/ui/status-text";
import DemoResultMessage from "@/components/demo/demo-result-message";
import { useProcurementDemo } from "@/components/demo/demo-project-data-provider";

import { formatNumber, formatPKR } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { demoMaterials, getDemoMaterial } from "@/demo/materials";
import {
  committedOrders,
  invoiceSummaries,
  purchaseOrderStatusColors,
  purchaseOrderStatusLabels,
  purchaseOrderTotal,
  saveSupplier,
} from "@/demo/procurement";

import type { SupplierItem } from "@/types/procurement.types";

/* ========================================
   R6 SUPPLIERS
   List with category filter, add / edit dialog, and a detail view
   with purchase, invoice and rate history.
======================================== */

type Draft = { name: string; category: string; city: string; contactName: string; phone: string; materialIds: string[]; isActive: boolean };

const emptyDraft: Draft = { name: "", category: "", city: "", contactName: "", phone: "", materialIds: [], isActive: true };

function validateSupplier(draft: Draft, names: string[]) {
  const errors: Record<string, string> = {};

  if (draft.name.trim().length < 3) {
    errors.name = "Enter the supplier name (at least 3 characters).";
  } else if (names.includes(draft.name.trim().toLowerCase())) {
    errors.name = "A supplier with this name already exists.";
  }

  if (!draft.category.trim()) {
    errors.category = "Enter a category.";
  }

  if (!draft.city.trim()) {
    errors.city = "Enter the city.";
  }

  if (!/^0\d{3}-?\d{7}$/.test(draft.phone.trim())) {
    errors.phone = "Enter a mobile number like 0300-5551234.";
  }

  if (draft.materialIds.length === 0) {
    errors.materialIds = "Choose at least one material.";
  }

  return errors;
}

export function SuppliersList({ projectId, canManage }: { projectId: string; canManage: boolean }) {
  const { state, update } = useProcurementDemo(projectId);
  const [category, setCategory] = useState("ALL");
  const [search, setSearch] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);
  const [editing, setEditing] = useState<SupplierItem | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  const categories = [...new Set(state.suppliers.map((supplier) => supplier.category))].sort();
  const committed = committedOrders(state);
  const filtered = state.suppliers.filter((supplier) => {
    const term = search.trim().toLowerCase();

    return (
      (category === "ALL" || supplier.category === category) &&
      (!activeOnly || supplier.isActive) &&
      (!term || `${supplier.name} ${supplier.city} ${supplier.contactName}`.toLowerCase().includes(term))
    );
  });

  function open(target: SupplierItem | "new") {
    setEditing(target);
    setErrors({});
    setDraft(target === "new" ? emptyDraft : { ...target });
  }

  function submit() {
    const names = state.suppliers
      .filter((supplier) => editing === "new" || supplier.id !== editing?.id)
      .map((supplier) => supplier.name.toLowerCase());
    const nextErrors = validateSupplier(draft, names);

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0 || !editing) {
      return;
    }

    const id = editing === "new" ? `sup-new-${state.suppliers.length + 1}` : editing.id;

    update((current) => saveSupplier(current, { ...draft, id, name: draft.name.trim(), phone: draft.phone.trim() }));
    setMessage(`${draft.name.trim()} is shown ${editing === "new" ? "as a new supplier" : "with your changes"}.`);
    setEditing(null);
  }

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <StatGrid
        label="Supplier statistics"
        statistics={[
          { label: "Suppliers", value: state.suppliers.length, description: "In the register" },
          { label: "Active", value: state.suppliers.filter((supplier) => supplier.isActive).length, description: "Can receive orders", tone: "success" },
          { label: "Categories", value: categories.length, description: categories.slice(0, 3).join(", ") },
          { label: "Committed", value: formatPKR(committed.reduce((sum, order) => sum + purchaseOrderTotal(order), 0)), description: "Issued and received POs" },
        ]}
      />

      {canManage && (
        <div className="flex justify-end">
          <Button type="button" onClick={() => open("new")}>
            Add Supplier
          </Button>
        </div>
      )}

      <DemoResultMessage message={message} />

      <FilterBar
        resultText={`Showing ${filtered.length} of ${state.suppliers.length} suppliers`}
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
        title={(supplier) => supplier.name}
        status={(supplier) => <StatusText label={supplier.isActive ? "Active" : "Inactive"} colorClass={supplier.isActive ? "text-success" : "text-muted"} />}
        emptyTitle="No matching suppliers"
        columns={[
          { key: "name", header: "Supplier", cell: (supplier) => <span className="font-semibold">{supplier.name}</span> },
          { key: "category", header: "Category", mobile: true, cell: (supplier) => supplier.category },
          { key: "city", header: "City", mobile: true, cell: (supplier) => supplier.city },
          { key: "contact", header: "Contact", cell: (supplier) => `${supplier.contactName} · ${supplier.phone}` },
          { key: "materials", header: "Materials", cell: (supplier) => supplier.materialIds.map((id) => getDemoMaterial(id)?.name).join(", ") },
          {
            key: "orders",
            header: "POs",
            align: "right",
            mobile: true,
            cell: (supplier) => committed.filter((order) => order.supplierId === supplier.id).length,
          },
          {
            key: "status",
            header: "Status",
            cell: (supplier) => <StatusText label={supplier.isActive ? "Active" : "Inactive"} colorClass={supplier.isActive ? "text-success" : "text-muted"} />,
          },
        ]}
        actions={(supplier) => (
          <>
            <LinkButton href={`/dashboard/procurement/suppliers/${supplier.id}?project=${projectId}`} variant="secondary" size="small">
              View
            </LinkButton>
            {canManage && (
              <Button type="button" variant="secondary" size="small" onClick={() => open(supplier)}>
                Edit
              </Button>
            )}
          </>
        )}
      />

      <FormDialog
        open={editing !== null}
        title={editing === "new" ? "Add Supplier" : `Edit ${editing?.name ?? "Supplier"}`}
        submitLabel={editing === "new" ? "Add Supplier" : "Save Changes"}
        onSubmit={submit}
        onCancel={() => setEditing(null)}
      >
        <TextInput name="sup-name" label="Name" required value={draft.name} onChange={(name) => setDraft({ ...draft, name })} error={errors.name} />
        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
          <TextInput name="sup-cat" label="Category" required value={draft.category} onChange={(value) => setDraft({ ...draft, category: value })} error={errors.category} />
          <TextInput name="sup-city" label="City" required value={draft.city} onChange={(city) => setDraft({ ...draft, city })} error={errors.city} />
          <TextInput name="sup-contact" label="Contact person" value={draft.contactName} onChange={(contactName) => setDraft({ ...draft, contactName })} />
          <TextInput name="sup-phone" label="Phone" type="tel" required value={draft.phone} onChange={(phone) => setDraft({ ...draft, phone })} error={errors.phone} />
        </div>
        <fieldset className="space-y-2">
          <legend className="app-label">
            Materials supplied <span className="text-danger" aria-hidden="true">*</span>
          </legend>
          <div className="grid grid-cols-1 gap-2 tablet:grid-cols-2">
            {demoMaterials.map((material) => (
              <label key={material.id} className="flex min-h-11 items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  className="size-4"
                  checked={draft.materialIds.includes(material.id)}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      materialIds: event.target.checked
                        ? [...draft.materialIds, material.id]
                        : draft.materialIds.filter((id) => id !== material.id),
                    })
                  }
                />
                {material.name}
              </label>
            ))}
          </div>
          {errors.materialIds && (
            <p role="alert" className="text-sm text-danger">
              {errors.materialIds}
            </p>
          )}
        </fieldset>
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input type="checkbox" className="size-4" checked={draft.isActive} onChange={(event) => setDraft({ ...draft, isActive: event.target.checked })} />
          Active (can receive new purchase orders)
        </label>
      </FormDialog>
    </div>
  );
}

export function SupplierDetail({ projectId, supplierId }: { projectId: string; supplierId: string }) {
  const { state } = useProcurementDemo(projectId);
  const supplier = state.suppliers.find((item) => item.id === supplierId);

  if (!supplier) {
    return <EmptyState title="Supplier not found" description="It may have been added before the page was reloaded." />;
  }

  const orders = state.purchaseOrders.filter((order) => order.supplierId === supplier.id);
  const invoices = invoiceSummaries(state).filter((summary) => summary.order?.supplierId === supplier.id && summary.invoice.status !== "VOID");
  const rates = state.rates.filter((entry) => entry.supplierId === supplier.id).sort((a, b) => b.date.localeCompare(a.date));
  const invoiced = invoices.reduce((sum, summary) => sum + summary.total, 0);
  const paid = invoices.reduce((sum, summary) => sum + summary.paid, 0);

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <Card>
        <CardHeader
          title={supplier.name}
          description={supplier.isActive ? "Active supplier" : "Inactive: cannot receive new orders"}
          actions={
            <LinkButton href={`/dashboard/procurement/suppliers?project=${projectId}`} variant="secondary" size="small">
              Back to Suppliers
            </LinkButton>
          }
        />
        <DetailList
          items={[
            { label: "Category", value: supplier.category },
            { label: "City", value: supplier.city },
            { label: "Contact", value: `${supplier.contactName} · ${supplier.phone}` },
            { label: "Materials", value: supplier.materialIds.map((id) => getDemoMaterial(id)?.name).join(", ") },
            { label: "Invoiced", value: formatPKR(invoiced) },
            { label: "Paid (recorded)", value: `${formatPKR(paid)} · balance ${formatPKR(invoiced - paid)}` },
          ]}
        />
      </Card>

      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-2">
        <Card>
          <CardHeader title="Purchase History" />
          {orders.length === 0 ? (
            <p className="text-sm text-muted">No purchase orders yet.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {orders.map((order) => (
                <li key={order.id} className="flex items-start justify-between gap-3 py-3 first:pt-0">
                  <span>
                    <span className="font-semibold">{order.code}</span> · {formatDate(order.orderDate)}
                    <span className="block text-muted">{formatPKR(purchaseOrderTotal(order))}</span>
                  </span>
                  <StatusText label={purchaseOrderStatusLabels[order.status]} colorClass={purchaseOrderStatusColors[order.status]} />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="Rate History" description="Rates quoted by this supplier in the Rate Log." />
          {rates.length === 0 ? (
            <p className="text-sm text-muted">No rates recorded.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {rates.map((entry) => {
                const material = getDemoMaterial(entry.materialId);

                return (
                  <li key={entry.id} className="flex justify-between gap-3 py-2 first:pt-0">
                    <span>
                      {material?.name} · {formatDate(entry.date)}
                    </span>
                    <span className="font-semibold tabular-nums">
                      PKR {formatNumber(entry.rate)} / {material?.unit}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
