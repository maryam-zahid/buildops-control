"use client";

import { useState } from "react";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import DataList from "@/components/ui/data-list";
import FilterBar from "@/components/ui/filter-bar";
import { SelectFilter } from "@/components/ui/filter-controls";
import FormDialog from "@/components/ui/form-dialog";
import { SelectInput, TextInput } from "@/components/ui/inputs";
import ProgressBar from "@/components/ui/progress-bar";
import StatGrid from "@/components/ui/stat-grid";
import StatusText from "@/components/ui/status-text";
import DemoResultMessage from "@/components/demo/demo-result-message";
import { useProjectRecordsDemo } from "@/components/demo/demo-project-data-provider";

import { addDays, todayInPakistan } from "@/lib/dates";
import { clientInvoiceStatus, validateClientInvoice } from "@/lib/project-rules";
import { formatPKR } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { addClientInvoice, clientPaid, recordClientPayment } from "@/demo/project-records";

import type { ClientInvoiceItem } from "@/types/project-records.types";

/* K6 Client Invoices (PM) and CL3 Client: Invoices & Payments
   (read-only). Milestone invoices against a demo contract value. */

const statusLabels = { PAID: "Paid", UNPAID: "Unpaid", OVERDUE: "Overdue" } as const;
const statusColors = { PAID: "text-success", UNPAID: "text-warning", OVERDUE: "text-danger" } as const;

export default function ClientInvoices({ projectId, mode, today }: { projectId: string; mode: "manage" | "client" | "view"; today: string }) {
  const { state, update } = useProjectRecordsDemo(projectId);
  const [status, setStatus] = useState("ALL");
  const [dialog, setDialog] = useState<{ kind: "new" } | { kind: "pay"; invoice: ClientInvoiceItem } | null>(null);
  const [form, setForm] = useState({ milestone: "", amount: "", issuedOn: "", dueOn: "", paidOn: "", method: "Bank transfer", reference: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  const rows = state.clientInvoices.map((invoice) => {
    const paid = clientPaid(invoice);
    return { invoice, paid, balance: invoice.amount - paid, status: clientInvoiceStatus(invoice.amount, paid, invoice.dueOn, today) };
  });
  const filtered = rows.filter((row) => status === "ALL" || row.status === status);
  const billed = rows.reduce((sum, row) => sum + row.invoice.amount, 0);
  const received = rows.reduce((sum, row) => sum + row.paid, 0);
  const overdue = rows.filter((row) => row.status === "OVERDUE").reduce((sum, row) => sum + row.balance, 0);

  function open(next: NonNullable<typeof dialog>) {
    const now = todayInPakistan();
    setErrors({});
    setForm({ milestone: "", amount: next.kind === "pay" ? String(next.invoice.amount - clientPaid(next.invoice)) : "", issuedOn: now, dueOn: addDays(now, 10), paidOn: now, method: "Bank transfer", reference: "" });
    setDialog(next);
  }

  function submit() {
    if (!dialog) {
      return;
    }

    const amount = Number(form.amount);

    if (dialog.kind === "new") {
      const nextErrors = validateClientInvoice({ milestone: form.milestone, amount, issuedOn: form.issuedOn, dueOn: form.dueOn, remainingContract: state.contractValue - billed });
      setErrors(nextErrors);

      if (Object.keys(nextErrors).length > 0) {
        return;
      }

      const result = addClientInvoice(state, { milestone: form.milestone.trim(), amount, issuedOn: form.issuedOn, dueOn: form.dueOn });
      update(() => result.state);
      setMessage(`${result.code} for ${formatPKR(amount)} is shown as Unpaid; the Client would see it under Invoices & Payments.`);
    } else {
      const balance = dialog.invoice.amount - clientPaid(dialog.invoice);
      const nextErrors: Record<string, string> = {};

      if (!(amount > 0) || amount > balance) {
        nextErrors.amount = `Enter an amount between 1 and ${balance}.`;
      }

      if (!form.paidOn || form.paidOn > todayInPakistan()) {
        nextErrors.paidOn = "Enter a date that is not in the future.";
      }

      if (form.method !== "Cash" && form.reference.trim().length < 3) {
        nextErrors.reference = "Enter the cheque number or bank reference.";
      }

      setErrors(nextErrors);

      if (Object.keys(nextErrors).length > 0) {
        return;
      }

      update((current) => recordClientPayment(current, dialog.invoice.code, { date: form.paidOn, amount, method: form.method, reference: form.reference.trim() || "Cash" }));
      setMessage(`${formatPKR(amount)} is shown as received on ${dialog.invoice.code}. Record only; no money was moved.`);
    }

    setDialog(null);
  }

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <DemoResultMessage message={message} />

      <StatGrid
        label="Client billing statistics"
        statistics={[
          { label: "Contract Value", value: formatPKR(state.contractValue), description: "Demo figure for billing" },
          { label: "Billed", value: formatPKR(billed), description: `${Math.round((billed / state.contractValue) * 100)}% of contract` },
          { label: "Received", value: formatPKR(received), description: `${formatPKR(billed - received)} outstanding`, tone: "success" },
          { label: "Overdue", value: formatPKR(overdue), description: "Past the due date", tone: overdue ? "danger" : "success" },
        ]}
      />

      <Card className="space-y-3">
        <CardHeader
          title="Billing Progress"
          actions={
            mode === "manage" ? (
              <Button type="button" onClick={() => open({ kind: "new" })}>
                New Invoice
              </Button>
            ) : undefined
          }
        />
        <ProgressBar value={Math.round((received / state.contractValue) * 100)} label="Received against contract value" />
      </Card>

      <FilterBar resultText={`Showing ${filtered.length} of ${rows.length} invoices`} canReset={status !== "ALL"} onReset={() => setStatus("ALL")}>
        <SelectFilter id="ci-status" label="Status" value={status} allLabel="All statuses" options={Object.entries(statusLabels).map(([value, text]) => ({ value, label: text }))} onChange={setStatus} />
      </FilterBar>

      <DataList
        label="Client invoices"
        rows={filtered}
        rowKey={(row) => row.invoice.id}
        title={(row) => `${row.invoice.code} · ${row.invoice.milestone}`}
        status={(row) => <StatusText label={statusLabels[row.status]} colorClass={statusColors[row.status]} />}
        emptyTitle="No matching invoices"
        columns={[
          { key: "code", header: "Invoice", cell: (row) => <span className="font-semibold">{row.invoice.code}</span> },
          { key: "milestone", header: "Milestone", cell: (row) => row.invoice.milestone },
          { key: "issued", header: "Issued", cell: (row) => formatDate(row.invoice.issuedOn) },
          { key: "due", header: "Due", mobile: true, cell: (row) => <span className={row.status === "OVERDUE" ? "font-semibold text-danger" : ""}>{formatDate(row.invoice.dueOn)}</span> },
          { key: "amount", header: "Amount", align: "right", mobile: true, cell: (row) => formatPKR(row.invoice.amount) },
          { key: "paid", header: "Received", align: "right", mobile: true, cell: (row) => formatPKR(row.paid) },
          {
            key: "payments",
            header: "Payments",
            cell: (row) => row.invoice.payments.map((payment) => `${formatDate(payment.date)} ${formatPKR(payment.amount)} (${payment.method})`).join("; ") || "—",
          },
          { key: "status", header: "Status", cell: (row) => <StatusText label={statusLabels[row.status]} colorClass={statusColors[row.status]} /> },
        ]}
        actions={
          mode === "manage"
            ? (row) =>
                row.balance > 0 ? (
                  <Button type="button" size="small" variant="secondary" onClick={() => open({ kind: "pay", invoice: row.invoice })}>
                    Record Client Payment
                  </Button>
                ) : null
            : undefined
        }
      />

      <FormDialog
        open={dialog !== null}
        title={dialog?.kind === "new" ? "New Client Invoice" : `Record Payment · ${dialog?.kind === "pay" ? dialog.invoice.code : ""}`}
        description={dialog?.kind === "new" ? `Unbilled contract value ${formatPKR(state.contractValue - billed)}.` : "Record only — money is received outside the system."}
        submitLabel={dialog?.kind === "new" ? "Create Invoice" : "Record Payment"}
        onSubmit={submit}
        onCancel={() => setDialog(null)}
      >
        {dialog?.kind === "new" ? (
          <>
            <TextInput name="ci-milestone" label="Milestone" required value={form.milestone} onChange={(milestone) => setForm({ ...form, milestone })} error={errors.milestone} placeholder="2nd floor structure complete (12.5%)" />
            <div className="grid grid-cols-1 gap-4 tablet:grid-cols-3">
              <TextInput name="ci-amount" label="Amount (PKR)" type="number" required value={form.amount} onChange={(amount) => setForm({ ...form, amount })} error={errors.amount} />
              <TextInput name="ci-issued" label="Invoice date" type="date" required value={form.issuedOn} onChange={(issuedOn) => setForm({ ...form, issuedOn })} error={errors.issuedOn} />
              <TextInput name="ci-due" label="Due date" type="date" required value={form.dueOn} onChange={(dueOn) => setForm({ ...form, dueOn })} error={errors.dueOn} />
            </div>
          </>
        ) : (
          <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
            <TextInput name="cp-amount" label="Amount (PKR)" type="number" required value={form.amount} onChange={(amount) => setForm({ ...form, amount })} error={errors.amount} />
            <TextInput name="cp-date" label="Received on" type="date" required value={form.paidOn} onChange={(paidOn) => setForm({ ...form, paidOn })} error={errors.paidOn} />
            <SelectInput name="cp-method" label="Method" value={form.method} onChange={(method) => setForm({ ...form, method })} options={["Bank transfer", "Cheque", "Cash"].map((value) => ({ value, label: value }))} />
            <TextInput name="cp-ref" label="Reference" required={form.method !== "Cash"} value={form.reference} onChange={(reference) => setForm({ ...form, reference })} error={errors.reference} />
          </div>
        )}
      </FormDialog>
    </div>
  );
}
