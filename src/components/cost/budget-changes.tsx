"use client";

import { useState, type FormEvent } from "react";

import Button, { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import FormField from "@/components/ui/form-field";
import StatusText from "@/components/ui/status-text";
import DemoResultMessage from "@/components/demo/demo-result-message";

import { costPerArea } from "@/lib/boq";
import { formatNumber, formatSignedNumber } from "@/constants/format";
import { formatDate } from "@/constants/project";
import {
  boqTotal,
  budgetChangeStatusColors,
  budgetChangeStatusLabels,
  itemLabel,
  itemTotal,
} from "@/demo/boq";
import {
  addBudgetChange,
  decideBudgetChange,
  nextBudgetChangeCode,
} from "@/demo/cost-state";
import { useCostDemo } from "@/components/demo/demo-project-data-provider";

/* ========================================
   BUDGET CHANGES (K2 request, B7 decision)
   Supervisors and the PM request changes to a locked BOQ item;
   the PM approves or rejects with an impact preview. Demo only.
======================================== */

type BudgetChangesProps = {
  projectId: string;
  coveredArea: number;
  canRequest: boolean;
  canDecide: boolean;
  requester: { name: string; role: string };
};

type RequestValues = { itemCode: string; amount: string; reason: string };
type Errors = Partial<Record<keyof RequestValues | "decisionNote", string[]>>;

export default function BudgetChanges({
  projectId,
  coveredArea,
  canRequest,
  canDecide,
  requester,
}: BudgetChangesProps) {
  const { state, update } = useCostDemo(projectId);
  const changes = state.budgetChanges;
  const items = state.items.map((item) => ({
    code: item.code,
    label: itemLabel(item),
    total: itemTotal(item),
  }));
  const baseline = { version: state.version, total: boqTotal(state.items) };

  const [values, setValues] = useState<RequestValues>({ itemCode: "", amount: "", reason: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [selectedId, setSelectedId] = useState<string | null>(
    changes.find((change) => change.status === "PENDING")?.id ?? null
  );
  const [decisionNote, setDecisionNote] = useState("");
  const [result, setResult] = useState<string | null>(null);

  const selected = changes.find((change) => change.id === selectedId) ?? null;
  const selectedItem = selected ? items.find((item) => item.code === selected.boqItemCode) : undefined;

  function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const amount = Number(values.amount.replaceAll(",", ""));
    const nextErrors: Errors = {};

    if (!values.itemCode) nextErrors.itemCode = ["Select the BOQ item."];
    if (!Number.isFinite(amount) || amount === 0) {
      nextErrors.amount = ["Enter a non-zero amount. Use a minus sign for a reduction."];
    }
    if (values.reason.trim().length < 10) nextErrors.reason = ["Explain the reason in at least 10 characters."];

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const item = items.find((option) => option.code === values.itemCode)!;
    const code = nextBudgetChangeCode(state);
    const id = `bcr-new-${code}`;

    update((current) =>
      addBudgetChange(current, {
        id,
        code,
        boqItemCode: item.code,
        boqItemLabel: item.label,
        amount,
        reason: values.reason.trim(),
        linkedRecord: null,
        requestedByName: requester.name,
        requestedByRole: requester.role,
        date: new Date().toISOString().slice(0, 10),
        status: "PENDING",
        decisionNote: null,
      })
    );
    setSelectedId(id);
    setValues({ itemCode: "", amount: "", reason: "" });
    setResult("The request is shown as Pending for the Project Manager.");
  }

  function decide(status: "APPROVED" | "REJECTED") {
    if (!selected) return;

    if (status === "REJECTED" && decisionNote.trim().length < 5) {
      setErrors({ decisionNote: ["Enter a reason for rejecting this request."] });
      return;
    }

    setErrors({});
    update((current) =>
      decideBudgetChange(
        current,
        selected.id,
        status,
        decisionNote.trim() || null,
        requester.name,
        new Date().toISOString().slice(0, 10)
      )
    );
    setDecisionNote("");
    setResult(
      status === "APPROVED"
        ? `${selected.code} is shown as approved, and BOQ version ${baseline.version + 1} is now the baseline on every cost screen.`
        : `${selected.code} is shown as rejected; the baseline stays at version ${baseline.version}.`
    );
  }

  const pending = selected?.status === "PENDING";

  if (state.stage === "DRAFT") {
    return (
      <Card className="space-y-4">
        <CardHeader
          title="BOQ not approved yet"
          description={`Budget changes start after the BOQ is locked. Version ${state.version} is still a draft.`}
        />
        <LinkButton href={`/dashboard/projects/${projectId}/boq`} variant="secondary">
          Open BOQ
        </LinkButton>
      </Card>
    );
  }

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <DemoResultMessage message={result} />

      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-[2fr_1fr]">
        <Card className="space-y-5">
          <CardHeader
            title="Requests"
            description={`Baseline: BOQ version ${baseline.version}, PKR ${formatNumber(baseline.total)}.`}
          />

          {changes.length === 0 ? (
            <EmptyState title="No budget changes" description="Requests for this project will appear here." />
          ) : (
            <ul className="divide-y divide-border">
              {changes.map((change) => (
                <li key={change.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(change.id);
                      setErrors({});
                    }}
                    aria-pressed={change.id === selectedId}
                    className={`w-full rounded-lg p-3 text-left hover:bg-surface-hover ${
                      change.id === selectedId ? "bg-surface-hover" : ""
                    }`}
                  >
                    <span className="flex flex-wrap items-start justify-between gap-2">
                      <span className="font-semibold">
                        {change.code} · {change.boqItemLabel}
                      </span>
                      <StatusText
                        label={budgetChangeStatusLabels[change.status]}
                        colorClass={budgetChangeStatusColors[change.status]}
                      />
                    </span>
                    <span className={`mt-1 block text-sm font-semibold tabular-nums ${change.amount > 0 ? "text-danger" : "text-success"}`}>
                      PKR {formatSignedNumber(change.amount)}
                    </span>
                    <span className="mt-1 block text-sm text-muted">
                      {change.requestedByName} · {formatDate(change.date)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="min-w-0 space-y-6">
          {selected && (
            <Card className="space-y-4">
              <CardHeader title={selected.code} description={selected.boqItemLabel} />
              <p className="break-words text-sm">{selected.reason}</p>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="app-description">Requested by</dt>
                  <dd>{selected.requestedByName}</dd>
                </div>
                <div>
                  <dt className="app-description">Role</dt>
                  <dd>{selected.requestedByRole}</dd>
                </div>
                {selected.linkedRecord && (
                  <div>
                    <dt className="app-description">Linked record</dt>
                    <dd>{selected.linkedRecord}</dd>
                  </div>
                )}
                {selected.decisionNote && (
                  <div className="col-span-2">
                    <dt className="app-description">Decision note</dt>
                    <dd>{selected.decisionNote}</dd>
                  </div>
                )}
              </dl>

              {pending && (
                <div className="overflow-x-auto">
                  <table className="app-table w-full text-left text-sm">
                    <caption className="mb-2 text-left text-sm font-semibold">Impact preview (PKR)</caption>
                    <thead>
                      <tr className="border-b border-border">
                        <th scope="col" className="p-2"><span className="sr-only">Measure</span></th>
                        <th scope="col" className="p-2 text-right">Now</th>
                        <th scope="col" className="p-2 text-right">If approved</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedItem && (
                        <tr className="border-b border-border">
                          <th scope="row" className="p-2 font-normal">{selectedItem.code} total</th>
                          <td className="p-2 text-right tabular-nums">{formatNumber(selectedItem.total)}</td>
                          <td className="p-2 text-right tabular-nums">{formatNumber(selectedItem.total + selected.amount)}</td>
                        </tr>
                      )}
                      <tr className="border-b border-border">
                        <th scope="row" className="p-2 font-normal">BOQ total</th>
                        <td className="p-2 text-right tabular-nums">{formatNumber(baseline.total)}</td>
                        <td className="p-2 text-right tabular-nums">{formatNumber(baseline.total + selected.amount)}</td>
                      </tr>
                      <tr>
                        <th scope="row" className="p-2 font-normal">Cost per sq ft</th>
                        <td className="p-2 text-right tabular-nums">{formatNumber(costPerArea(baseline.total, coveredArea))}</td>
                        <td className="p-2 text-right tabular-nums">
                          {formatNumber(costPerArea(baseline.total + selected.amount, coveredArea))}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {pending && canDecide && (
                <div className="space-y-4 border-t border-border pt-4">
                  <FormField
                    name="decisionNote"
                    label="Decision note"
                    description="Required when rejecting."
                    errors={errors.decisionNote}
                  >
                    <textarea
                      id="decisionNote"
                      rows={2}
                      value={decisionNote}
                      onChange={(event) => setDecisionNote(event.target.value)}
                      aria-invalid={Boolean(errors.decisionNote)}
                      className="app-input"
                    />
                  </FormField>
                  <div className="flex flex-col gap-3 tablet:flex-row tablet:justify-end">
                    <Button type="button" variant="secondary" onClick={() => decide("REJECTED")}>
                      Reject
                    </Button>
                    <Button type="button" onClick={() => decide("APPROVED")}>
                      Approve and Create v{baseline.version + 1}
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          )}

          {canRequest && (
            <form noValidate onSubmit={submitRequest} className="app-card space-y-4">
              <CardHeader title="New Request" description="An approved change creates a new BOQ version." />

              <FormField name="itemCode" label="BOQ item" required errors={errors.itemCode}>
                <select
                  id="itemCode"
                  value={values.itemCode}
                  onChange={(event) => setValues((current) => ({ ...current, itemCode: event.target.value }))}
                  aria-invalid={Boolean(errors.itemCode)}
                  className="app-input"
                >
                  <option value="" disabled>
                    Select item
                  </option>
                  {items.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField
                name="amount"
                label="Amount change (PKR)"
                required
                description="Use − for a reduction, for example -60000."
                errors={errors.amount}
              >
                <input
                  id="amount"
                  inputMode="numeric"
                  value={values.amount}
                  onChange={(event) => setValues((current) => ({ ...current, amount: event.target.value }))}
                  aria-invalid={Boolean(errors.amount)}
                  className="app-input"
                />
              </FormField>

              <FormField name="reason" label="Reason" required errors={errors.reason}>
                <textarea
                  id="reason"
                  rows={3}
                  value={values.reason}
                  onChange={(event) => setValues((current) => ({ ...current, reason: event.target.value }))}
                  aria-invalid={Boolean(errors.reason)}
                  className="app-input"
                />
              </FormField>

              <div className="app-form-actions">
                <Button type="submit">Submit Request</Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
