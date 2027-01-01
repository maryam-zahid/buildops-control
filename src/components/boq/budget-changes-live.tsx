"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";

import { decideBudgetChangeAction, requestBudgetChangeAction } from "@/actions/budget-change.actions";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";
import StatGrid from "@/components/ui/stat-grid";
import StatusText from "@/components/ui/status-text";

import { formatPKR } from "@/constants/format";
import { formatDate } from "@/constants/project";

import type { ActionState } from "@/types/action.types";
import type { BudgetChangeItem, BudgetChangeStatus, ProjectBudgetChanges } from "@/types/budget-change.types";

const initialState: ActionState = { success: false, message: "" };

const statusLabels: Record<BudgetChangeStatus, string> = {
  PENDING_PM: "Waiting for PM",
  PENDING_CLIENT: "Waiting for Client",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

const statusColors: Record<BudgetChangeStatus, string> = {
  PENDING_PM: "text-warning",
  PENDING_CLIENT: "text-info",
  APPROVED: "text-success",
  REJECTED: "text-danger",
};

const signed = (amount: number) => `${amount > 0 ? "+" : amount < 0 ? "−" : ""}${formatPKR(Math.abs(amount))}`;

/* ========================================
   K2 BUDGET CHANGES (LIVE) + Budget Change Summary for the Client
======================================== */

function RequestForm({ projectId, items }: { projectId: string; items: ProjectBudgetChanges["items"] }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(async (previous: ActionState, formData: FormData) => {
    const result = await requestBudgetChangeAction(projectId, previous, formData);
    if (result.success) router.refresh();
    return result;
  }, initialState);

  return (
    <Card>
      <CardHeader title="Raise a Budget Change Request" description="For extra or reduced cost on a locked BOQ item. The Project Manager decides." />
      <form action={action} className="space-y-4">
        <FormMessage state={state} />
        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
          <FormField name="itemCode" label="BOQ Item" required errors={state.errors?.itemCode}>
            <select id="itemCode" name="itemCode" className="app-input" defaultValue="">
              <option value="">Select item</option>
              {items.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.code} {item.description} ({formatPKR(item.total)})
                </option>
              ))}
            </select>
          </FormField>
          <FormField name="amount" label="Amount Change (PKR)" required description="Use a minus sign to reduce, e.g. -25000." errors={state.errors?.amount}>
            <input id="amount" name="amount" type="number" step="1" className="app-input" />
          </FormField>
        </div>
        <FormField name="reason" label="Reason" required errors={state.errors?.reason}>
          <textarea id="reason" name="reason" rows={3} className="app-input" placeholder="e.g. Rock found at 6 ft; extra excavation with breaker" />
        </FormField>
        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending ? "Sending..." : "Submit Request"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function DecisionForm({ projectId, request, stage }: { projectId: string; request: BudgetChangeItem; stage: "PM" | "CLIENT" }) {
  const router = useRouter();
  const [decision, setDecision] = useState("APPROVE");
  const [state, action, pending] = useActionState(async (previous: ActionState, formData: FormData) => {
    const result = await decideBudgetChangeAction(projectId, request.id, stage, previous, formData);
    if (result.success) router.refresh();
    return result;
  }, initialState);

  return (
    <form action={action} className="space-y-3 rounded-lg border border-border p-3">
      <FormMessage state={state} />
      {stage === "PM" && request.overLimit && (
        <p className="text-sm font-medium text-info">If you approve, this goes to the Client: the total would pass the approved limit.</p>
      )}
      <fieldset className="flex flex-col gap-2 text-sm tablet:flex-row tablet:gap-6">
        <label className="flex min-h-11 items-center gap-2">
          <input type="radio" name="decision" value="APPROVE" checked={decision === "APPROVE"} onChange={() => setDecision("APPROVE")} className="size-4" />
          Approve
        </label>
        <label className="flex min-h-11 items-center gap-2">
          <input type="radio" name="decision" value="REJECT" checked={decision === "REJECT"} onChange={() => setDecision("REJECT")} className="size-4" />
          Reject
        </label>
      </fieldset>
      <FormField name={`note-${request.id}`} label={decision === "REJECT" ? "Reason for rejecting" : "Note (optional)"} required={decision === "REJECT"} errors={state.errors?.note}>
        <input id={`note-${request.id}`} name="note" className="app-input" />
      </FormField>
      <div className="flex justify-end">
        <Button type="submit" size="small" disabled={pending}>
          {pending ? "Saving..." : decision === "APPROVE" ? "Approve" : "Reject"}
        </Button>
      </div>
    </form>
  );
}

function RequestCard({ data, request, projectId }: { data: ProjectBudgetChanges; request: BudgetChangeItem; projectId: string }) {
  return (
    <li className="space-y-3 py-4 first:pt-0">
      <div className="flex flex-col gap-2 tablet:flex-row tablet:justify-between">
        <div>
          <p className="font-semibold">
            {request.code} · {request.itemCode} {request.itemDescription} · <span className="tabular-nums">{signed(request.amount)}</span>
          </p>
          <p className="text-sm">{request.reason}</p>
          <p className="text-sm text-muted">
            Raised {formatDate(request.requestedAt)} by {request.requestedBy}
            {request.pmDecidedAt && ` · PM ${request.status === "REJECTED" && !request.clientDecidedAt ? "rejected" : "approved"} ${formatDate(request.pmDecidedAt)} (${request.pmDecidedBy})`}
            {request.clientDecidedAt && ` · Client ${request.status === "REJECTED" ? "rejected" : "approved"} ${formatDate(request.clientDecidedAt)} (${request.clientDecidedBy})`}
            {request.resultVersion && ` · BOQ v${request.resultVersion}`}
          </p>
          {(request.pmNote || request.clientNote) && <p className="text-sm text-muted">Note: {[request.pmNote, request.clientNote].filter(Boolean).join(" · ")}</p>}
          {(request.status === "PENDING_PM" || request.status === "PENDING_CLIENT") && (
            <p className="text-sm text-muted">If approved, total becomes {formatPKR(request.projectedTotal)}.</p>
          )}
        </div>
        <StatusText label={statusLabels[request.status]} colorClass={statusColors[request.status]} />
      </div>
      {request.status === "PENDING_PM" && data.canDecidePm && <DecisionForm projectId={projectId} request={request} stage="PM" />}
      {request.status === "PENDING_CLIENT" && data.canDecideClient && <DecisionForm projectId={projectId} request={request} stage="CLIENT" />}
    </li>
  );
}

export default function BudgetChangesLive({ data, projectId }: { data: ProjectBudgetChanges; projectId: string }) {
  const summary = data.summary;
  const open = data.requests.filter((request) => request.status === "PENDING_PM" || request.status === "PENDING_CLIENT");
  const closed = data.requests.filter((request) => request.status === "APPROVED" || request.status === "REJECTED");

  if (!data.costLocked) {
    return (
      <Card>
        <p className="text-sm text-muted">Budget changes start after the Client approves and locks the BOQ.</p>
      </Card>
    );
  }

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      {summary && (
        <StatGrid
          label="Budget change summary"
          statistics={[
            { label: "Client-approved (v1)", value: formatPKR(summary.baselineTotal), description: "Cost baseline" },
            { label: "Current Budget", value: formatPKR(summary.currentTotal), description: `${summary.approved.length} approved changes` },
            {
              label: "Difference",
              value: signed(summary.difference),
              description: `${summary.percentOver > 0 ? "+" : ""}${summary.percentOver}% of the approved BOQ`,
              tone: summary.currentTotal > summary.limitAmount ? "danger" : summary.difference > 0 ? "warning" : "success",
            },
            { label: "Client approval above", value: formatPKR(summary.limitAmount), description: `${summary.limitPercent}% over the approved BOQ` },
          ]}
        />
      )}

      {data.canRequest && <RequestForm projectId={projectId} items={data.items} />}

      <Card>
        <CardHeader title={data.isClient ? "Waiting for Your Decision" : "Open Requests"} />
        {open.length === 0 ? (
          <p className="text-sm text-muted">No open requests.</p>
        ) : (
          <ul className="divide-y divide-border">
            {open.map((request) => (
              <RequestCard key={request.id} data={data} request={request} projectId={projectId} />
            ))}
          </ul>
        )}
      </Card>

      {summary && (
        <Card>
          <CardHeader
            title="Budget Change Summary"
            description="What the Client approved, each approved change with its reason, and the current total. Rejected requests are not listed here."
          />
          <ul className="divide-y divide-border text-sm">
            <li className="flex justify-between gap-3 py-3 first:pt-0">
              <span className="font-semibold">Approved BOQ (v1)</span>
              <span className="font-semibold tabular-nums">{formatPKR(summary.baselineTotal)}</span>
            </li>
            {summary.approved.map((request) => (
              <li key={request.id} className="flex flex-col gap-1 py-3 tablet:flex-row tablet:justify-between">
                <span>
                  {request.code} · {request.itemCode} {request.itemDescription}: {request.reason}
                  <span className="block text-muted">
                    Approved {formatDate(request.clientDecidedAt ?? request.pmDecidedAt)} by {request.clientDecidedBy ? `the Client (${request.clientDecidedBy})` : `the PM (${request.pmDecidedBy})`}
                  </span>
                </span>
                <span className="tabular-nums">{signed(request.amount)}</span>
              </li>
            ))}
            <li className="flex justify-between gap-3 py-3">
              <span className="font-semibold">Current budget</span>
              <span className="font-semibold tabular-nums">
                {formatPKR(summary.currentTotal)} ({signed(summary.difference)})
              </span>
            </li>
          </ul>
        </Card>
      )}

      {!data.isClient && closed.length > 0 && (
        <Card>
          <CardHeader title="Decided Requests" />
          <ul className="divide-y divide-border">
            {closed.map((request) => (
              <RequestCard key={request.id} data={data} request={request} projectId={projectId} />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
