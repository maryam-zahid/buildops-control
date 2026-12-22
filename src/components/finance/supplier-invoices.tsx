"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import Button, { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import DataList from "@/components/ui/data-list";
import DetailList from "@/components/ui/detail-list";
import EmptyState from "@/components/ui/empty-state";
import FilterBar from "@/components/ui/filter-bar";
import { SearchFilter, SelectFilter, optionsFrom } from "@/components/ui/filter-controls";
import FormDialog from "@/components/ui/form-dialog";
import HistoryList, { type HistoryEntry } from "@/components/ui/history-list";
import { FormErrorSummary, SelectInput, TextArea, TextInput } from "@/components/ui/inputs";
import StatGrid from "@/components/ui/stat-grid";
import StatusFlow from "@/components/ui/status-flow";
import StatusText from "@/components/ui/status-text";
import DemoResultMessage from "@/components/demo/demo-result-message";
import { useProcurementDemo } from "@/components/demo/demo-project-data-provider";

import { addDays, todayInPakistan } from "@/lib/dates";
import { matchInvoice, linesTotal, validateSupplierInvoice, type MatchResult } from "@/lib/purchasing";
import { formatNumber, formatPKR, formatPKRRate } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { getDemoMaterial } from "@/demo/materials";
import {
  committedOrders,
  getPurchaseOrder,
  getSupplier,
  invoiceSummaries,
  invoiceSummary,
  matchResultColors,
  matchResultLabels,
  paymentMethodLabels,
  receiptsFor,
  recordSupplierInvoice,
  supplierInvoiceStatusLabels,
  updateInvoice,
} from "@/demo/procurement";

import type { SupplierInvoiceStatus } from "@/types/procurement.types";

/* ========================================
   K3 SUPPLIER INVOICES AND THREE-WAY MATCH
   Every line is compared with the PO (rate) and the goods receipts
   (accepted quantity). Only MATCHED invoices can be approved by the
   PM (in Approvals); recorded invoices can be voided with a reason.
======================================== */

const statusColors: Record<SupplierInvoiceStatus, string> = { RECORDED: "text-warning", APPROVED: "text-success", REJECTED: "text-danger", VOID: "text-muted" };
const paymentLabels = { UNPAID: "Unpaid", PARTIALLY_PAID: "Partly paid", PAID: "Paid" } as const;

export function SupplierInvoicesList({ projectId, created }: { projectId: string; created: string | null }) {
  const { state } = useProcurementDemo(projectId);
  const [status, setStatus] = useState("ALL");
  const [match, setMatch] = useState("ALL");
  const [search, setSearch] = useState("");

  const summaries = invoiceSummaries(state);
  const filtered = summaries.filter((summary) => {
    const term = search.trim().toLowerCase();
    return (
      (status === "ALL" || summary.invoice.status === status) &&
      (match === "ALL" || summary.match.overall === match) &&
      (!term || `${summary.invoice.code} ${summary.invoice.supplierInvoiceNo} ${summary.invoice.poCode} ${summary.supplier?.name ?? ""}`.toLowerCase().includes(term))
    );
  });
  const live = summaries.filter((summary) => summary.invoice.status !== "VOID" && summary.invoice.status !== "REJECTED");

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <DemoResultMessage message={created} />
      <StatGrid
        label="Supplier invoice statistics"
        statistics={[
          { label: "Waiting for Approval", value: live.filter((summary) => summary.invoice.status === "RECORDED" && summary.match.overall === "MATCHED").length, description: "Matched; PM approves", tone: "warning" },
          { label: "Mismatches", value: live.filter((summary) => summary.invoice.status === "RECORDED" && summary.match.overall !== "MATCHED").length, description: "Held until corrected", tone: "danger" },
          { label: "Approved Balance", value: formatPKR(live.filter((summary) => summary.invoice.status === "APPROVED").reduce((sum, summary) => sum + summary.balance, 0)), description: "Ready for payment records" },
          { label: "Invoiced", value: formatPKR(live.reduce((sum, summary) => sum + summary.total, 0)), description: "Excluding void and rejected" },
        ]}
      />

      <FilterBar
        resultText={`Showing ${filtered.length} of ${summaries.length} invoices`}
        canReset={status !== "ALL" || match !== "ALL" || search !== ""}
        onReset={() => {
          setStatus("ALL");
          setMatch("ALL");
          setSearch("");
        }}
      >
        <SelectFilter id="si-status" label="Status" value={status} allLabel="All statuses" options={optionsFrom(supplierInvoiceStatusLabels)} onChange={setStatus} />
        <SelectFilter id="si-match" label="Match" value={match} allLabel="All results" options={optionsFrom(matchResultLabels)} onChange={setMatch} />
        <SearchFilter id="si-search" placeholder="Invoice, PO or supplier" value={search} onChange={setSearch} />
      </FilterBar>

      <DataList
        label="Supplier invoices"
        rows={filtered}
        rowKey={(summary) => summary.invoice.id}
        title={(summary) => `${summary.invoice.code} · ${summary.invoice.supplierInvoiceNo}`}
        status={(summary) => <StatusText label={supplierInvoiceStatusLabels[summary.invoice.status]} colorClass={statusColors[summary.invoice.status]} />}
        emptyTitle="No matching invoices"
        columns={[
          { key: "code", header: "Invoice", cell: (summary) => <span className="font-semibold">{summary.invoice.code}</span> },
          { key: "no", header: "Supplier no.", cell: (summary) => summary.invoice.supplierInvoiceNo },
          { key: "supplier", header: "Supplier", mobile: true, cell: (summary) => summary.supplier?.name ?? "—" },
          { key: "po", header: "PO", mobile: true, cell: (summary) => summary.invoice.poCode },
          { key: "total", header: "Amount", align: "right", mobile: true, cell: (summary) => formatPKR(summary.total) },
          {
            key: "match",
            header: "Match",
            mobile: true,
            cell: (summary) => <StatusText label={matchResultLabels[summary.match.overall]} colorClass={matchResultColors[summary.match.overall]} />,
          },
          {
            key: "paid",
            header: "Payment",
            cell: (summary) => (summary.invoice.status === "APPROVED" ? `${paymentLabels[summary.payment]}${summary.balance ? ` · ${formatPKR(summary.balance)} due` : ""}` : "—"),
          },
          { key: "status", header: "Status", cell: (summary) => <StatusText label={supplierInvoiceStatusLabels[summary.invoice.status]} colorClass={statusColors[summary.invoice.status]} /> },
        ]}
        actions={(summary) => (
          <LinkButton href={`/dashboard/finance/supplier-invoices/${summary.invoice.code}?project=${projectId}`} variant="secondary" size="small">
            Match View
          </LinkButton>
        )}
      />
    </div>
  );
}

type LineInput = { quantity: string; rate: string };

export function SupplierInvoiceForm({ projectId, recorderName }: { projectId: string; recorderName: string }) {
  const router = useRouter();
  const { state, update } = useProcurementDemo(projectId);
  const orders = committedOrders(state).filter((order) => order.status !== "ISSUED" || receiptsFor(state, order.code).length > 0);
  const [poCode, setPoCode] = useState("");
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState("");
  const [date, setDate] = useState(todayInPakistan);
  const [dueOn, setDueOn] = useState(() => addDays(todayInPakistan(), 15));
  const [inputs, setInputs] = useState<Record<string, LineInput>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (orders.length === 0) {
    return <EmptyState title="No received purchase orders" description="Record a goods receipt before entering a supplier invoice." />;
  }

  const order = getPurchaseOrder(state, poCode);
  const lines = order?.lines.map((line) => ({ materialId: line.materialId, quantity: Number(inputs[line.materialId]?.quantity || 0), rate: Number(inputs[line.materialId]?.rate || 0) })) ?? [];
  const earlier = order ? state.invoices.filter((invoice) => invoice.poCode === order.code && invoice.status !== "VOID" && invoice.status !== "REJECTED") : [];
  const preview = order ? matchInvoice(order.lines, receiptsFor(state, order.code), lines.filter((line) => line.quantity > 0), earlier) : null;

  function choose(code: string) {
    const next = getPurchaseOrder(state, code);
    setPoCode(code);
    setErrors({});
    setInputs(Object.fromEntries((next?.lines ?? []).map((line) => [line.materialId, { quantity: "", rate: String(line.rate) }])));
  }

  function submit() {
    const supplierId = order?.supplierId;
    const duplicate = state.invoices.some(
      (invoice) => invoice.status !== "VOID" && invoice.supplierInvoiceNo.toLowerCase() === supplierInvoiceNo.trim().toLowerCase() && getPurchaseOrder(state, invoice.poCode)?.supplierId === supplierId
    );
    const nextErrors = validateSupplierInvoice({ poCode, supplierInvoiceNo, date, dueOn, today: todayInPakistan(), duplicateNumber: duplicate, lines });
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0 || !order) {
      return;
    }

    const result = recordSupplierInvoice(state, {
      supplierInvoiceNo: supplierInvoiceNo.trim(),
      poCode,
      date,
      dueOn,
      status: "RECORDED",
      lines: lines.filter((line) => line.quantity > 0),
      recordedByName: recorderName,
      decidedByName: null,
      decisionNote: null,
      voidReason: null,
    });

    update(() => result.state);
    router.push(`/dashboard/finance/supplier-invoices/${result.code}?project=${projectId}&created=1`);
  }

  return (
    <Card className="min-w-0 space-y-6">
      <CardHeader title="Invoice details" description="Enter what the supplier billed; the match result updates as you type." />
      <div className="grid grid-cols-1 gap-5 tablet:grid-cols-2 desktop:grid-cols-4">
        <SelectInput
          name="si-po"
          label="Purchase order"
          required
          value={poCode}
          onChange={choose}
          placeholder="Select PO"
          options={orders.map((item) => ({ value: item.code, label: `${item.code} · ${getSupplier(state, item.supplierId)?.name}` }))}
          error={errors.poCode}
        />
        <TextInput name="si-no" label="Supplier invoice no." required value={supplierInvoiceNo} onChange={setSupplierInvoiceNo} error={errors.supplierInvoiceNo} />
        <TextInput name="si-date" label="Invoice date" type="date" required value={date} onChange={setDate} error={errors.date} />
        <TextInput name="si-due" label="Due date" type="date" required value={dueOn} onChange={setDueOn} error={errors.dueOn} />
      </div>

      {order && preview && (
        <fieldset className="min-w-0 space-y-3">
          <legend className="app-label mb-2">Billed lines</legend>
          {order.lines.map((line, index) => {
            const material = getDemoMaterial(line.materialId);
            const result = preview.lines.find((item) => item.materialId === line.materialId);

            return (
              <div key={line.materialId} className="grid grid-cols-2 gap-3 rounded-lg border border-border p-4 tablet:grid-cols-[2fr_1fr_1fr_1fr] tablet:items-end">
                <div className="col-span-2 text-sm tablet:col-span-1">
                  <p className="font-semibold">
                    {material?.name} ({material?.unit})
                  </p>
                  <p className="text-muted">
                    PO {formatNumber(line.quantity)} @ {formatPKRRate(line.rate)} · received {formatNumber(result?.received ?? 0)}
                    {result && result.alreadyInvoiced > 0 && ` · billed before ${formatNumber(result.alreadyInvoiced)}`}
                  </p>
                </div>
                <TextInput name={`si-q-${index}`} label="Quantity" type="number" min={0} value={inputs[line.materialId]?.quantity ?? ""} onChange={(quantity) => setInputs({ ...inputs, [line.materialId]: { ...inputs[line.materialId], quantity } })} />
                <TextInput name={`si-r-${index}`} label="Rate" type="number" step="0.01" value={inputs[line.materialId]?.rate ?? ""} onChange={(rate) => setInputs({ ...inputs, [line.materialId]: { ...inputs[line.materialId], rate } })} />
                <p className="text-sm">
                  {result ? <StatusText label={matchResultLabels[result.result]} colorClass={matchResultColors[result.result]} /> : <span className="text-muted">Not billed</span>}
                </p>
                {errors[`line-${index}`] && (
                  <p role="alert" className="col-span-2 text-sm text-danger tablet:col-span-4">
                    {errors[`line-${index}`]}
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
          <p className="text-right font-semibold tabular-nums">
            Total {formatPKR(linesTotal(lines))} ·{" "}
            <StatusText label={matchResultLabels[preview.overall]} colorClass={matchResultColors[preview.overall]} />
          </p>
        </fieldset>
      )}

      <FormErrorSummary show={Object.keys(errors).length > 0} />

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 tablet:flex-row tablet:justify-end">
        <LinkButton href={`/dashboard/finance/supplier-invoices?project=${projectId}`} variant="secondary">
          Cancel
        </LinkButton>
        <Button type="button" onClick={submit}>
          Record Invoice
        </Button>
      </div>
    </Card>
  );
}

const flowIndex = { RECORDED: 0, APPROVED: 1, REJECTED: 1, VOID: 0 } as const;

export function SupplierInvoiceDetail({ projectId, code, canVoid, justCreated }: { projectId: string; code: string; canVoid: boolean; justCreated: boolean }) {
  const { state, update } = useProcurementDemo(projectId);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const invoice = state.invoices.find((item) => item.code === code);

  if (!invoice) {
    return <EmptyState title="Invoice not found" description="It may belong to another project or was recorded before a reload." />;
  }

  const summary = invoiceSummary(state, invoice);
  const payments = state.payments.filter((payment) => payment.invoiceCode === invoice.code);
  const voidable = canVoid && (invoice.status === "RECORDED" || invoice.status === "APPROVED") && summary.paid === 0;
  const createdText = justCreated
    ? `${invoice.code} is shown as Recorded with result ${matchResultLabels[summary.match.overall]}.${summary.match.overall === "MATCHED" ? " It appears in the PM's Approvals." : " It cannot be approved until corrected."}`
    : null;
  const history: HistoryEntry[] = [
    ...payments.map((payment) => ({ date: payment.date, text: `${payment.code}: ${formatPKR(payment.amount)} recorded (${paymentMethodLabels[payment.method]}, ${payment.reference})` })),
    ...(invoice.decidedByName ? [{ date: invoice.date, text: `${supplierInvoiceStatusLabels[invoice.status]} by ${invoice.decidedByName}${invoice.decisionNote ? `: "${invoice.decisionNote}"` : ""}` }] : []),
    ...(invoice.voidReason ? [{ date: invoice.date, text: `Voided: ${invoice.voidReason}` }] : []),
    { date: invoice.date, text: `Recorded by ${invoice.recordedByName}` },
  ];

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <div className="flex flex-col gap-3 tablet:flex-row tablet:items-start tablet:justify-between">
        <div className="space-y-1">
          <h2 className="flex flex-wrap items-center gap-3 text-2xl font-bold">
            {invoice.code} · {invoice.supplierInvoiceNo}
            <StatusText label={supplierInvoiceStatusLabels[invoice.status]} colorClass={statusColors[invoice.status]} className="text-base" />
          </h2>
          <p className="app-description">
            {summary.supplier?.name} · {invoice.poCode} · due {formatDate(invoice.dueOn)}
          </p>
        </div>
        <div className="flex flex-col gap-3 tablet:flex-row">
          <LinkButton href={`/dashboard/finance/supplier-invoices?project=${projectId}`} variant="secondary">
            Back to Invoices
          </LinkButton>
          {voidable && (
            <Button type="button" variant="danger" onClick={() => { setReason(""); setError(""); setOpen(true); }}>
              Void Invoice
            </Button>
          )}
        </div>
      </div>

      <DemoResultMessage message={message ?? createdText} />

      {invoice.status === "VOID" ? (
        <Card className="border-danger">
          <p className="font-semibold text-danger">Void: {invoice.voidReason}</p>
        </Card>
      ) : (
        <StatusFlow label="Invoice status" steps={["Recorded and matched", invoice.status === "REJECTED" ? "Rejected" : "Approved by PM", "Paid"]} current={summary.payment === "PAID" ? 2 : flowIndex[invoice.status]} />
      )}

      <Card>
        <CardHeader
          title="Three-Way Match"
          description="Rate must equal the PO rate; billed quantity (with earlier invoices) cannot exceed the accepted quantity received."
          actions={<StatusText label={matchResultLabels[summary.match.overall]} colorClass={matchResultColors[summary.match.overall]} />}
        />
        <div className="overflow-x-auto">
          <table className="app-table w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="p-3">Material</th>
                <th scope="col" className="p-3 text-right">PO qty</th>
                <th scope="col" className="p-3 text-right">PO rate</th>
                <th scope="col" className="p-3 text-right">Received</th>
                <th scope="col" className="p-3 text-right">Billed before</th>
                <th scope="col" className="p-3 text-right">Invoice qty</th>
                <th scope="col" className="p-3 text-right">Invoice rate</th>
                <th scope="col" className="p-3">Result</th>
              </tr>
            </thead>
            <tbody>
              {summary.match.lines.map((line) => {
                const material = getDemoMaterial(line.materialId);
                const bad = (field: MatchResult) => (line.result === field ? "font-semibold text-danger" : "");

                return (
                  <tr key={line.materialId} className="border-b border-border last:border-b-0">
                    <td className="p-3">{material?.name}</td>
                    <td className="p-3 text-right tabular-nums">{formatNumber(line.ordered)}</td>
                    <td className="p-3 text-right tabular-nums">{line.poRate !== null ? formatPKRRate(line.poRate) : "—"}</td>
                    <td className="p-3 text-right tabular-nums">{formatNumber(line.received)}</td>
                    <td className="p-3 text-right tabular-nums">{formatNumber(line.alreadyInvoiced)}</td>
                    <td className={`p-3 text-right tabular-nums ${bad("QUANTITY_MISMATCH")}`}>{formatNumber(line.invoiced)}</td>
                    <td className={`p-3 text-right tabular-nums ${bad("RATE_MISMATCH")}`}>{formatPKRRate(line.invoiceRate)}</td>
                    <td className="p-3">
                      <StatusText label={matchResultLabels[line.result]} colorClass={matchResultColors[line.result]} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader title="Amounts" />
          <DetailList
            items={[
              { label: "Invoice total", value: formatPKR(summary.total) },
              { label: "Recorded payments", value: formatPKR(summary.paid) },
              { label: "Balance", value: formatPKR(summary.balance) },
              { label: "Invoice date", value: formatDate(invoice.date) },
              { label: "Due date", value: formatDate(invoice.dueOn) },
              { label: "Next step", value: invoice.status === "RECORDED" ? (summary.match.overall === "MATCHED" ? "PM approval in Approvals" : "Ask the supplier for a corrected invoice") : invoice.status === "APPROVED" && summary.balance > 0 ? "Record payment in Payments" : "—" },
            ]}
          />
        </Card>
        <Card className="space-y-4">
          <CardHeader title="History" />
          <HistoryList entries={history} />
        </Card>
      </div>

      <FormDialog
        open={open}
        title={`Void ${invoice.code}`}
        description="A void invoice is kept for the record but cannot be approved or paid."
        submitLabel="Void Invoice"
        onSubmit={() => {
          if (reason.trim().length < 5) {
            setError("Give a reason of at least 5 characters.");
            return;
          }
          update((current) => updateInvoice(current, invoice.code, { status: "VOID", voidReason: reason.trim() }));
          setMessage(`${invoice.code} is shown as Void.`);
          setOpen(false);
        }}
        onCancel={() => setOpen(false)}
      >
        <TextArea name="void-reason" label="Reason" required value={reason} onChange={setReason} error={error} />
      </FormDialog>
    </div>
  );
}
