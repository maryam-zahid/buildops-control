"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";

import { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import StatGrid from "@/components/ui/stat-grid";
import StatusText from "@/components/ui/status-text";
import DemoDataNotice from "@/components/demo/demo-data-notice";
import {
  useCostDemo,
  useProcurementDemo,
  useProjectRecordsDemo,
  useReadinessDemo,
} from "@/components/demo/demo-project-data-provider";

import { daysBetween } from "@/lib/dates";
import { clientInvoiceStatus } from "@/lib/project-rules";
import { formatPKR, formatPKRMillions } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { costHeadline } from "@/demo/cost-reports";
import { invoiceSummaries, openPurchaseOrders } from "@/demo/procurement";
import { clientPaid, delayStatusColors, drawingSummary, inspectionTypeLabels, openDefects } from "@/demo/project-records";
import { dueInspections, readinessColors, readinessLabels } from "@/demo/readiness";
import { getDemoTask } from "@/demo/tasks";

import type { ProjectOption } from "@/lib/procurement-projects";

/* ========================================
   DEMO PANELS ON LIVE DASHBOARDS (Decision D3)
   Separate cards marked DEMO; live statistics above them are not
   changed. Each panel reads the shared demo state of one project.
======================================== */

function ProjectSwitch({ projects, value, onChange, id }: { projects: ProjectOption[]; value: string; onChange: (id: string) => void; id: string }) {
  if (projects.length < 2) {
    return null;
  }

  return (
    <div className="min-w-0 space-y-2 tablet:max-w-md">
      <label htmlFor={id} className="app-label">
        Project for demo panels
      </label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className="app-input">
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function Panel({ projects, id, notice, children }: { projects: ProjectOption[]; id: string; notice: string; children: (projectId: string) => ReactNode }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");

  if (!projectId) {
    return null;
  }

  return (
    <div className="min-w-0 space-y-6">
      <DemoDataNotice message={notice} />
      <ProjectSwitch projects={projects} value={projectId} onChange={setProjectId} id={id} />
      {children(projectId)}
    </div>
  );
}

function List({ items, empty }: { items: { key: string; main: ReactNode; side?: ReactNode }[]; empty: string }) {
  if (items.length === 0) {
    return <p className="text-sm text-muted">{empty}</p>;
  }

  return (
    <ul className="divide-y divide-border text-sm">
      {items.map((item) => (
        <li key={item.key} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
          <span className="min-w-0">{item.main}</span>
          {item.side && <span className="shrink-0 text-right">{item.side}</span>}
        </li>
      ))}
    </ul>
  );
}

/* ---------- P1 Project Manager ---------- */

function PmBody({ projectId, today }: { projectId: string; today: string }) {
  const readiness = useReadinessDemo(projectId, today);
  const { state: procurement } = useProcurementDemo(projectId);
  const { state: cost } = useCostDemo(projectId);
  const { state: records } = useProjectRecordsDemo(projectId);
  const headline = costHeadline(cost, procurement, records);
  const pending = {
    requests: procurement.requests.filter((request) => request.status === "PENDING_APPROVAL").length,
    invoices: invoiceSummaries(procurement).filter((summary) => summary.invoice.status === "RECORDED" && summary.match.overall === "MATCHED").length,
    changes: cost.budgetChanges.filter((change) => change.status === "PENDING").length,
    drawings: records.drawings.map(drawingSummary).filter((summary) => summary.pending?.pmDecision === "PENDING").length,
  };
  const total = pending.requests + pending.invoices + pending.changes + pending.drawings;
  const blocked = readiness.filter((row) => row.status !== "READY").slice(0, 4);
  const base = `/dashboard/projects/${projectId}`;

  return (
    <>
      <StatGrid
        label="Cost figures (demo)"
        statistics={[
          { label: "Budget", value: formatPKRMillions(headline.budget), description: `Locked BOQ v${cost.version} · demo` },
          { label: "Committed", value: formatPKRMillions(headline.committed), description: "POs + labour and other · demo" },
          { label: "Actual", value: formatPKRMillions(headline.actual), description: "Recorded payments + costs · demo", tone: "warning" },
          { label: "Uncommitted", value: formatPKRMillions(headline.remaining), description: "Budget − committed · demo", tone: "success" },
        ]}
      />
      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-2">
        <Card className="space-y-4">
          <CardHeader
            title="Pending Approvals"
            description={`${total} item${total === 1 ? "" : "s"} waiting for you`}
            actions={<LinkButton href={`/dashboard/approvals?project=${projectId}`} size="small" variant="secondary">Open Approvals</LinkButton>}
          />
          <List
            empty="Nothing waiting."
            items={[
              { key: "mr", main: "Material requests", side: <b>{pending.requests}</b> },
              { key: "si", main: "Matched supplier invoices", side: <b>{pending.invoices}</b> },
              { key: "bc", main: "Budget changes", side: <b>{pending.changes}</b> },
              { key: "dr", main: "Drawing versions", side: <b>{pending.drawings}</b> },
            ]}
          />
        </Card>
        <Card className="space-y-4">
          <CardHeader
            title="Task Readiness"
            description={`${readiness.filter((row) => row.status === "READY").length} ready · ${readiness.filter((row) => row.status === "AT_RISK").length} at risk · ${readiness.filter((row) => row.status === "BLOCKED").length} blocked`}
            actions={<LinkButton href={`${base}/readiness`} size="small" variant="secondary">Readiness Board</LinkButton>}
          />
          <List
            empty="Every upcoming task is ready."
            items={blocked.map((row) => ({
              key: row.task.id,
              main: (
                <>
                  <span className="font-semibold">{row.task.code}</span> {row.task.name}
                  <span className="block text-muted">{row.reason?.detail}</span>
                </>
              ),
              side: <StatusText label={readinessLabels[row.status]} colorClass={readinessColors[row.status]} />,
            }))}
          />
        </Card>
      </div>
      <div className="flex flex-wrap gap-2">
        <LinkButton href={`${base}/cost-reports`} size="small" variant="secondary">Cost Reports</LinkButton>
        <LinkButton href={`${base}/delays`} size="small" variant="secondary">Delay Reports</LinkButton>
        <LinkButton href={`${base}/drawings`} size="small" variant="secondary">Drawings</LinkButton>
        <LinkButton href={`${base}/rfis`} size="small" variant="secondary">RFIs</LinkButton>
      </div>
    </>
  );
}

export function PmDemoPanel({ projects, today }: { projects: ProjectOption[]; today: string }) {
  return (
    <Panel projects={projects} id="pm-demo-project" notice="The cost, approval and readiness panels below use demo data for the selected project. The live statistics above are unchanged.">
      {(projectId) => <PmBody projectId={projectId} today={today} />}
    </Panel>
  );
}

/* ---------- S1 Site Supervisor ---------- */

function SupervisorBody({ projectId, today }: { projectId: string; today: string }) {
  const readiness = useReadinessDemo(projectId, today);
  const { state: records } = useProjectRecordsDemo(projectId);
  const { state: procurement } = useProcurementDemo(projectId);
  const due = dueInspections(records, today);
  const rfis = records.rfis.filter((rfi) => rfi.status !== "CLOSED");
  const base = `/dashboard/projects/${projectId}`;
  const alerts = [
    ...readiness.filter((row) => row.status === "BLOCKED").map((row) => ({ key: row.task.id, text: `${row.task.code} ${row.task.name} is blocked: ${row.reason?.detail}` })),
    ...procurement.equipment.filter((item) => item.status === "UNDER_REPAIR").map((item) => ({ key: item.id, text: `${item.code} ${item.name} is under repair` })),
    ...openPurchaseOrders(procurement)
      .filter((order) => daysBetween(order.expectedOn, today) > 0)
      .map((order) => ({ key: order.id, text: `${order.code} is ${daysBetween(order.expectedOn, today)} days late` })),
  ];

  return (
    <>
      <StatGrid
        label="Site alerts (demo)"
        statistics={[
          { label: "Due Inspections", value: due.length, description: "Demo · next 7 days and re-inspections", tone: due.length ? "warning" : "success" },
          { label: "Open RFIs", value: rfis.filter((rfi) => rfi.status === "RAISED").length, description: `Demo · ${rfis.filter((rfi) => rfi.status === "RAISED" && rfi.blocking).length} blocking`, tone: "danger" },
          { label: "Open Defects", value: openDefects(records).length, description: "Demo · block their task" },
          { label: "Alerts", value: alerts.length, description: "Demo · blocked tasks, repairs, late POs", tone: alerts.length ? "danger" : "success" },
        ]}
      />
      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-3">
        <Card className="space-y-4">
          <CardHeader title="Due Inspections" actions={<LinkButton href={`${base}/inspections`} size="small" variant="secondary">Inspections</LinkButton>} />
          <List
            empty="No inspection is due."
            items={due.map((task) => ({
              key: task.id,
              main: (
                <>
                  <span className="font-semibold">{task.code}</span> {task.name}
                  <span className="block text-muted">{inspectionTypeLabels[task.inspectionType!]}</span>
                </>
              ),
              side: openDefects(records, task.id).length ? <span className="text-danger">Re-inspect</span> : formatDate(task.start),
            }))}
          />
        </Card>
        <Card className="space-y-4">
          <CardHeader title="Open RFIs" actions={<LinkButton href={`${base}/rfis`} size="small" variant="secondary">RFIs</LinkButton>} />
          <List
            empty="No open RFIs."
            items={rfis.map((rfi) => ({
              key: rfi.id,
              main: (
                <Link href={`${base}/rfis/${rfi.id}`} className="hover:text-primary-text">
                  <span className="font-semibold">{rfi.code}</span> {rfi.subject}
                  {rfi.blocking && <span className="block font-semibold text-danger">Blocking</span>}
                </Link>
              ),
              side: rfi.status === "ANSWERED" ? <span className="text-info">Answered</span> : `${daysBetween(rfi.raisedOn, today)}d`,
            }))}
          />
        </Card>
        <Card className="space-y-4">
          <CardHeader title="Alerts" actions={<LinkButton href={`${base}/readiness`} size="small" variant="secondary">Readiness</LinkButton>} />
          <List empty="No alerts." items={alerts.map((alert) => ({ key: alert.key, main: alert.text }))} />
        </Card>
      </div>
    </>
  );
}

export function SupervisorDemoPanel({ projects, today }: { projects: ProjectOption[]; today: string }) {
  return (
    <Panel projects={projects} id="sup-demo-project" notice="Inspections, RFIs and alerts below use demo data for the selected project. Your live task and verification figures above are unchanged.">
      {(projectId) => <SupervisorBody projectId={projectId} today={today} />}
    </Panel>
  );
}

/* ---------- AR1 Architect ---------- */

function ArchitectBody({ projectId, today }: { projectId: string; today: string }) {
  const { state: records } = useProjectRecordsDemo(projectId);
  const summaries = records.drawings.map(drawingSummary);
  const changes = summaries.filter((summary) => summary.changesRequested);
  const review = summaries.filter((summary) => summary.pending);
  const rfis = records.rfis.filter((rfi) => rfi.assignedToRole === "Architect" && rfi.status === "RAISED");
  const base = `/dashboard/projects/${projectId}`;

  return (
    <>
      <StatGrid
        label="Architect work (demo)"
        statistics={[
          { label: "Changes Requested", value: changes.length, description: "Upload a revised version", tone: changes.length ? "danger" : "success" },
          { label: "Under Review", value: review.length, description: "Waiting for PM or Client", tone: "warning" },
          { label: "Assigned RFIs", value: rfis.length, description: `${rfis.filter((rfi) => rfi.blocking).length} blocking site work`, tone: rfis.length ? "danger" : "success" },
          { label: "Drawings", value: summaries.length, description: "In this project" },
        ]}
      />
      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-3">
        <Card className="space-y-4">
          <CardHeader title="Changes Requested" />
          <List
            empty="No change requests."
            items={changes.map((summary) => ({
              key: summary.drawing.id,
              main: (
                <Link href={`${base}/drawings/${summary.drawing.id}`} className="hover:text-primary-text">
                  <span className="font-semibold">{summary.drawing.code} v{summary.changesRequested!.number}</span> {summary.drawing.title}
                  <span className="block text-muted">&ldquo;{summary.changesRequested!.clientNote ?? summary.changesRequested!.pmNote}&rdquo;</span>
                </Link>
              ),
            }))}
          />
        </Card>
        <Card className="space-y-4">
          <CardHeader title="Versions Under Review" />
          <List
            empty="Nothing under review."
            items={review.map((summary) => ({
              key: summary.drawing.id,
              main: (
                <Link href={`${base}/drawings/${summary.drawing.id}`} className="hover:text-primary-text">
                  <span className="font-semibold">{summary.drawing.code} v{summary.pending!.number}</span> {summary.drawing.title}
                </Link>
              ),
              side: (
                <span className="text-warning">
                  {[summary.pending!.pmDecision === "PENDING" && "PM", summary.pending!.clientDecision === "PENDING" && "Client"].filter(Boolean).join(" + ")}
                </span>
              ),
            }))}
          />
        </Card>
        <Card className="space-y-4">
          <CardHeader title="Assigned RFIs" />
          <List
            empty="No RFIs waiting for you."
            items={rfis.map((rfi) => ({
              key: rfi.id,
              main: (
                <Link href={`${base}/rfis/${rfi.id}`} className="hover:text-primary-text">
                  <span className="font-semibold">{rfi.code}</span> {rfi.subject}
                  {rfi.blocking && <span className="block font-semibold text-danger">Blocking {getDemoTask(rfi.taskId ?? "")?.code}</span>}
                </Link>
              ),
              side: <span className={daysBetween(rfi.raisedOn, today) > 5 ? "font-semibold text-danger" : ""}>{daysBetween(rfi.raisedOn, today)}d</span>,
            }))}
          />
        </Card>
      </div>
      <div className="flex flex-wrap gap-2">
        <LinkButton href={`${base}/drawings`} size="small">Open Drawings</LinkButton>
        <LinkButton href={`${base}/rfis`} size="small" variant="secondary">Open RFIs</LinkButton>
        <LinkButton href={`${base}/requirements`} size="small" variant="secondary">Client Requirements</LinkButton>
      </div>
    </>
  );
}

export function ArchitectDemoPanel({ projects, today }: { projects: ProjectOption[]; today: string }) {
  if (projects.length === 0) {
    return (
      <Card>
        <p className="app-description">You are not a member of any project yet.</p>
      </Card>
    );
  }

  return (
    <Panel projects={projects} id="arch-demo-project" notice="Drawings and RFIs below are demo data for the selected project. Nothing is saved.">
      {(projectId) => <ArchitectBody projectId={projectId} today={today} />}
    </Panel>
  );
}

/* ---------- CL1 / CL2 / CL3 Client ---------- */

function ClientBody({ projectId, today }: { projectId: string; today: string }) {
  const { state: records } = useProjectRecordsDemo(projectId);
  const confirmed = records.delays.filter((delay) => delay.status === "CONFIRMED");
  const awaiting = records.drawings.map(drawingSummary).filter((summary) => summary.pending?.clientDecision === "PENDING");
  const invoices = records.clientInvoices.map((invoice) => ({ invoice, paid: clientPaid(invoice), status: clientInvoiceStatus(invoice.amount, clientPaid(invoice), invoice.dueOn, today) }));
  const outstanding = invoices.reduce((sum, row) => sum + row.invoice.amount - row.paid, 0);
  const base = `/dashboard/projects/${projectId}`;

  return (
    <div className="grid grid-cols-1 gap-6 desktop:grid-cols-3">
      <Card className="space-y-4">
        <CardHeader title="Confirmed Delays" description="Only delays the Project Manager confirmed." />
        <List
          empty="No confirmed delays."
          items={confirmed.map((delay) => ({
            key: delay.id,
            main: (
              <>
                <span className="font-semibold">{delay.code}</span> {delay.taskName}
                <span className="block text-muted">{delay.links.filter((link) => link.status === "CONFIRMED").map((link) => link.description).join("; ")}</span>
              </>
            ),
            side: <StatusText label={`${delay.days} days`} colorClass={delayStatusColors.CONFIRMED} />,
          }))}
        />
      </Card>
      <Card className="space-y-4">
        <CardHeader title="Drawings Awaiting You" actions={<LinkButton href={`${base}/drawings`} size="small" variant="secondary">Drawings</LinkButton>} />
        <List
          empty="No drawing needs your approval."
          items={awaiting.map((summary) => ({
            key: summary.drawing.id,
            main: (
              <Link href={`${base}/drawings/${summary.drawing.id}`} className="hover:text-primary-text">
                <span className="font-semibold">{summary.drawing.code} v{summary.pending!.number}</span> {summary.drawing.title}
              </Link>
            ),
            side: <LinkButton href={`${base}/drawings/${summary.drawing.id}`} size="small">Review</LinkButton>,
          }))}
        />
      </Card>
      <Card className="space-y-4">
        <CardHeader title="Invoices" description={`${formatPKR(outstanding)} outstanding`} actions={<LinkButton href={`${base}/invoices`} size="small" variant="secondary">Invoices</LinkButton>} />
        <List
          empty="No invoices yet."
          items={invoices.slice(0, 3).map((row) => ({
            key: row.invoice.id,
            main: (
              <>
                <span className="font-semibold">{row.invoice.code}</span> {row.invoice.milestone}
              </>
            ),
            side: <span className={row.status === "OVERDUE" ? "font-semibold text-danger" : row.status === "PAID" ? "text-success" : "text-warning"}>{row.status === "PAID" ? "Paid" : row.status === "OVERDUE" ? "Overdue" : "Unpaid"}</span>,
          }))}
        />
      </Card>
    </div>
  );
}

export function ClientDemoPanel({ projects, today }: { projects: ProjectOption[]; today: string }) {
  return (
    <Panel projects={projects} id="client-demo-project" notice="Delays, drawing approvals and invoices below are demo data for the selected project. Verified progress above is live.">
      {(projectId) => <ClientBody projectId={projectId} today={today} />}
    </Panel>
  );
}
