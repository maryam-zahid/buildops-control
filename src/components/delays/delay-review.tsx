"use client";

import { useActionState, useState, type ReactNode } from "react";
import Link from "next/link";

import {
  addDelayLinkAction,
  decideDelayAction,
  resolveDelayAction,
  reviewDelayLinkAction,
  saveCorrectiveActionAction,
} from "@/actions/delay.actions";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";
import StatusText from "@/components/ui/status-text";
import ChainDiagram from "@/components/delays/chain-diagram";

import { formatDate } from "@/constants/project";
import { delayStatusColors, delayStatusLabels } from "@/constants/delay";
import { delayCauseLabels, delayCauseTypes } from "@/lib/delay-rules";

import type { ActionState } from "@/types/action.types";
import type { DelayDetail, DelayLinkView } from "@/types/delay.types";

/* ========================================
   DELAY REVIEW (Module 9, E3, LIVE)
   Project Manager: confirm or remove suggested causes, link other
   project records, confirm or dismiss the delay, record a corrective
   action and resolve it. Others with access see the same page read-only.
   Responsible party = the linked record and its owner, never a fault label.
======================================== */

const initialState: ActionState = { success: false, message: "" };

const linkStatusLabels: Record<DelayLinkView["status"], string> = {
  SUGGESTED: "Suggested",
  CONFIRMED: "Confirmed",
  REMOVED: "Removed",
};

const linkStatusColors: Record<DelayLinkView["status"], string> = {
  SUGGESTED: "text-warning",
  CONFIRMED: "text-danger",
  REMOVED: "text-muted",
};

const fieldLabels: Record<string, string> = {
  status: "Status",
  progressPercent: "Verified %",
  result: "Inspection result",
  latestInspection: "Latest inspection",
  supervisor: "Supervisor",
  activeWorkers: "Active workers",
  record: "Record",
};

const dateTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });

function LinkReview({ projectId, delayId, link, open }: { projectId: string; delayId: string; link: DelayLinkView; open: boolean }) {
  const [confirmState, confirmAction, confirming] = useActionState(
    reviewDelayLinkAction.bind(null, projectId, delayId, link.id, "CONFIRM"),
    initialState
  );
  const [removeState, removeAction, removing] = useActionState(
    reviewDelayLinkAction.bind(null, projectId, delayId, link.id, "REMOVE"),
    initialState
  );
  const [showRemove, setShowRemove] = useState(false);

  if (!open || link.status === "REMOVED") {
    return null;
  }

  return (
    <div className="space-y-3">
      <FormMessage state={confirmState.message ? confirmState : removeState} />
      <div className="flex flex-wrap gap-2">
        {link.status === "SUGGESTED" && (
          <form action={confirmAction}>
            <Button type="submit" size="small" disabled={confirming}>
              {confirming ? "Saving..." : "Confirm cause"}
            </Button>
          </form>
        )}
        {!showRemove && (
          <Button size="small" variant="secondary" onClick={() => setShowRemove(true)}>
            Remove link
          </Button>
        )}
      </div>
      {showRemove && (
        <form action={removeAction} className="space-y-3" aria-busy={removing}>
          <FormField name={`remove-${link.id}`} label="Why is this link removed?" required errors={removeState.errors?.note}>
            <textarea id={`remove-${link.id}`} name="note" rows={2} minLength={5} maxLength={1000} required className="app-input" />
          </FormField>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="small" variant="danger" disabled={removing}>
              {removing ? "Saving..." : "Remove"}
            </Button>
            <Button size="small" variant="ghost" onClick={() => setShowRemove(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

function AddLinkForm({ projectId, delay }: { projectId: string; delay: DelayDetail }) {
  const [state, formAction, pending] = useActionState(addDelayLinkAction.bind(null, projectId, delay.id), initialState);
  const linked = new Set(delay.links.map((link) => `${link.recordType}:${link.recordId}`));
  const records = delay.linkableRecords.filter((record) => !linked.has(record.key));
  const groups = [...new Set(records.map((record) => record.group))];

  return (
    <form action={formAction} className="space-y-4" aria-busy={pending}>
      <FormMessage state={state} />
      <div className="app-form-grid">
        <FormField name="link-record" label="Project record" required errors={state.errors?.recordKey}>
          <select id="link-record" name="recordKey" required defaultValue="" className="app-input">
            <option value="" disabled>
              Select record
            </option>
            {groups.map((group) => (
              <optgroup key={group} label={group}>
                {records
                  .filter((record) => record.group === group)
                  .map((record) => (
                    <option key={record.key} value={record.key}>
                      {record.label}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </FormField>
        <FormField name="link-cause" label="Cause type" required errors={state.errors?.causeType}>
          <select id="link-cause" name="causeType" required defaultValue="" className="app-input">
            <option value="" disabled>
              Select cause
            </option>
            {delayCauseTypes.map((type) => (
              <option key={type} value={type}>
                {delayCauseLabels[type]}
              </option>
            ))}
          </select>
        </FormField>
      </div>
      <Button type="submit" variant="secondary" disabled={pending || records.length === 0}>
        {pending ? "Saving..." : "Link record"}
      </Button>
    </form>
  );
}

function DecisionForm({ projectId, delay }: { projectId: string; delay: DelayDetail }) {
  const [state, formAction, pending] = useActionState(decideDelayAction.bind(null, projectId, delay.id), initialState);
  const [decision, setDecision] = useState<"CONFIRM" | "DISMISS">("CONFIRM");

  return (
    <form action={formAction} className="space-y-4" aria-busy={pending}>
      <FormMessage state={state} />
      <fieldset className="flex flex-col gap-3 tablet:flex-row">
        <legend className="sr-only">Decision</legend>
        {(["CONFIRM", "DISMISS"] as const).map((value) => (
          <label key={value} className="flex min-h-11 flex-1 cursor-pointer items-center gap-3 rounded-lg border border-border px-4 text-sm font-semibold">
            <input type="radio" name="decision" value={value} checked={decision === value} onChange={() => setDecision(value)} />
            {value === "CONFIRM" ? `Confirm delay (${delay.confirmedLinkCount} confirmed cause${delay.confirmedLinkCount === 1 ? "" : "s"})` : "Dismiss delay"}
          </label>
        ))}
      </fieldset>
      <FormField
        name="decision-note"
        label={decision === "DISMISS" ? "Reason for dismissing" : "Note (optional)"}
        required={decision === "DISMISS"}
        errors={state.errors?.note}
      >
        <textarea id="decision-note" name="note" rows={2} maxLength={1000} required={decision === "DISMISS"} className="app-input" />
      </FormField>
      <Button type="submit" variant={decision === "DISMISS" ? "secondary" : "primary"} disabled={pending || (decision === "CONFIRM" && delay.confirmedLinkCount === 0)}>
        {pending ? "Saving..." : decision === "CONFIRM" ? "Confirm Delay" : "Dismiss Delay"}
      </Button>
      {decision === "CONFIRM" && delay.confirmedLinkCount === 0 && (
        <p className="text-sm text-muted">Confirm at least one cause link first.</p>
      )}
    </form>
  );
}

function CorrectiveActionForm({ projectId, delay }: { projectId: string; delay: DelayDetail }) {
  const [state, formAction, pending] = useActionState(saveCorrectiveActionAction.bind(null, projectId, delay.id), initialState);

  return (
    <form action={formAction} className="space-y-4" aria-busy={pending}>
      <FormMessage state={state} />
      <FormField name="action-text" label="Corrective action" required errors={state.errors?.correctiveAction}>
        <textarea id="action-text" name="correctiveAction" rows={2} minLength={5} maxLength={1000} required defaultValue={delay.correctiveAction ?? ""} className="app-input" />
      </FormField>
      <div className="app-form-grid">
        <FormField name="action-owner" label="Owner" description="Who does it, e.g. Procurement: Ali" errors={state.errors?.actionOwner}>
          <input id="action-owner" name="actionOwner" type="text" maxLength={120} defaultValue={delay.actionOwner ?? ""} className="app-input" />
        </FormField>
        <FormField name="action-due" label="Due date" errors={state.errors?.actionDueDate}>
          <input id="action-due" name="actionDueDate" type="date" defaultValue={delay.actionDueDate?.slice(0, 10) ?? ""} className="app-input" />
        </FormField>
      </div>
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Saving..." : "Save Corrective Action"}
      </Button>
    </form>
  );
}

function ResolveForm({ projectId, delay }: { projectId: string; delay: DelayDetail }) {
  const [state, formAction, pending] = useActionState(resolveDelayAction.bind(null, projectId, delay.id), initialState);

  return (
    <form action={formAction} className="space-y-4" aria-busy={pending}>
      <FormMessage state={state} />
      <FormField name="resolve-note" label="How was it resolved?" required errors={state.errors?.note}>
        <textarea id="resolve-note" name="note" rows={2} minLength={5} maxLength={1000} required className="app-input" />
      </FormField>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Mark Resolved"}
      </Button>
    </form>
  );
}

export default function DelayReview({
  projectId,
  delay,
  impact,
  affected = [],
}: {
  projectId: string;
  delay: DelayDetail;
  /* Successors that move, for the right side of the chain. */
  affected?: { code: string; name: string }[];
  /* Shown beside the chain (schedule impact section, added separately). */
  impact?: ReactNode;
}) {
  const open = delay.status === "REPORTED" || delay.status === "CONFIRMED";
  const canEdit = delay.canManage && open;
  const canLink = delay.canLink && open;

  return (
    <div className="min-w-0 space-y-6">
      <Card className="space-y-4">
        <CardHeader
          title={`${delay.code} · ${delay.estimatedDays}-day delay`}
          description={`${delay.taskName} · reported ${formatDate(delay.reportedAt)} by ${delay.reportedByName}`}
          actions={<StatusText label={delayStatusLabels[delay.status]} colorClass={delayStatusColors[delay.status]} />}
        />
        <p className="text-sm">
          <span className="font-semibold">Main cause: </span>
          {delayCauseLabels[delay.causeType]}
          {delay.siteIssueCode ? ` · from site issue ${delay.siteIssueCode}` : ""}
        </p>
        <p className="whitespace-pre-line break-words text-sm">{delay.description}</p>
        {delay.photos.length > 0 && (
          <ul className="flex flex-wrap gap-3" aria-label="Delay photos">
            {delay.photos.map((photo) => (
              <li key={photo.id}>
                <a href={`/api/files/delay-photos/${photo.id}`} target="_blank" rel="noreferrer" className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element -- guarded route, not a static asset */}
                  <img src={`/api/files/delay-photos/${photo.id}`} alt={photo.fileName} className="h-24 w-24 rounded-lg border border-border object-cover" />
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted">
          The chain shows records and their owners only. It does not decide who is legally at fault.
        </p>
        <ChainDiagram
          links={delay.links.map((link) => ({ id: link.id, reference: link.label, description: delayCauseLabels[link.causeType], status: link.status }))}
          delay={{ code: delay.code, days: delay.estimatedDays, taskName: delay.taskName }}
          affected={affected}
        />
      </Card>

      {impact}

      <Card className="space-y-4">
        <CardHeader title="Cause Links" description="Suggested from readiness when reported, or added by the Project Manager. Changes since linking are shown for each record." />
        {delay.links.length === 0 ? (
          <p className="text-sm text-muted">No records linked yet.</p>
        ) : (
          <ul className="space-y-3">
            {delay.links.map((link) => (
              <li key={link.id} className={`space-y-2 rounded-lg border border-border p-4 ${link.status === "REMOVED" ? "opacity-70" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {link.href ? (
                        <Link href={link.href} className="hover:text-primary-text">
                          {link.label}
                        </Link>
                      ) : (
                        link.label
                      )}
                      <span className="font-normal text-muted"> · {delayCauseLabels[link.causeType]}</span>
                    </p>
                    <p className="break-words text-sm text-muted">{link.detail}</p>
                  </div>
                  <StatusText label={linkStatusLabels[link.status]} colorClass={linkStatusColors[link.status]} />
                </div>
                {link.ownerLabel && <p className="text-sm">{link.ownerLabel}</p>}
                <p className="text-xs text-muted">
                  {link.suggested ? "Suggested from readiness" : "Added manually"} by {link.addedByName}, {dateTime.format(new Date(link.addedAt))}
                  {link.reviewedByName && link.reviewedAt ? ` · reviewed by ${link.reviewedByName}, ${dateTime.format(new Date(link.reviewedAt))}` : ""}
                </p>
                {link.reviewNote && <p className="text-sm">Note: {link.reviewNote}</p>}
                {link.changes.length > 0 ? (
                  <div className="rounded-md bg-info/10 p-3 text-sm">
                    <p className="font-semibold">Changed since linked</p>
                    <ul className="mt-1 space-y-1">
                      {link.changes.map((change) => (
                        <li key={change.field}>
                          {fieldLabels[change.field] ?? change.field}: {change.before} → {change.after}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="text-xs text-muted">No change since linked.</p>
                )}
                {delay.canManage && <LinkReview projectId={projectId} delayId={delay.id} link={link} open={open} />}
              </li>
            ))}
          </ul>
        )}
        {canLink && (
          <details className="rounded-lg border border-border p-4">
            <summary className="min-h-11 cursor-pointer content-center font-semibold">
              {delay.canManage ? "Link another project record" : "Suggest another project record"}
            </summary>
            {!delay.canManage && (
              <p className="mt-2 text-sm text-muted">Your link is saved as a suggestion. The Project Manager confirms or removes it.</p>
            )}
            <div className="mt-3">
              <AddLinkForm projectId={projectId} delay={delay} />
            </div>
          </details>
        )}
      </Card>

      <Card className="space-y-4">
        <CardHeader title="Decision and Corrective Action" />
        {delay.decidedAt && (
          <p className="text-sm">
            {delay.status === "DISMISSED" ? "Dismissed" : "Confirmed"} by {delay.decidedByName}, {dateTime.format(new Date(delay.decidedAt))}
            {delay.decisionNote ? `: ${delay.decisionNote}` : ""}
          </p>
        )}
        {delay.correctiveAction && (
          <p className="text-sm">
            <span className="font-semibold">Corrective action: </span>
            {delay.correctiveAction}
            {delay.actionOwner ? ` · owner ${delay.actionOwner}` : ""}
            {delay.actionDueDate ? ` · due ${formatDate(delay.actionDueDate)}` : ""}
          </p>
        )}
        {delay.resolvedAt && (
          <p className="text-sm">
            Resolved by {delay.resolvedByName}, {dateTime.format(new Date(delay.resolvedAt))}
            {delay.resolutionNote ? `: ${delay.resolutionNote}` : ""}
          </p>
        )}
        {delay.canManage && delay.status === "REPORTED" && <DecisionForm projectId={projectId} delay={delay} />}
        {canEdit && <CorrectiveActionForm projectId={projectId} delay={delay} />}
        {delay.canManage && delay.status === "CONFIRMED" && <ResolveForm projectId={projectId} delay={delay} />}
        {!delay.canManage && !delay.decidedAt && <p className="text-sm text-muted">Waiting for the Project Manager&apos;s review.</p>}
      </Card>
    </div>
  );
}
