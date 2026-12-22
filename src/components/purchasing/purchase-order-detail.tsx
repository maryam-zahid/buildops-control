"use client";

import { useState } from "react";

import Button, { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import DetailList from "@/components/ui/detail-list";
import EmptyState from "@/components/ui/empty-state";
import FormDialog from "@/components/ui/form-dialog";
import HistoryList, { type HistoryEntry } from "@/components/ui/history-list";
import { TextArea } from "@/components/ui/inputs";
import StatusFlow from "@/components/ui/status-flow";
import StatusText from "@/components/ui/status-text";
import DemoResultMessage from "@/components/demo/demo-result-message";
import { useProcurementDemo } from "@/components/demo/demo-project-data-provider";

import { daysBetween, todayInPakistan } from "@/lib/dates";
import { canPurchaseOrder, lineAmount, outstandingLines } from "@/lib/purchasing";
import { formatNumber, formatPKR, formatPKRRate } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { getDemoMaterial } from "@/demo/materials";
import {
  cancelPurchaseOrder,
  getPurchaseOrder,
  getSupplier,
  issuePurchaseOrder,
  purchaseOrderStatusColors,
  purchaseOrderStatusLabels,
  purchaseOrderTotal,
  receiptsFor,
} from "@/demo/procurement";

/* R4 Purchase Order detail: DRAFT → ISSUED → PARTIALLY_RECEIVED →
   RECEIVED, or CANCELLED; lines with received and outstanding
   quantities, receipts, history and a print preview. */

const steps = ["Draft", "Issued", "Partially received", "Received"] as const;
const stepIndex = { DRAFT: 0, ISSUED: 1, PARTIALLY_RECEIVED: 2, RECEIVED: 3, CANCELLED: 0 } as const;

export default function PurchaseOrderDetail({
  projectId,
  code,
  canManage,
  justCreated,
  today,
  projectName,
}: {
  projectId: string;
  code: string;
  canManage: boolean;
  justCreated: boolean;
  today: string;
  projectName: string;
}) {
  const { state, update } = useProcurementDemo(projectId);
  const [dialog, setDialog] = useState<"issue" | "cancel" | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [message, setMessage] = useState<string | null>(justCreated ? `${code} is shown as a Draft. Issue it to send it to the supplier.` : null);
  const [printView, setPrintView] = useState(false);

  const order = getPurchaseOrder(state, code);
  const query = `?project=${projectId}`;

  if (!order) {
    return (
      <EmptyState
        title="Purchase order not found"
        description="It may belong to another project, or it was created before the page was reloaded."
      />
    );
  }

  const supplier = getSupplier(state, order.supplierId);
  const receipts = receiptsFor(state, order.code);
  const rows = outstandingLines(order.lines, receipts);
  const lateBy = daysBetween(order.expectedOn, today);
  const isLate = (order.status === "ISSUED" || order.status === "PARTIALLY_RECEIVED") && lateBy > 0;
  const request = order.mrCode ? state.requests.find((item) => item.code === order.mrCode) : undefined;

  const history: HistoryEntry[] = [
    ...receipts.map((receipt) => ({
      date: receipt.date,
      text: `${receipt.code} received: ${receipt.lines
        .map((line) => `${formatNumber(line.accepted)} ${getDemoMaterial(line.materialId)?.unit} ${getDemoMaterial(line.materialId)?.name} accepted${line.rejected ? `, ${formatNumber(line.rejected)} rejected` : ""}`)
        .join("; ")}`,
    })),
    ...(order.cancelledOn ? [{ date: order.cancelledOn, text: `Cancelled: ${order.cancelReason}` }] : []),
    ...(order.issuedOn ? [{ date: order.issuedOn, text: `Issued to ${supplier?.name}` }] : []),
    { date: order.orderDate, text: `Created by ${order.createdByName}${order.mrCode ? ` from ${order.mrCode}` : ""}` },
  ].sort((a, b) => b.date.localeCompare(a.date));

  function confirmCancel() {
    if (reason.trim().length < 5) {
      setReasonError("Give a reason of at least 5 characters.");
      return;
    }

    update((current) => cancelPurchaseOrder(current, code, reason.trim(), todayInPakistan()));
    setDialog(null);
    setMessage(
      `${code} is shown as Cancelled.${order?.mrCode ? ` ${order.mrCode} is back to Approved so it can be ordered again.` : ""}`
    );
  }

  if (printView) {
    return (
      <div className="min-w-0 space-y-4">
        <div className="flex flex-col gap-3 print:hidden tablet:flex-row">
          <Button type="button" variant="secondary" onClick={() => setPrintView(false)}>
            Back to Purchase Order
          </Button>
          <Button type="button" onClick={() => window.print()}>
            Print
          </Button>
        </div>
        <Card className="mx-auto max-w-3xl space-y-6 p-8 print:border-0 print:shadow-none">
          <div className="flex items-start justify-between gap-4 border-b-4 border-primary pb-4">
            <div>
              <p className="text-xl font-bold">BuildOps Control</p>
              <p className="text-sm text-muted">{projectName}</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold">PURCHASE ORDER</p>
              <p className="font-semibold">{order.code}</p>
              <p className="text-xs font-bold text-danger">DEMO – NOT A VALID ORDER</p>
            </div>
          </div>
          <DetailList
            columns={2}
            items={[
              { label: "Supplier", value: `${supplier?.name}, ${supplier?.city}` },
              { label: "Contact", value: `${supplier?.contactName} · ${supplier?.phone}` },
              { label: "Order date", value: formatDate(order.orderDate) },
              { label: "Deliver by", value: formatDate(order.expectedOn) },
            ]}
          />
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2">Material</th>
                <th className="py-2 text-right">Quantity</th>
                <th className="py-2 text-right">Rate</th>
                <th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {order.lines.map((line) => (
                <tr key={line.materialId} className="border-b border-border">
                  <td className="py-2">{getDemoMaterial(line.materialId)?.name}</td>
                  <td className="py-2 text-right tabular-nums">
                    {formatNumber(line.quantity)} {getDemoMaterial(line.materialId)?.unit}
                  </td>
                  <td className="py-2 text-right tabular-nums">{formatPKRRate(line.rate)}</td>
                  <td className="py-2 text-right tabular-nums">{formatPKR(lineAmount(line))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-right text-lg font-bold tabular-nums">Total {formatPKR(purchaseOrderTotal(order))}</p>
          {order.note && <p className="text-sm">Note: {order.note}</p>}
        </Card>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <div className="flex flex-col gap-3 tablet:flex-row tablet:items-center tablet:justify-between">
        <div className="space-y-1">
          <h2 className="flex flex-wrap items-center gap-3 text-2xl font-bold">
            {order.code}
            <StatusText label={purchaseOrderStatusLabels[order.status]} colorClass={purchaseOrderStatusColors[order.status]} className="text-base" />
          </h2>
          <p className={`app-description ${isLate ? "font-semibold text-danger" : ""}`}>
            Expected {formatDate(order.expectedOn)}
            {isLate && ` · ${lateBy} day${lateBy === 1 ? "" : "s"} late`}
          </p>
        </div>
        <div className="flex flex-col gap-3 tablet:flex-row tablet:flex-wrap">
          <LinkButton href={`/dashboard/procurement/purchase-orders${query}`} variant="secondary">
            Back to Purchase Orders
          </LinkButton>
          <Button type="button" variant="secondary" onClick={() => setPrintView(true)}>
            Print Preview
          </Button>
          {canManage && canPurchaseOrder(order.status, "CANCEL") && (
            <Button type="button" variant="danger" onClick={() => setDialog("cancel")}>
              Cancel PO
            </Button>
          )}
          {canManage && canPurchaseOrder(order.status, "ISSUE") && (
            <Button type="button" onClick={() => setDialog("issue")}>
              Issue to Supplier
            </Button>
          )}
          {canManage && canPurchaseOrder(order.status, "RECEIVE") && (
            <LinkButton href={`/dashboard/procurement/goods-receipts/new${query}&po=${order.code}`}>Record Goods Receipt</LinkButton>
          )}
        </div>
      </div>

      <DemoResultMessage message={message} />

      {order.status === "CANCELLED" ? (
        <Card className="space-y-1 border-danger">
          <p className="font-semibold text-danger">Cancelled on {formatDate(order.cancelledOn)}</p>
          <p className="break-words">&ldquo;{order.cancelReason}&rdquo;</p>
        </Card>
      ) : (
        <StatusFlow label="Purchase order status" steps={steps} current={stepIndex[order.status]} />
      )}

      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-[2fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Order Details" />
            <DetailList
              items={[
                { label: "Supplier", value: supplier ? supplier.name : "—" },
                { label: "Contact", value: supplier ? `${supplier.contactName} · ${supplier.phone}` : "—" },
                {
                  label: "Material request",
                  value: request ? `${request.code} (${request.reason ?? "no reason"})` : "Direct order",
                },
                { label: "Order date", value: formatDate(order.orderDate) },
                { label: "Issued on", value: order.issuedOn ? formatDate(order.issuedOn) : "Not issued" },
                { label: "Total", value: formatPKR(purchaseOrderTotal(order)) },
              ]}
            />
          </Card>

          <Card>
            <CardHeader title="Lines" description="Outstanding = ordered − accepted. Rejected goods are replaced by the supplier." />
            <div className="overflow-x-auto">
              <table className="app-table w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="p-3">Material</th>
                    <th scope="col" className="p-3 text-right">Ordered</th>
                    <th scope="col" className="p-3 text-right">Accepted</th>
                    <th scope="col" className="p-3 text-right">Rejected</th>
                    <th scope="col" className="p-3 text-right">Outstanding</th>
                    <th scope="col" className="p-3 text-right">Rate</th>
                    <th scope="col" className="p-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const material = getDemoMaterial(row.materialId);

                    return (
                      <tr key={row.materialId} className="border-b border-border last:border-b-0">
                        <td className="p-3">
                          {material?.name} ({material?.unit})
                        </td>
                        <td className="p-3 text-right tabular-nums">{formatNumber(row.ordered)}</td>
                        <td className="p-3 text-right tabular-nums">{formatNumber(row.accepted)}</td>
                        <td className="p-3 text-right tabular-nums">{formatNumber(row.rejected)}</td>
                        <td className={`p-3 text-right tabular-nums ${row.outstanding > 0 && order.status !== "CANCELLED" ? "font-semibold text-warning" : ""}`}>
                          {formatNumber(row.outstanding)}
                        </td>
                        <td className="p-3 text-right tabular-nums">{formatPKRRate(row.rate)}</td>
                        <td className="p-3 text-right tabular-nums">{formatPKR(lineAmount({ quantity: row.ordered, rate: row.rate }))}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card className="space-y-3">
            <CardHeader title="Goods Receipts" />
            {receipts.length === 0 ? (
              <p className="text-sm text-muted">Nothing received yet.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {receipts.map((receipt) => (
                  <li key={receipt.id} className="py-2 first:pt-0">
                    <span className="font-semibold">{receipt.code}</span> · {formatDate(receipt.date)}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="space-y-4">
            <CardHeader title="History" />
            <HistoryList entries={history} />
          </Card>
        </div>
      </div>

      <ConfirmationDialog
        open={dialog === "issue"}
        title={`Issue ${order.code}?`}
        description={`${supplier?.name} would receive this order for ${formatPKR(purchaseOrderTotal(order))}. Lines cannot be changed after issue. Demo only: nothing is sent.`}
        confirmLabel="Issue PO"
        onConfirm={() => {
          update((current) => issuePurchaseOrder(current, code, todayInPakistan()));
          setDialog(null);
          setMessage(`${code} is shown as Issued; goods receipts can now be recorded against it.`);
        }}
        onCancel={() => setDialog(null)}
      />

      <FormDialog
        open={dialog === "cancel"}
        title={`Cancel ${order.code}`}
        description="A cancelled PO cannot be issued or received. A linked material request goes back to Approved."
        submitLabel="Cancel PO"
        onSubmit={confirmCancel}
        onCancel={() => {
          setDialog(null);
          setReasonError("");
        }}
      >
        <TextArea name="cancel-reason" label="Reason" required value={reason} onChange={setReason} error={reasonError} />
      </FormDialog>
    </div>
  );
}
