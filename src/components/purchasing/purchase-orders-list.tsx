"use client";

import { useState } from "react";

import { LinkButton } from "@/components/ui/button";
import DataList from "@/components/ui/data-list";
import FilterBar from "@/components/ui/filter-bar";
import { SearchFilter, SelectFilter, optionsFrom } from "@/components/ui/filter-controls";
import StatGrid from "@/components/ui/stat-grid";
import StatusText from "@/components/ui/status-text";
import { useProcurementDemo } from "@/components/demo/demo-project-data-provider";

import { daysBetween } from "@/lib/dates";
import { formatPKR } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { getDemoMaterial } from "@/demo/materials";
import {
  getSupplier,
  purchaseOrderStatusColors,
  purchaseOrderStatusLabels,
  purchaseOrderTotal,
} from "@/demo/procurement";

import type { PurchaseOrderItem, PurchaseOrderStatus } from "@/types/procurement.types";

/* R4 Purchase Orders list (shared project demo state). */

export default function PurchaseOrdersList({ projectId, today }: { projectId: string; today: string }) {
  const { state } = useProcurementDemo(projectId);
  const [status, setStatus] = useState("ALL");
  const [supplier, setSupplier] = useState("ALL");
  const [search, setSearch] = useState("");

  const orders = state.purchaseOrders;
  const isLate = (order: PurchaseOrderItem) =>
    (order.status === "ISSUED" || order.status === "PARTIALLY_RECEIVED") && daysBetween(order.expectedOn, today) > 0;

  const filtered = orders.filter((order) => {
    const term = search.trim().toLowerCase();
    const text = `${order.code} ${order.mrCode ?? ""} ${order.lines.map((line) => getDemoMaterial(line.materialId)?.name).join(" ")}`;

    return (
      (status === "ALL" || order.status === status) &&
      (supplier === "ALL" || order.supplierId === supplier) &&
      (!term || text.toLowerCase().includes(term))
    );
  });

  const count = (value: PurchaseOrderStatus) => orders.filter((order) => order.status === value).length;
  const href = (order: PurchaseOrderItem) => `/dashboard/procurement/purchase-orders/${order.code}?project=${projectId}`;

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <StatGrid
        label="Purchase order statistics"
        statistics={[
          { label: "Draft", value: count("DRAFT"), description: "Not yet sent to the supplier" },
          { label: "Issued", value: count("ISSUED"), description: "Waiting for delivery", tone: "default" },
          { label: "Partially Received", value: count("PARTIALLY_RECEIVED"), description: "Some goods still due", tone: "warning" },
          { label: "Late", value: orders.filter(isLate).length, description: "Past the expected date", tone: "danger" },
        ]}
      />

      <FilterBar
        resultText={`Showing ${filtered.length} of ${orders.length} purchase orders`}
        canReset={status !== "ALL" || supplier !== "ALL" || search !== ""}
        onReset={() => {
          setStatus("ALL");
          setSupplier("ALL");
          setSearch("");
        }}
      >
        <SelectFilter id="po-status" label="Status" value={status} allLabel="All statuses" options={optionsFrom(purchaseOrderStatusLabels)} onChange={setStatus} />
        <SelectFilter
          id="po-supplier"
          label="Supplier"
          value={supplier}
          allLabel="All suppliers"
          options={state.suppliers.map((item) => ({ value: item.id, label: item.name }))}
          onChange={setSupplier}
        />
        <SearchFilter id="po-search" placeholder="PO, MR or material" value={search} onChange={setSearch} />
      </FilterBar>

      <DataList
        label="Purchase orders"
        rows={filtered}
        rowKey={(order) => order.id}
        title={(order) => order.code}
        status={(order) => (
          <StatusText label={purchaseOrderStatusLabels[order.status]} colorClass={purchaseOrderStatusColors[order.status]} />
        )}
        emptyTitle="No matching purchase orders"
        columns={[
          { key: "code", header: "PO", cell: (order) => <span className="font-semibold">{order.code}</span> },
          { key: "supplier", header: "Supplier", mobile: true, cell: (order) => getSupplier(state, order.supplierId)?.name },
          {
            key: "materials",
            header: "Materials",
            cell: (order) => order.lines.map((line) => getDemoMaterial(line.materialId)?.name).join(", "),
          },
          { key: "mr", header: "From MR", cell: (order) => order.mrCode ?? "Direct order" },
          {
            key: "expected",
            header: "Expected",
            mobile: true,
            cell: (order) => (
              <span className={isLate(order) ? "font-semibold text-danger" : ""}>
                {formatDate(order.expectedOn)}
                {isLate(order) && ` · ${daysBetween(order.expectedOn, today)}d late`}
              </span>
            ),
          },
          { key: "total", header: "Total", align: "right", mobile: true, cell: (order) => formatPKR(purchaseOrderTotal(order)) },
          {
            key: "status",
            header: "Status",
            cell: (order) => (
              <StatusText label={purchaseOrderStatusLabels[order.status]} colorClass={purchaseOrderStatusColors[order.status]} />
            ),
          },
        ]}
        actions={(order) => (
          <LinkButton href={href(order)} variant="secondary" size="small">
            View
          </LinkButton>
        )}
      />
    </div>
  );
}
