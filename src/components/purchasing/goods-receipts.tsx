"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import Button, { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import DataList from "@/components/ui/data-list";
import EmptyState from "@/components/ui/empty-state";
import FilterBar from "@/components/ui/filter-bar";
import { SearchFilter, SelectFilter } from "@/components/ui/filter-controls";
import { FormErrorSummary, SelectInput, TextInput } from "@/components/ui/inputs";
import DemoResultMessage from "@/components/demo/demo-result-message";
import { useProcurementDemo } from "@/components/demo/demo-project-data-provider";

import { todayInPakistan } from "@/lib/dates";
import { outstandingLines, validateReceipt } from "@/lib/purchasing";
import { formatNumber } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { getDemoMaterial } from "@/demo/materials";
import { getPurchaseOrder, getSupplier, openPurchaseOrders, receiptsFor, recordGoodsReceipt } from "@/demo/procurement";

/* ========================================
   R5 GOODS RECEIPTS
   List of receipts and the Record Goods Receipt form. Accepted
   quantities become RECEIVED movements in the stock ledger.
======================================== */

export function GoodsReceiptsList({ projectId, justCreated }: { projectId: string; justCreated: string | null }) {
  const { state } = useProcurementDemo(projectId);
  const [supplier, setSupplier] = useState("ALL");
  const [search, setSearch] = useState("");

  const rows = state.receipts
    .map((receipt) => ({ receipt, order: getPurchaseOrder(state, receipt.poCode) }))
    .filter(({ receipt, order }) => {
      const term = search.trim().toLowerCase();
      const text = `${receipt.code} ${receipt.poCode} ${receipt.lines.map((line) => getDemoMaterial(line.materialId)?.name).join(" ")}`;

      return (supplier === "ALL" || order?.supplierId === supplier) && (!term || text.toLowerCase().includes(term));
    });

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <DemoResultMessage
        message={justCreated ? `${justCreated} is shown as recorded. Accepted quantities were added to the demo stock ledger.` : null}
      />
      <FilterBar
        resultText={`Showing ${rows.length} of ${state.receipts.length} receipts`}
        canReset={supplier !== "ALL" || search !== ""}
        onReset={() => {
          setSupplier("ALL");
          setSearch("");
        }}
      >
        <SelectFilter
          id="grn-supplier"
          label="Supplier"
          value={supplier}
          allLabel="All suppliers"
          options={state.suppliers.map((item) => ({ value: item.id, label: item.name }))}
          onChange={setSupplier}
        />
        <SearchFilter id="grn-search" placeholder="GRN, PO or material" value={search} onChange={setSearch} />
      </FilterBar>

      <DataList
        label="Goods receipts"
        rows={rows}
        rowKey={({ receipt }) => receipt.id}
        title={({ receipt }) => receipt.code}
        status={({ receipt }) =>
          receipt.lines.some((line) => line.rejected > 0) ? <span className="font-medium text-warning">Has rejections</span> : null
        }
        emptyTitle="No matching receipts"
        columns={[
          { key: "code", header: "GRN", cell: ({ receipt }) => <span className="font-semibold">{receipt.code}</span> },
          { key: "date", header: "Date", mobile: true, cell: ({ receipt }) => formatDate(receipt.date) },
          { key: "po", header: "PO", mobile: true, cell: ({ receipt }) => receipt.poCode },
          { key: "supplier", header: "Supplier", cell: ({ order }) => (order ? getSupplier(state, order.supplierId)?.name : "—") },
          {
            key: "lines",
            header: "Accepted / rejected",
            mobile: true,
            cell: ({ receipt }) =>
              receipt.lines
                .map((line) => {
                  const material = getDemoMaterial(line.materialId);
                  return `${material?.name}: ${formatNumber(line.accepted)}${line.rejected ? ` / ${formatNumber(line.rejected)} rejected (${line.rejectReason})` : ""} ${material?.unit}`;
                })
                .join("; "),
          },
          { key: "by", header: "Received by", cell: ({ receipt }) => receipt.receivedByName },
        ]}
        actions={({ receipt }) => (
          <LinkButton href={`/dashboard/procurement/purchase-orders/${receipt.poCode}?project=${projectId}`} variant="secondary" size="small">
            View PO
          </LinkButton>
        )}
      />
    </div>
  );
}

type LineInput = { accepted: string; rejected: string; reason: string };

export function GoodsReceiptForm({
  projectId,
  initialPo,
  receiverName,
}: {
  projectId: string;
  initialPo: string | null;
  receiverName: string;
}) {
  const router = useRouter();
  const { state, update } = useProcurementDemo(projectId);
  const open = openPurchaseOrders(state);
  const [poCode, setPoCode] = useState(initialPo && open.some((order) => order.code === initialPo) ? initialPo : "");
  const [date, setDate] = useState(todayInPakistan);
  const [vehicleNo, setVehicleNo] = useState("");
  const [inputs, setInputs] = useState<Record<string, LineInput>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (open.length === 0) {
    return <EmptyState title="No open purchase orders" description="Issue a purchase order before recording a receipt." />;
  }

  const order = getPurchaseOrder(state, poCode);
  const rows = order ? outstandingLines(order.lines, receiptsFor(state, order.code)) : [];
  const input = (materialId: string): LineInput => inputs[materialId] ?? { accepted: "", rejected: "", reason: "" };
  const setInput = (materialId: string, change: Partial<LineInput>) =>
    setInputs((current) => ({ ...current, [materialId]: { ...input(materialId), ...change } }));

  function submit() {
    if (!order) {
      setErrors({ poCode: "Choose the purchase order." });
      return;
    }

    const lines = rows.map((row) => ({
      materialId: row.materialId,
      outstanding: row.outstanding,
      accepted: Number(input(row.materialId).accepted || 0),
      rejected: Number(input(row.materialId).rejected || 0),
      rejectReason: input(row.materialId).reason,
    }));
    const nextErrors = validateReceipt({ date, today: todayInPakistan(), lines });

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const result = recordGoodsReceipt(state, {
      poCode: order.code,
      date,
      receivedByName: receiverName,
      vehicleNo: vehicleNo.trim() || null,
      lines: lines
        .filter((line) => line.accepted > 0 || line.rejected > 0)
        .map((line) => ({
          materialId: line.materialId,
          accepted: line.accepted,
          rejected: line.rejected,
          rejectReason: line.rejected > 0 ? line.rejectReason.trim() : null,
        })),
    });

    update(() => result.state);
    router.push(`/dashboard/procurement/goods-receipts?project=${projectId}&created=${result.code}`);
  }

  return (
    <Card className="min-w-0 space-y-6">
      <CardHeader title="Receipt details" description="Check the delivery against the PO before accepting it." />
      <div className="grid grid-cols-1 gap-5 tablet:grid-cols-3">
        <SelectInput
          name="poCode"
          label="Purchase order"
          required
          value={poCode}
          onChange={(value) => {
            setPoCode(value);
            setInputs({});
            setErrors({});
          }}
          placeholder="Select an issued PO"
          options={open.map((item) => ({ value: item.code, label: `${item.code} · ${getSupplier(state, item.supplierId)?.name}` }))}
          error={errors.poCode}
        />
        <TextInput name="date" label="Receipt date" type="date" required value={date} onChange={setDate} error={errors.date} />
        <TextInput name="vehicleNo" label="Vehicle number" value={vehicleNo} onChange={setVehicleNo} placeholder="e.g. RIK-4471" />
      </div>

      {order && (
        <fieldset className="min-w-0 space-y-3">
          <legend className="app-label mb-2">Received quantities</legend>
          {rows.map((row, index) => {
            const material = getDemoMaterial(row.materialId);
            const value = input(row.materialId);
            const error = errors[`line-${index}`];

            return (
              <div key={row.materialId} className="space-y-3 rounded-lg border border-border p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold">
                    {material?.name} ({material?.unit})
                  </p>
                  <p className="text-sm text-muted tabular-nums">
                    Ordered {formatNumber(row.ordered)} · received so far {formatNumber(row.accepted)} ·{" "}
                    <span className="font-semibold text-foreground">outstanding {formatNumber(row.outstanding)}</span>
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3 tablet:grid-cols-[1fr_1fr_2fr]">
                  <TextInput name={`accepted-${index}`} label="Accepted" type="number" min={0} value={value.accepted} onChange={(text) => setInput(row.materialId, { accepted: text })} />
                  <TextInput name={`rejected-${index}`} label="Rejected" type="number" min={0} value={value.rejected} onChange={(text) => setInput(row.materialId, { rejected: text })} />
                  <div className="col-span-2 tablet:col-span-1">
                    <TextInput name={`reason-${index}`} label="Rejection reason" value={value.reason} onChange={(text) => setInput(row.materialId, { reason: text })} placeholder="Required if anything is rejected" />
                  </div>
                </div>
                {error && (
                  <p role="alert" className="text-sm text-danger">
                    {error}
                  </p>
                )}
              </div>
            );
          })}
          {errors.lines && (
            <p role="alert" className="text-sm text-danger">
              {errors.lines}
            </p>
          )}
        </fieldset>
      )}

      <FormErrorSummary show={Object.keys(errors).length > 0} />

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 tablet:flex-row tablet:justify-end">
        <LinkButton href={`/dashboard/procurement/goods-receipts?project=${projectId}`} variant="secondary">
          Cancel
        </LinkButton>
        <Button type="button" onClick={submit}>
          Record Receipt
        </Button>
      </div>
    </Card>
  );
}
