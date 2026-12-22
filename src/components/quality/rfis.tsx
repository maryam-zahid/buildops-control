"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import Button, { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import DataList from "@/components/ui/data-list";
import DetailList from "@/components/ui/detail-list";
import EmptyState from "@/components/ui/empty-state";
import FilterBar from "@/components/ui/filter-bar";
import { CheckboxFilter, SearchFilter, SelectFilter, optionsFrom } from "@/components/ui/filter-controls";
import FormDialog from "@/components/ui/form-dialog";
import HistoryList from "@/components/ui/history-list";
import { FormErrorSummary, SelectInput, TextArea, TextInput } from "@/components/ui/inputs";
import StatGrid from "@/components/ui/stat-grid";
import StatusFlow from "@/components/ui/status-flow";
import StatusText from "@/components/ui/status-text";
import DemoResultMessage from "@/components/demo/demo-result-message";
import { useProjectRecordsDemo } from "@/components/demo/demo-project-data-provider";

import { daysBetween, todayInPakistan } from "@/lib/dates";
import { canRfi, validateRfi } from "@/lib/project-rules";
import { formatDate } from "@/constants/project";
import { raiseRfi, rfiStatusColors, rfiStatusLabels, updateRfi } from "@/demo/project-records";
import { demoTasks, getDemoTask } from "@/demo/tasks";

import type { RfiItem, RfiParty } from "@/types/project-records.types";

/* ========================================
   Q3 RFIs AND Q4 RFI DETAIL
   RAISED → ANSWERED → CLOSED. The assignee answers; the requester
   closes or sends a follow-up (back to RAISED). A blocking RFI
   blocks its task on the Readiness Board.
======================================== */

const age = (rfi: RfiItem, today: string) => daysBetween(rfi.raisedOn, rfi.status === "RAISED" ? today : rfi.answeredOn ?? today);

export function RfisList({ projectId, canRaise, today, created }: { projectId: string; canRaise: boolean; today: string; created: string | null }) {
  const { state } = useProjectRecordsDemo(projectId);
  const [status, setStatus] = useState("ALL");
  const [blockingOnly, setBlockingOnly] = useState(false);
  const [search, setSearch] = useState("");

  const filtered = state.rfis.filter((rfi) => {
    const term = search.trim().toLowerCase();

    return (status === "ALL" || rfi.status === status) && (!blockingOnly || rfi.blocking) && (!term || `${rfi.code} ${rfi.subject} ${rfi.drawingCode ?? ""}`.toLowerCase().includes(term));
  });
  const open = state.rfis.filter((rfi) => rfi.status === "RAISED");

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <DemoResultMessage message={created ? `${created} is shown as Raised and would notify the assignee.` : null} />

      <StatGrid
        label="RFI statistics"
        statistics={[
          { label: "Open", value: open.length, description: "Waiting for an answer", tone: open.length ? "warning" : "success" },
          { label: "Blocking", value: open.filter((rfi) => rfi.blocking).length, description: "Stop work on a task", tone: "danger" },
          { label: "Answered", value: state.rfis.filter((rfi) => rfi.status === "ANSWERED").length, description: "Requester to close" },
          { label: "Closed", value: state.rfis.filter((rfi) => rfi.status === "CLOSED").length, description: "Resolved", tone: "success" },
        ]}
      />

      {canRaise && (
        <div className="flex justify-end">
          <LinkButton href={`/dashboard/projects/${projectId}/rfis/new`}>Raise RFI</LinkButton>
        </div>
      )}

      <FilterBar
        resultText={`Showing ${filtered.length} of ${state.rfis.length} RFIs`}
        canReset={status !== "ALL" || blockingOnly || search !== ""}
        onReset={() => {
          setStatus("ALL");
          setBlockingOnly(false);
          setSearch("");
        }}
      >
        <SelectFilter id="rfi-status" label="Status" value={status} allLabel="All statuses" options={optionsFrom(rfiStatusLabels)} onChange={setStatus} />
        <SearchFilter id="rfi-search" placeholder="RFI, subject or drawing" value={search} onChange={setSearch} />
        <CheckboxFilter id="rfi-blocking" label="Blocking only" checked={blockingOnly} onChange={setBlockingOnly} />
      </FilterBar>

      <DataList
        label="RFIs"
        rows={filtered}
        rowKey={(rfi) => rfi.id}
        title={(rfi) => `${rfi.code} ${rfi.subject}`}
        status={(rfi) => <StatusText label={rfiStatusLabels[rfi.status]} colorClass={rfiStatusColors[rfi.status]} />}
        emptyTitle="No matching RFIs"
        columns={[
          { key: "code", header: "RFI", cell: (rfi) => <span className="font-semibold">{rfi.code}</span> },
          { key: "subject", header: "Subject", cell: (rfi) => rfi.subject },
          { key: "task", header: "Task / drawing", mobile: true, cell: (rfi) => [getDemoTask(rfi.taskId ?? "")?.code, rfi.drawingCode].filter(Boolean).join(" · ") || "—" },
          { key: "blocking", header: "Blocking", mobile: true, cell: (rfi) => (rfi.blocking ? <span className="font-semibold text-danger">Yes</span> : "No") },
          { key: "to", header: "Assigned to", cell: (rfi) => rfi.assignedToRole },
          {
            key: "age",
            header: "Age",
            align: "right",
            mobile: true,
            cell: (rfi) => <span className={rfi.status === "RAISED" && age(rfi, today) > 5 ? "font-semibold text-danger" : ""}>{age(rfi, today)} days</span>,
          },
          { key: "status", header: "Status", cell: (rfi) => <StatusText label={rfiStatusLabels[rfi.status]} colorClass={rfiStatusColors[rfi.status]} /> },
        ]}
        actions={(rfi) => (
          <LinkButton href={`/dashboard/projects/${projectId}/rfis/${rfi.id}`} variant="secondary" size="small">
            Open
          </LinkButton>
        )}
      />
    </div>
  );
}

export function RfiForm({ projectId, raiserName, raiserRole }: { projectId: string; raiserName: string; raiserRole: RfiParty }) {
  const router = useRouter();
  const { state, update } = useProjectRecordsDemo(projectId);
  const [form, setForm] = useState({ subject: "", question: "", taskId: "", drawingCode: "", assignedTo: raiserRole === "Project Manager" ? "Architect" : "", blocking: false });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const assignees: RfiParty[] = raiserRole === "Project Manager" ? ["Architect"] : ["Architect", "Project Manager"];

  function submit() {
    const nextErrors = validateRfi(form);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const result = raiseRfi(state, {
      subject: form.subject.trim(),
      question: form.question.trim(),
      taskId: form.taskId || null,
      drawingCode: form.drawingCode || null,
      blocking: form.blocking,
      raisedByName: raiserName,
      raisedByRole: raiserRole,
      raisedOn: todayInPakistan(),
      assignedToRole: form.assignedTo as RfiParty,
    });

    update(() => result.state);
    router.push(`/dashboard/projects/${projectId}/rfis?created=${result.code}`);
  }

  return (
    <Card className="min-w-0 space-y-6">
      <CardHeader title="Request for Information" description="Ask the designer a question that work depends on." />
      <TextInput name="rfi-subject" label="Subject" required value={form.subject} onChange={(subject) => setForm({ ...form, subject })} error={errors.subject} />
      <TextArea name="rfi-question" label="Question" required rows={5} value={form.question} onChange={(question) => setForm({ ...form, question })} error={errors.question} />
      <div className="grid grid-cols-1 gap-5 tablet:grid-cols-3">
        <SelectInput name="rfi-task" label="Task" value={form.taskId} onChange={(taskId) => setForm({ ...form, taskId })} placeholder="No task" options={demoTasks.map((task) => ({ value: task.id, label: `${task.code} ${task.name}` }))} />
        <SelectInput name="rfi-drawing" label="Drawing" value={form.drawingCode} onChange={(drawingCode) => setForm({ ...form, drawingCode })} placeholder="No drawing" options={state.drawings.map((drawing) => ({ value: drawing.code, label: `${drawing.code} ${drawing.title}` }))} />
        <SelectInput name="rfi-to" label="Assign to" required value={form.assignedTo} onChange={(assignedTo) => setForm({ ...form, assignedTo })} placeholder="Select" options={assignees.map((value) => ({ value, label: value }))} error={errors.assignedTo} />
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
        <input type="checkbox" className="size-4" checked={form.blocking} onChange={(event) => setForm({ ...form, blocking: event.target.checked })} />
        Blocking: work on the task cannot continue until this is answered
      </label>
      <FormErrorSummary show={Object.keys(errors).length > 0} />
      <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 tablet:flex-row tablet:justify-end">
        <LinkButton href={`/dashboard/projects/${projectId}/rfis`} variant="secondary">
          Cancel
        </LinkButton>
        <Button type="button" onClick={submit}>
          Raise RFI
        </Button>
      </div>
    </Card>
  );
}

const steps = ["Raised", "Answered", "Closed"] as const;

export function RfiDetail({ projectId, rfiId, role, userName, today }: { projectId: string; rfiId: string; role: RfiParty | null; userName: string; today: string }) {
  const { state, update } = useProjectRecordsDemo(projectId);
  const [dialog, setDialog] = useState<"ANSWER" | "FOLLOW_UP" | "CLOSE" | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const rfi = state.rfis.find((item) => item.id === rfiId || item.code === rfiId);

  if (!rfi) {
    return <EmptyState title="RFI not found" description="It may have been raised before the page was reloaded." />;
  }

  const isAssignee = role === rfi.assignedToRole;
  const isRequester = role === rfi.raisedByRole;
  const task = rfi.taskId ? getDemoTask(rfi.taskId) : undefined;

  function submit() {
    if (!rfi || !dialog) {
      return;
    }

    if (dialog !== "CLOSE" && text.trim().length < 10) {
      setError("Write at least 10 characters.");
      return;
    }

    update((current) => updateRfi(current, rfi.code, dialog, text.trim(), userName, todayInPakistan()));
    setMessage(
      dialog === "ANSWER"
        ? `${rfi.code} is shown as Answered; the requester would be notified.`
        : dialog === "CLOSE"
          ? `${rfi.code} is shown as Closed.${rfi.blocking ? " The task is no longer blocked by this RFI." : ""}`
          : `${rfi.code} is back to Raised with your follow-up.`
    );
    setDialog(null);
  }

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <div className="flex flex-col gap-3 tablet:flex-row tablet:items-start tablet:justify-between">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold">
            {rfi.code} · {rfi.subject}
          </h2>
          <p className="app-description">
            {rfi.blocking && <span className="font-semibold text-danger">Blocking · </span>}
            {age(rfi, today)} days {rfi.status === "RAISED" ? "open" : "to answer"}
          </p>
        </div>
        <div className="flex flex-col gap-3 tablet:flex-row">
          <LinkButton href={`/dashboard/projects/${projectId}/rfis`} variant="secondary">
            Back to RFIs
          </LinkButton>
          {canRfi(rfi.status, "ANSWER", isAssignee, isRequester) && (
            <Button type="button" onClick={() => { setText(""); setError(""); setDialog("ANSWER"); }}>
              Answer
            </Button>
          )}
          {canRfi(rfi.status, "FOLLOW_UP", isAssignee, isRequester) && (
            <Button type="button" variant="secondary" onClick={() => { setText(""); setError(""); setDialog("FOLLOW_UP"); }}>
              Follow-up
            </Button>
          )}
          {canRfi(rfi.status, "CLOSE", isAssignee, isRequester) && (
            <Button type="button" onClick={() => { setText(""); setError(""); setDialog("CLOSE"); }}>
              Close RFI
            </Button>
          )}
        </div>
      </div>

      <DemoResultMessage message={message} />

      <StatusFlow label="RFI status" steps={steps} current={steps.indexOf(rfiStatusLabels[rfi.status] as (typeof steps)[number])} />

      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-[2fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Card className="space-y-4">
            <CardHeader title="Question" />
            <p className="whitespace-pre-line break-words text-sm">{rfi.question}</p>
            <DetailList
              items={[
                { label: "Raised by", value: `${rfi.raisedByName} (${rfi.raisedByRole}) · ${formatDate(rfi.raisedOn)}` },
                { label: "Assigned to", value: rfi.assignedToRole },
                { label: "Task", value: task ? `${task.code} ${task.name}` : "—" },
                {
                  label: "Drawing",
                  value: rfi.drawingCode ? (
                    <LinkButton href={`/dashboard/projects/${projectId}/drawings/${state.drawings.find((drawing) => drawing.code === rfi.drawingCode)?.id ?? ""}`} variant="ghost" size="small">
                      {rfi.drawingCode}
                    </LinkButton>
                  ) : (
                    "—"
                  ),
                },
              ]}
            />
          </Card>
          <Card className="space-y-3">
            <CardHeader title="Answer" />
            {rfi.answer ? (
              <>
                <p className="break-words text-sm">{rfi.answer}</p>
                <p className="text-sm text-muted">
                  {rfi.answeredByName} · {formatDate(rfi.answeredOn)}
                </p>
              </>
            ) : (
              <p className="text-sm text-muted">Not answered yet.{isAssignee ? "" : ` Waiting for the ${rfi.assignedToRole}.`}</p>
            )}
          </Card>
        </div>
        <Card className="space-y-4">
          <CardHeader title="History" />
          <HistoryList entries={rfi.history} />
        </Card>
      </div>

      <FormDialog
        open={dialog !== null}
        title={dialog === "ANSWER" ? `Answer ${rfi.code}` : dialog === "FOLLOW_UP" ? `Follow-up on ${rfi.code}` : `Close ${rfi.code}?`}
        description={dialog === "CLOSE" ? "Close only when the answer resolves the question." : dialog === "FOLLOW_UP" ? "The RFI goes back to Raised." : undefined}
        submitLabel={dialog === "ANSWER" ? "Send Answer" : dialog === "FOLLOW_UP" ? "Send Follow-up" : "Close RFI"}
        onSubmit={submit}
        onCancel={() => setDialog(null)}
      >
        {dialog !== "CLOSE" && <TextArea name="rfi-text" label={dialog === "ANSWER" ? "Answer" : "Follow-up question"} required rows={5} value={text} onChange={setText} error={error} />}
      </FormDialog>
    </div>
  );
}
