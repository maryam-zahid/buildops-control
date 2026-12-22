"use client";

import { useState } from "react";

import Button, { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import DataList from "@/components/ui/data-list";
import FormDialog from "@/components/ui/form-dialog";
import { SelectInput, TextInput } from "@/components/ui/inputs";
import StatGrid from "@/components/ui/stat-grid";
import DemoResultMessage from "@/components/demo/demo-result-message";
import { useProcurementDemo } from "@/components/demo/demo-project-data-provider";

import { todayInPakistan } from "@/lib/dates";
import { validatePayment } from "@/lib/purchasing";
import { formatPKR } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { invoiceSummaries, paymentMethodLabels, recordPayment } from "@/demo/procurement";
import { optionsFrom } from "@/components/ui/filter-controls";

import type { PaymentMethod } from "@/types/procurement.types";

/* K4 Payments: invoices approved for payment and the record-payment
   form. A payment here is only a record of money paid outside the
   system; no bank transfer is made or simulated. */

type Summary = ReturnType<typeof invoiceSummaries>[number];

export default function Payments({ projectId, canRecord, recorderName, today }: { projectId: string; canRecord: boolean; recorderName: string; today: string }) {
  const { state, update } = useProcurementDemo(projectId);
  const [target, setTarget] = useState<Summary | null>(null);
  const [form, setForm] = useState({ amount: "", date: "", method: "", reference: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  const due = invoiceSummaries(state).filter((summary) => summary.invoice.status === "APPROVED" && summary.balance > 0);
  const totalDue = due.reduce((sum, summary) => sum + summary.balance, 0);
  const overdue = due.filter((summary) => summary.invoice.dueOn < today);
  const paidRows = state.payments.map((payment) => ({ payment, summary: invoiceSummaries(state).find((item) => item.invoice.code === payment.invoiceCode) }));

  function open(summary: Summary) {
    setTarget(summary);
    setErrors({});
    setForm({ amount: String(summary.balance), date: todayInPakistan(), method: "", reference: "" });
  }

  function submit() {
    if (!target) {
      return;
    }

    const amount = Number(form.amount);
    const nextErrors = validatePayment({ amount, balance: target.balance, date: form.date, today: todayInPakistan(), method: form.method, reference: form.reference });
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const result = recordPayment(state, {
      invoiceCode: target.invoice.code,
      amount,
      date: form.date,
      method: form.method as PaymentMethod,
      reference: form.reference.trim() || "Cash",
      recordedByName: recorderName,
    });

    update(() => result.state);
    setMessage(`${result.code} for ${formatPKR(amount)} is shown against ${target.invoice.code}. This is a record only; no money was transferred.`);
    setTarget(null);
  }

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <p role="note" className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm font-medium">
        Record only: payments are made outside BuildOps Control (bank or cheque). This screen records them; it never moves money.
      </p>

      <DemoResultMessage message={message} />

      <StatGrid
        label="Payment statistics"
        statistics={[
          { label: "Approved, Unpaid", value: due.length, description: "Invoices with a balance", tone: "warning" },
          { label: "Balance Due", value: formatPKR(totalDue), description: "Across approved invoices" },
          { label: "Overdue", value: overdue.length, description: formatPKR(overdue.reduce((sum, summary) => sum + summary.balance, 0)), tone: overdue.length ? "danger" : "success" },
          { label: "Recorded Payments", value: formatPKR(state.payments.reduce((sum, payment) => sum + payment.amount, 0)), description: `${state.payments.length} records` },
        ]}
      />

      <section className="space-y-4">
        <h2 className="app-section-title">Approved for Payment</h2>
        <DataList
          label="Invoices approved for payment"
          rows={due}
          rowKey={(summary) => summary.invoice.id}
          title={(summary) => `${summary.invoice.code} · ${summary.supplier?.name ?? ""}`}
          status={(summary) => (summary.invoice.dueOn < today ? <span className="font-semibold text-danger">Overdue</span> : <span className="text-muted">Due {formatDate(summary.invoice.dueOn)}</span>)}
          emptyTitle="Nothing to pay"
          emptyDescription="Every approved invoice is fully paid."
          columns={[
            { key: "code", header: "Invoice", cell: (summary) => <span className="font-semibold">{summary.invoice.code}</span> },
            { key: "supplier", header: "Supplier", cell: (summary) => summary.supplier?.name },
            { key: "no", header: "Supplier no.", mobile: true, cell: (summary) => summary.invoice.supplierInvoiceNo },
            { key: "due", header: "Due", mobile: true, cell: (summary) => <span className={summary.invoice.dueOn < today ? "font-semibold text-danger" : ""}>{formatDate(summary.invoice.dueOn)}</span> },
            { key: "total", header: "Total", align: "right", cell: (summary) => formatPKR(summary.total) },
            { key: "paid", header: "Paid", align: "right", cell: (summary) => formatPKR(summary.paid) },
            { key: "balance", header: "Balance", align: "right", mobile: true, cell: (summary) => <span className="font-semibold">{formatPKR(summary.balance)}</span> },
          ]}
          actions={(summary) => (
            <>
              <LinkButton href={`/dashboard/finance/supplier-invoices/${summary.invoice.code}?project=${projectId}`} variant="secondary" size="small">
                Invoice
              </LinkButton>
              {canRecord && (
                <Button type="button" size="small" onClick={() => open(summary)}>
                  Record Payment
                </Button>
              )}
            </>
          )}
        />
      </section>

      <Card>
        <CardHeader title="Payment History" />
        {paidRows.length === 0 ? (
          <p className="text-sm text-muted">No payments recorded.</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {paidRows.map(({ payment, summary }) => (
              <li key={payment.id} className="flex flex-col gap-1 py-3 first:pt-0 tablet:flex-row tablet:items-center tablet:justify-between">
                <span>
                  <span className="font-semibold">{payment.code}</span> · {formatDate(payment.date)} · {payment.invoiceCode} ({summary?.supplier?.name})
                  <span className="block text-muted">
                    {paymentMethodLabels[payment.method]} · {payment.reference} · recorded by {payment.recordedByName}
                  </span>
                </span>
                <span className="font-semibold tabular-nums">{formatPKR(payment.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <FormDialog
        open={target !== null}
        title={`Record Payment · ${target?.invoice.code ?? ""}`}
        description={`Balance ${formatPKR(target?.balance ?? 0)}. Record only — no bank transfer is made.`}
        submitLabel="Record Payment"
        onSubmit={submit}
        onCancel={() => setTarget(null)}
      >
        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
          <TextInput name="pay-amount" label="Amount (PKR)" type="number" required value={form.amount} onChange={(amount) => setForm({ ...form, amount })} error={errors.amount} />
          <TextInput name="pay-date" label="Paid on" type="date" required value={form.date} onChange={(date) => setForm({ ...form, date })} error={errors.date} />
          <SelectInput name="pay-method" label="Method" required value={form.method} onChange={(method) => setForm({ ...form, method })} placeholder="Select" options={optionsFrom(paymentMethodLabels)} error={errors.method} />
          <TextInput name="pay-ref" label="Cheque no. or bank reference" required={form.method !== "CASH"} value={form.reference} onChange={(reference) => setForm({ ...form, reference })} error={errors.reference} />
        </div>
      </FormDialog>
    </div>
  );
}
