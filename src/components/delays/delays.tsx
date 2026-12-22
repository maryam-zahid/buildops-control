"use client";

import { useState } from "react";

import Button, { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import DataList from "@/components/ui/data-list";
import EmptyState from "@/components/ui/empty-state";
import FilterBar from "@/components/ui/filter-bar";
import { SearchFilter, SelectFilter, optionsFrom } from "@/components/ui/filter-controls";
import FormDialog from "@/components/ui/form-dialog";
import { SelectInput, TextArea, TextInput } from "@/components/ui/inputs";
import StatGrid from "@/components/ui/stat-grid";
import StatusText from "@/components/ui/status-text";
import ChainDiagram from "@/components/delays/chain-diagram";
import DemoResultMessage from "@/components/demo/demo-result-message";
import { useProjectRecordsDemo } from "@/components/demo/demo-project-data-provider";

import { todayInPakistan } from "@/lib/dates";
import { canConfirmDelay } from "@/lib/project-rules";
import { formatDate } from "@/constants/project";
import { delayLinkKindLabels, delayPartyLabels, delayStatusColors, delayStatusLabels, updateDelay } from "@/demo/project-records";
import { demoTasks } from "@/demo/tasks";

import type { DelayLinkItem } from "@/types/project-records.types";

/* ========================================
   E2 DELAY REPORTS AND E3 DELAY CHAIN
   The PM confirms or removes suggested causes, adds links, and
   confirms or dismisses the delay. Not a legal finding.
======================================== */

export function DelayReportsList({ projectId }: { projectId: string }) {
  const { state } = useProjectRecordsDemo(projectId);
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");

  const filtered = state.delays.filter((delay) => {
    const term = search.trim().toLowerCase();
    return (status === "ALL" || delay.status === status) && (!term || `${delay.code} ${delay.taskName} ${delay.title}`.toLowerCase().includes(term));
  });
  const confirmedDays = state.delays.filter((delay) => delay.status === "CONFIRMED").reduce((sum, delay) => sum + delay.days, 0);

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <StatGrid
        label="Delay statistics"
        statistics={[
          { label: "Reported", value: state.delays.filter((delay) => delay.status === "REPORTED").length, description: "Waiting for the PM", tone: "warning" },
          { label: "Confirmed", value: state.delays.filter((delay) => delay.status === "CONFIRMED").length, description: "Shown to the Client", tone: "danger" },
          { label: "Confirmed Days", value: confirmedDays, description: "Total days on confirmed delays" },
          { label: "Suggested Links", value: state.delays.flatMap((delay) => delay.links).filter((link) => link.status === "SUGGESTED").length, description: "To review" },
        ]}
      />

      <FilterBar
        resultText={`Showing ${filtered.length} of ${state.delays.length} delay reports`}
        canReset={status !== "ALL" || search !== ""}
        onReset={() => {
          setStatus("ALL");
          setSearch("");
        }}
      >
        <SelectFilter id="dl-status" label="Status" value={status} allLabel="All statuses" options={optionsFrom(delayStatusLabels)} onChange={setStatus} />
        <SearchFilter id="dl-search" placeholder="Delay or task" value={search} onChange={setSearch} />
      </FilterBar>

      <DataList
        label="Delay reports"
        rows={filtered}
        rowKey={(delay) => delay.id}
        title={(delay) => `${delay.code} ${delay.taskName}`}
        status={(delay) => <StatusText label={delayStatusLabels[delay.status]} colorClass={delayStatusColors[delay.status]} />}
        emptyTitle="No matching delay reports"
        columns={[
          { key: "code", header: "Delay", cell: (delay) => <span className="font-semibold">{delay.code}</span> },
          { key: "task", header: "Task", cell: (delay) => delay.taskName },
          { key: "title", header: "What happened", mobile: true, cell: (delay) => delay.title },
          { key: "days", header: "Days", align: "right", mobile: true, cell: (delay) => delay.days },
          { key: "date", header: "Reported", mobile: true, cell: (delay) => `${formatDate(delay.reportedOn)} · ${delay.reportedByName}` },
          { key: "status", header: "Status", cell: (delay) => <StatusText label={delayStatusLabels[delay.status]} colorClass={delayStatusColors[delay.status]} /> },
        ]}
        actions={(delay) => (
          <LinkButton href={`/dashboard/projects/${projectId}/delays/${delay.id}`} variant="secondary" size="small">
            Delay Chain
          </LinkButton>
        )}
      />
    </div>
  );
}

const linkColor: Record<DelayLinkItem["status"], string> = { SUGGESTED: "text-warning", CONFIRMED: "text-danger", REMOVED: "text-muted" };
const linkLabel: Record<DelayLinkItem["status"], string> = { SUGGESTED: "Suggested", CONFIRMED: "Confirmed", REMOVED: "Removed" };

export function DelayChain({ projectId, delayId, canDecide, userName }: { projectId: string; delayId: string; canDecide: boolean; userName: string }) {
  const { state, update } = useProjectRecordsDemo(projectId);
  const [dialog, setDialog] = useState<"add" | "CONFIRMED" | "DISMISSED" | null>(null);
  const [form, setForm] = useState({ kind: "OTHER", reference: "", description: "", party: "CONTRACTOR", note: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  const delay = state.delays.find((item) => item.id === delayId || item.code === delayId);

  if (!delay) {
    return <EmptyState title="Delay report not found" description="It may belong to another project." />;
  }

  const affected = delay.taskId
    ? demoTasks.filter((task) => task.predecessors.includes(demoTasks.find((item) => item.id === delay.taskId)?.code ?? "")).map((task) => ({ code: task.code, name: task.name }))
    : [];
  const editable = canDecide && delay.status === "REPORTED";

  const setLink = (id: string, status: DelayLinkItem["status"]) =>
    update((current) => updateDelay(current, delay.code, (item) => ({ ...item, links: item.links.map((link) => (link.id === id ? { ...link, status } : link)) })));

  function submit() {
    if (!delay || !dialog) {
      return;
    }

    if (dialog === "add") {
      const nextErrors: Record<string, string> = {};

      if (form.reference.trim().length < 2) {
        nextErrors.reference = "Enter the record or cause (for example PO-0014).";
      }

      if (form.description.trim().length < 5) {
        nextErrors.description = "Describe how it caused the delay.";
      }

      setErrors(nextErrors);

      if (Object.keys(nextErrors).length > 0) {
        return;
      }

      update((current) =>
        updateDelay(current, delay.code, (item) => ({
          ...item,
          links: [
            ...item.links,
            {
              id: `l-new-${item.links.length + 1}`,
              kind: form.kind as DelayLinkItem["kind"],
              reference: form.reference.trim(),
              description: form.description.trim(),
              party: form.party as DelayLinkItem["party"],
              status: "CONFIRMED",
              addedBy: userName,
            },
          ],
        }))
      );
      setMessage(`${form.reference.trim()} is shown as a confirmed cause.`);
    } else {
      if (form.note.trim().length < 5) {
        setErrors({ note: "Add a short note (at least 5 characters)." });
        return;
      }

      update((current) =>
        updateDelay(current, delay.code, (item) => ({ ...item, status: dialog, decidedOn: todayInPakistan(), decisionNote: form.note.trim() }))
      );
      setMessage(
        dialog === "CONFIRMED"
          ? `${delay.code} is shown as Confirmed and would appear in the Client's progress summary.`
          : `${delay.code} is shown as Dismissed.`
      );
    }

    setDialog(null);
  }

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <div className="flex flex-col gap-3 tablet:flex-row tablet:items-start tablet:justify-between">
        <div className="space-y-1">
          <h2 className="flex flex-wrap items-center gap-3 text-2xl font-bold">
            {delay.code} · {delay.days} days
            <StatusText label={delayStatusLabels[delay.status]} colorClass={delayStatusColors[delay.status]} className="text-base" />
          </h2>
          <p className="app-description">
            {delay.taskName} · {delay.title}
          </p>
        </div>
        <div className="flex flex-col gap-3 tablet:flex-row">
          <LinkButton href={`/dashboard/projects/${projectId}/delays`} variant="secondary">
            Back to Delays
          </LinkButton>
          {editable && (
            <>
              <Button type="button" variant="secondary" onClick={() => { setErrors({}); setForm({ kind: "OTHER", reference: "", description: "", party: "CONTRACTOR", note: "" }); setDialog("add"); }}>
                Add Link
              </Button>
              <Button type="button" variant="danger" onClick={() => { setErrors({}); setForm({ ...form, note: "" }); setDialog("DISMISSED"); }}>
                Dismiss
              </Button>
              <Button
                type="button"
                disabled={!canConfirmDelay(delay.links)}
                title={canConfirmDelay(delay.links) ? undefined : "Confirm at least one cause first."}
                onClick={() => { setErrors({}); setForm({ ...form, note: "" }); setDialog("CONFIRMED"); }}
              >
                Confirm Delay
              </Button>
            </>
          )}
        </div>
      </div>

      <DemoResultMessage message={message} />

      <p role="note" className="rounded-lg border border-border bg-surface-hover px-4 py-3 text-sm">
        This chain records what the project team believes caused the delay, for planning and reporting. It is not a legal finding of responsibility.
      </p>

      <Card>
        <CardHeader title="Delay Chain" />
        <ChainDiagram links={delay.links} delay={delay} affected={affected} />
      </Card>

      <Card>
        <CardHeader title="Causes" description={editable ? "Confirm or remove each suggested link. At least one confirmed cause is needed to confirm the delay." : undefined} />
        <ul className="divide-y divide-border">
          {delay.links.map((link) => (
            <li key={link.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 tablet:flex-row tablet:items-center tablet:justify-between">
              <div className={`min-w-0 space-y-1 text-sm ${link.status === "REMOVED" ? "line-through opacity-60" : ""}`}>
                <p className="font-semibold">
                  {link.reference} · {delayLinkKindLabels[link.kind]} · {delayPartyLabels[link.party]}
                </p>
                <p className="text-muted">{link.description}</p>
                <p className="text-muted">Added by {link.addedBy}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <StatusText label={linkLabel[link.status]} colorClass={linkColor[link.status]} />
                {editable && link.status === "SUGGESTED" && (
                  <>
                    <Button type="button" size="small" variant="secondary" onClick={() => setLink(link.id, "REMOVED")}>
                      Remove
                    </Button>
                    <Button type="button" size="small" onClick={() => setLink(link.id, "CONFIRMED")}>
                      Confirm
                    </Button>
                  </>
                )}
                {editable && link.status !== "SUGGESTED" && (
                  <Button type="button" size="small" variant="ghost" onClick={() => setLink(link.id, "SUGGESTED")}>
                    Undo
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
        {delay.decisionNote && (
          <p className="mt-4 border-t border-border pt-4 text-sm">
            {delayStatusLabels[delay.status]} on {formatDate(delay.decidedOn)}: &ldquo;{delay.decisionNote}&rdquo;
          </p>
        )}
      </Card>

      <FormDialog
        open={dialog !== null}
        title={dialog === "add" ? "Add Link" : dialog === "CONFIRMED" ? `Confirm ${delay.code}` : `Dismiss ${delay.code}`}
        description={dialog === "CONFIRMED" ? `${delay.links.filter((link) => link.status === "CONFIRMED").length} confirmed cause(s). Suggested links that are not confirmed are not shown to the Client.` : undefined}
        submitLabel={dialog === "add" ? "Add Link" : dialog === "CONFIRMED" ? "Confirm Delay" : "Dismiss"}
        onSubmit={submit}
        onCancel={() => setDialog(null)}
      >
        {dialog === "add" ? (
          <>
            <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
              <SelectInput name="ln-kind" label="Type" value={form.kind} onChange={(kind) => setForm({ ...form, kind })} options={optionsFrom(delayLinkKindLabels)} />
              <SelectInput name="ln-party" label="Party" value={form.party} onChange={(party) => setForm({ ...form, party })} options={optionsFrom(delayPartyLabels)} />
            </div>
            <TextInput name="ln-ref" label="Record or cause" required value={form.reference} onChange={(reference) => setForm({ ...form, reference })} error={errors.reference} />
            <TextArea name="ln-desc" label="How it caused the delay" required value={form.description} onChange={(description) => setForm({ ...form, description })} error={errors.description} />
          </>
        ) : (
          <TextArea name="dl-note" label="Note" required value={form.note} onChange={(note) => setForm({ ...form, note })} error={errors.note} />
        )}
      </FormDialog>
    </div>
  );
}
