"use client";

import { useState } from "react";

import Button, { LinkButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import FormDialog from "@/components/ui/form-dialog";
import { TextArea } from "@/components/ui/inputs";
import Tabs from "@/components/ui/tabs";
import DemoResultMessage from "@/components/demo/demo-result-message";
import { useCostDemo, useProcurementDemo, useProjectRecordsDemo } from "@/components/demo/demo-project-data-provider";

import { todayInPakistan } from "@/lib/dates";
import { formatNumber, formatPKR, formatSignedNumber } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { decideBudgetChange } from "@/demo/cost-state";
import { getDemoMaterial } from "@/demo/materials";
import { decideMaterialRequest, invoiceSummaries, matchResultLabels, stockRows, updateInvoice } from "@/demo/procurement";
import { decideVersion, drawingSummary } from "@/demo/project-records";

import type { ReactNode } from "react";

/* ========================================
   P9 APPROVALS (Project Manager)
   Material requests, supplier invoices (MATCHED only), budget
   changes and drawing versions in one inbox. Rejecting needs a
   reason. Decisions change the shared demo state of the project.
======================================== */

type Decision = { tab: string; id: string; title: string; approve: boolean };

function Item({ title, meta, children, onApprove, onReject, canDecide, href }: { title: string; meta: string; children: ReactNode; onApprove: () => void; onReject: () => void; canDecide: boolean; href: string }) {
  return (
    <Card className="space-y-3">
      <div className="flex flex-col gap-3 tablet:flex-row tablet:items-start tablet:justify-between">
        <div className="min-w-0 space-y-1">
          <h3 className="break-words font-semibold">{title}</h3>
          <p className="text-sm text-muted">{meta}</p>
        </div>
        <div className="flex flex-col gap-2 tablet:flex-row">
          <LinkButton href={href} variant="ghost" size="small">
            Details
          </LinkButton>
          {canDecide && (
            <>
              <Button type="button" size="small" variant="danger" onClick={onReject}>
                Reject
              </Button>
              <Button type="button" size="small" onClick={onApprove}>
                Approve
              </Button>
            </>
          )}
        </div>
      </div>
      <div className="text-sm">{children}</div>
    </Card>
  );
}

export default function Approvals({ projectId, canDecide, deciderName }: { projectId: string; canDecide: boolean; deciderName: string }) {
  const procurement = useProcurementDemo(projectId);
  const cost = useCostDemo(projectId);
  const records = useProjectRecordsDemo(projectId);
  const [tab, setTab] = useState("requests");
  const [decision, setDecision] = useState<Decision | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const requests = procurement.state.requests.filter((request) => request.status === "PENDING_APPROVAL");
  const summaries = invoiceSummaries(procurement.state).filter((summary) => summary.invoice.status === "RECORDED");
  const invoices = summaries.filter((summary) => summary.match.overall === "MATCHED");
  const held = summaries.filter((summary) => summary.match.overall !== "MATCHED");
  const changes = cost.state.budgetChanges.filter((change) => change.status === "PENDING");
  const drawings = records.state.drawings.map(drawingSummary).filter((summary) => summary.pending && summary.pending.pmDecision === "PENDING");
  const stock = stockRows(procurement.state);

  function open(next: Decision) {
    setNote("");
    setError("");
    setDecision(next);
  }

  function confirm() {
    if (!decision) {
      return;
    }

    if (!decision.approve && note.trim().length < 10) {
      setError("Give the reason for rejecting (at least 10 characters).");
      return;
    }

    const date = todayInPakistan();
    const text = note.trim();

    if (decision.tab === "requests") {
      procurement.update((state) => decideMaterialRequest(state, decision.id, decision.approve ? "APPROVED" : "REJECTED", text, deciderName, date));
    } else if (decision.tab === "invoices") {
      procurement.update((state) => updateInvoice(state, decision.id, { status: decision.approve ? "APPROVED" : "REJECTED", decidedByName: deciderName, decisionNote: text || null }));
    } else if (decision.tab === "changes") {
      cost.update((state) => decideBudgetChange(state, decision.id, decision.approve ? "APPROVED" : "REJECTED", text || null, deciderName, date));
    } else {
      const [drawingId, number] = decision.id.split(":");
      records.update((state) => decideVersion(state, drawingId, Number(number), "PM", decision.approve ? "APPROVED" : "CHANGES_REQUESTED", text, date));
    }

    setMessage(
      `${decision.title} is shown as ${decision.approve ? "approved" : decision.tab === "drawings" ? "changes requested" : "rejected"}.${
        decision.tab === "changes" && decision.approve ? " A new locked BOQ version is shown on the cost screens." : ""
      }${decision.tab === "invoices" && decision.approve ? " It now appears in Payments." : ""}${decision.tab === "requests" && decision.approve ? " Procurement can now create a purchase order." : ""}`
    );
    setDecision(null);
  }

  const reject = (tab: string, id: string, title: string) => () => open({ tab, id, title, approve: false });
  const approve = (tab: string, id: string, title: string) => () => open({ tab, id, title, approve: true });
  const query = `?project=${projectId}`;

  return (
    <div className="min-w-0 space-y-6">
      <DemoResultMessage message={message} />
      {!canDecide && <p className="text-sm text-muted">Read-only: only the Project Manager approves or rejects.</p>}

      <Tabs
        label="Approval types"
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "requests", label: "Material Requests", badge: requests.length },
          { key: "invoices", label: "Supplier Invoices", badge: invoices.length },
          { key: "changes", label: "Budget Changes", badge: changes.length },
          { key: "drawings", label: "Drawings", badge: drawings.length },
        ]}
      >
        <div className="space-y-4">
          {tab === "requests" &&
            (requests.length === 0 ? (
              <EmptyState title="No material requests waiting" description="New requests from Procurement appear here." />
            ) : (
              requests.map((request) => (
                <Item
                  key={request.id}
                  title={`${request.code} · needed by ${formatDate(request.neededBy)}`}
                  meta={`${request.requestedByName} · ${formatDate(request.date)}${request.reason ? ` · ${request.reason}` : ""}`}
                  canDecide={canDecide}
                  href={`/dashboard/procurement/material-requests/${request.id}${query}`}
                  onApprove={approve("requests", request.id, request.code)}
                  onReject={reject("requests", request.id, request.code)}
                >
                  <ul className="space-y-1">
                    {request.lines.map((line) => {
                      const material = getDemoMaterial(line.materialId);
                      const row = stock.find((item) => item.material.id === line.materialId);

                      return (
                        <li key={line.materialId}>
                          {material?.name}: {formatNumber(line.quantity)} {material?.unit}{" "}
                          <span className="text-muted">
                            (in stock {formatNumber(row?.available ?? 0)}, 7-day need {formatNumber(row?.need ?? 0)})
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </Item>
              ))
            ))}

          {tab === "invoices" && (
            <>
              {invoices.length === 0 && <EmptyState title="No matched invoices waiting" description="Only invoices that pass the three-way match can be approved." />}
              {invoices.map((summary) => (
                <Item
                  key={summary.invoice.id}
                  title={`${summary.invoice.code} · ${summary.invoice.supplierInvoiceNo} · ${formatPKR(summary.total)}`}
                  meta={`${summary.supplier?.name} · ${summary.invoice.poCode} · due ${formatDate(summary.invoice.dueOn)}`}
                  canDecide={canDecide}
                  href={`/dashboard/finance/supplier-invoices/${summary.invoice.code}${query}`}
                  onApprove={approve("invoices", summary.invoice.code, summary.invoice.code)}
                  onReject={reject("invoices", summary.invoice.code, summary.invoice.code)}
                >
                  <span className="font-medium text-success">Three-way match: Matched</span>
                </Item>
              ))}
              {held.length > 0 && (
                <p className="text-sm text-muted">
                  Held, not shown for approval: {held.map((summary) => `${summary.invoice.supplierInvoiceNo} (${matchResultLabels[summary.match.overall]})`).join(", ")}.
                </p>
              )}
            </>
          )}

          {tab === "changes" &&
            (changes.length === 0 ? (
              <EmptyState title="No budget changes waiting" description={cost.state.stage === "DRAFT" ? "The BOQ is still a draft." : "Requests from the Site Supervisor and PM appear here."} />
            ) : (
              changes.map((change) => (
                <Item
                  key={change.id}
                  title={`${change.code} · ${change.boqItemLabel} · ${formatSignedNumber(change.amount)}`}
                  meta={`${change.requestedByName} (${change.requestedByRole}) · ${formatDate(change.date)}${change.linkedRecord ? ` · ${change.linkedRecord}` : ""}`}
                  canDecide={canDecide}
                  href={`/dashboard/projects/${projectId}/budget-changes`}
                  onApprove={approve("changes", change.id, change.code)}
                  onReject={reject("changes", change.id, change.code)}
                >
                  {change.reason}
                </Item>
              ))
            ))}

          {tab === "drawings" &&
            (drawings.length === 0 ? (
              <EmptyState title="No drawings waiting for you" description="New versions from the Architect appear here." />
            ) : (
              drawings.map((summary) => (
                <Item
                  key={summary.drawing.id}
                  title={`${summary.drawing.code} v${summary.pending!.number} · ${summary.drawing.title}`}
                  meta={`${summary.pending!.uploadedByName} · ${formatDate(summary.pending!.uploadedOn)} · Client: ${summary.pending!.clientDecision === "PENDING" ? "pending" : summary.pending!.clientDecision.toLowerCase().replace("_", " ")}`}
                  canDecide={canDecide}
                  href={`/dashboard/projects/${projectId}/drawings/${summary.drawing.id}`}
                  onApprove={approve("drawings", `${summary.drawing.id}:${summary.pending!.number}`, `${summary.drawing.code} v${summary.pending!.number}`)}
                  onReject={reject("drawings", `${summary.drawing.id}:${summary.pending!.number}`, `${summary.drawing.code} v${summary.pending!.number}`)}
                >
                  {summary.pending!.note}
                </Item>
              ))
            ))}
        </div>
      </Tabs>

      <FormDialog
        open={decision !== null}
        title={decision ? `${decision.approve ? "Approve" : decision.tab === "drawings" ? "Request changes to" : "Reject"} ${decision.title}` : ""}
        description={decision?.approve ? "Demo only: the decision changes this session's demo data." : "The requester sees your reason."}
        submitLabel={decision?.approve ? "Approve" : decision?.tab === "drawings" ? "Request Changes" : "Reject"}
        onSubmit={confirm}
        onCancel={() => setDecision(null)}
      >
        <TextArea name="approval-note" label={decision?.approve ? "Comment (optional)" : "Reason"} required={!decision?.approve} value={note} onChange={setNote} error={error} />
      </FormDialog>
    </div>
  );
}
