"use client";

import { useState } from "react";

import Button, { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import DetailList from "@/components/ui/detail-list";
import EmptyState from "@/components/ui/empty-state";
import FormDialog from "@/components/ui/form-dialog";
import HistoryList, { type HistoryEntry } from "@/components/ui/history-list";
import { TextArea } from "@/components/ui/inputs";
import StatusText from "@/components/ui/status-text";
import Tabs from "@/components/ui/tabs";
import DemoResultMessage from "@/components/demo/demo-result-message";
import { useProjectRecordsDemo } from "@/components/demo/demo-project-data-provider";
import { DrawingFileInput } from "@/components/drawings/drawings-list";

import { todayInPakistan } from "@/lib/dates";
import { displayVersionStatus, drawingState, versionStatus } from "@/lib/project-rules";
import { formatDate } from "@/constants/project";
import {
  decideVersion,
  decisionLabels,
  disciplineLabels,
  getDrawing,
  uploadVersion,
  versionStatusColors,
  versionStatusLabels,
} from "@/demo/project-records";
import { demoTasks } from "@/demo/tasks";

import type { ApprovalDecision, DrawingItem, DrawingVersionItem } from "@/types/project-records.types";

/* AR4 Drawing Detail and Review, also CL2 for the Client: preview,
   versions, PM and Client approval, upload version (Architect),
   approve / request changes, revision history and linked tasks. */

export type DrawingParty = "ARCHITECT" | "PM" | "CLIENT" | "VIEWER";

const decisionColor: Record<ApprovalDecision, string> = { PENDING: "text-warning", APPROVED: "text-success", CHANGES_REQUESTED: "text-danger" };

function Preview({ drawing, version }: { drawing: DrawingItem; version: DrawingVersionItem }) {
  const status = displayVersionStatus(version, drawing.versions);

  return (
    <figure className="min-w-0 space-y-2">
      <svg viewBox="0 0 600 380" role="img" aria-label={`Preview placeholder for ${drawing.code} version ${version.number}`} className="h-auto w-full rounded-lg border border-border bg-surface-hover">
        <rect x="16" y="16" width="568" height="348" fill="none" className="stroke-muted" strokeWidth="2" />
        {Array.from({ length: 9 }, (_, index) => (
          <line key={`v${index}`} x1={60 + index * 50} y1="40" x2={60 + index * 50} y2="280" className="stroke-border" strokeWidth="1" />
        ))}
        {Array.from({ length: 6 }, (_, index) => (
          <line key={`h${index}`} x1="40" y1={50 + index * 45} x2="480" y2={50 + index * 45} className="stroke-border" strokeWidth="1" />
        ))}
        <rect x="110" y="95" width="250" height="140" fill="none" className="stroke-info" strokeWidth="3" />
        <rect x="160" y="140" width="60" height="50" fill="none" className="stroke-info" strokeWidth="2" />
        <rect x="390" y="296" width="186" height="60" className="fill-surface stroke-muted" strokeWidth="1.5" />
        <text x="400" y="316" className="fill-foreground text-[13px] font-bold">{drawing.code} · v{version.number}</text>
        <text x="400" y="333" className="fill-muted text-[11px]">{drawing.title.slice(0, 28)}</text>
        <text x="400" y="349" className="fill-muted text-[11px]">{formatDate(version.uploadedOn)}</text>
        <text x="200" y="330" textAnchor="middle" className="fill-muted text-[13px] font-bold tracking-widest">DEMO PREVIEW</text>
      </svg>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="break-all text-muted">{version.fileName}</span>
        <StatusText label={versionStatusLabels[status]} colorClass={versionStatusColors[status]} />
      </figcaption>
    </figure>
  );
}

export default function DrawingDetail({
  projectId,
  drawingId,
  party,
  userName,
}: {
  projectId: string;
  drawingId: string;
  party: DrawingParty;
  userName: string;
}) {
  const { state, update } = useProjectRecordsDemo(projectId);
  const [tab, setTab] = useState("review");
  const [selected, setSelected] = useState<number | null>(null);
  const [dialog, setDialog] = useState<"upload" | "APPROVED" | "CHANGES_REQUESTED" | null>(null);
  const [note, setNote] = useState("");
  const [fileName, setFileName] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  const drawing = getDrawing(state, drawingId);

  if (!drawing) {
    return <EmptyState title="Drawing not found" description="It may have been added before the page was reloaded." />;
  }

  const info = drawingState(drawing.versions);
  const versions = [...drawing.versions].sort((a, b) => b.number - a.number);
  const shown = versions.find((version) => version.number === selected) ?? info.pending ?? info.latest ?? versions[0];
  const pending = info.pending;
  const myDecision = pending ? (party === "PM" ? pending.pmDecision : party === "CLIENT" ? pending.clientDecision : null) : null;
  const canDecide = (party === "PM" || party === "CLIENT") && myDecision === "PENDING";
  const linkedTasks = demoTasks.filter((task) => task.drawingCode === drawing.code);
  const history: HistoryEntry[] = versions
    .flatMap((version) => [
      { date: version.uploadedOn, text: `v${version.number} uploaded by ${version.uploadedByName}: ${version.note}` },
      ...(version.pmDate ? [{ date: version.pmDate, text: `v${version.number} ${decisionLabels[version.pmDecision].toLowerCase()} by the Project Manager${version.pmNote ? `: "${version.pmNote}"` : ""}` }] : []),
      ...(version.clientDate ? [{ date: version.clientDate, text: `v${version.number} ${decisionLabels[version.clientDecision].toLowerCase()} by the Client${version.clientNote ? `: "${version.clientNote}"` : ""}` }] : []),
    ])
    .sort((a, b) => b.date.localeCompare(a.date));

  function submit() {
    if (!drawing) {
      return;
    }

    const today = todayInPakistan();

    if (dialog === "upload") {
      const nextErrors: Record<string, string> = {};

      if (!fileName) {
        nextErrors.fileName = "Choose the revised drawing file.";
      }

      if (note.trim().length < 5) {
        nextErrors.note = "Describe what changed (at least 5 characters).";
      }

      setErrors(nextErrors);

      if (Object.keys(nextErrors).length > 0) {
        return;
      }

      update((current) => uploadVersion(current, drawing.id, { fileName, note: note.trim(), date: today, byName: userName }));
      setMessage(`${drawing.code} v${(info.latest?.number ?? 0) + 1} is shown as Under review for the Project Manager and the Client. The file was not uploaded.`);
      setSelected(null);
    } else if (dialog && pending && (party === "PM" || party === "CLIENT")) {
      if (dialog === "CHANGES_REQUESTED" && note.trim().length < 10) {
        setErrors({ note: "Explain the changes needed (at least 10 characters)." });
        return;
      }

      const next = decideVersion(state, drawing.id, pending.number, party, dialog, note.trim(), today);
      const after = getDrawing(next, drawing.id)!.versions.find((version) => version.number === pending.number)!;

      update(() => next);
      setMessage(
        dialog === "CHANGES_REQUESTED"
          ? `${drawing.code} v${pending.number} is shown as Changes requested; the Architect would be notified.`
          : versionStatus(after) === "APPROVED"
            ? `${drawing.code} v${pending.number} is shown as Approved by both the Project Manager and the Client and is now the current version.`
            : `Your approval is shown on ${drawing.code} v${pending.number}; it still needs the ${party === "PM" ? "Client" : "Project Manager"}.`
      );
    }

    setDialog(null);
  }

  function open(next: NonNullable<typeof dialog>) {
    setNote("");
    setFileName("");
    setErrors({});
    setDialog(next);
  }

  const approvalCard = (version: DrawingVersionItem) => (
    <DetailList
      columns={2}
      items={[
        {
          label: "Project Manager",
          value: (
            <span className={decisionColor[version.pmDecision]}>
              {decisionLabels[version.pmDecision]}
              {version.pmDate && ` · ${formatDate(version.pmDate)}`}
              {version.pmNote && <span className="block text-foreground">&ldquo;{version.pmNote}&rdquo;</span>}
            </span>
          ),
        },
        {
          label: "Client",
          value: (
            <span className={decisionColor[version.clientDecision]}>
              {decisionLabels[version.clientDecision]}
              {version.clientDate && ` · ${formatDate(version.clientDate)}`}
              {version.clientNote && <span className="block text-foreground">&ldquo;{version.clientNote}&rdquo;</span>}
            </span>
          ),
        },
      ]}
    />
  );

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <div className="flex flex-col gap-3 tablet:flex-row tablet:items-start tablet:justify-between">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold">
            {drawing.code} · {drawing.title}
          </h2>
          <p className="app-description">
            {disciplineLabels[drawing.discipline]} · current approved {info.approved ? `v${info.approved.number}` : "none"}
            {pending && ` · v${pending.number} under review`}
          </p>
        </div>
        <div className="flex flex-col gap-3 tablet:flex-row">
          <LinkButton href={`/dashboard/projects/${projectId}/drawings`} variant="secondary">
            Back to Drawings
          </LinkButton>
          {party === "ARCHITECT" && (
            <Button type="button" disabled={!info.canUpload} onClick={() => open("upload")} title={info.canUpload ? undefined : "A version is still under review."}>
              Upload New Version
            </Button>
          )}
          {canDecide && (
            <>
              <Button type="button" variant="danger" onClick={() => open("CHANGES_REQUESTED")}>
                Request Changes
              </Button>
              <Button type="button" onClick={() => open("APPROVED")}>
                Approve v{pending?.number}
              </Button>
            </>
          )}
        </div>
      </div>

      <DemoResultMessage message={message} />

      {party === "ARCHITECT" && !info.canUpload && (
        <p className="text-sm text-muted">A new version can be uploaded after v{pending?.number} is approved or changes are requested.</p>
      )}
      {(party === "PM" || party === "CLIENT") && pending && !canDecide && (
        <p className="text-sm text-muted">You have already decided on v{pending.number}; it is waiting for the other approver.</p>
      )}

      <Tabs
        label="Drawing sections"
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "review", label: "Review" },
          { key: "versions", label: "Versions", badge: drawing.versions.length },
          { key: "history", label: "Revision History" },
          { key: "tasks", label: "Linked Tasks", badge: linkedTasks.length },
        ]}
      >
        {tab === "review" && shown && (
          <div className="grid grid-cols-1 gap-6 desktop:grid-cols-[3fr_2fr]">
            <Card>
              <Preview drawing={drawing} version={shown} />
            </Card>
            <Card className="space-y-4">
              <CardHeader title={`Version ${shown.number}`} description={`Uploaded ${formatDate(shown.uploadedOn)} by ${shown.uploadedByName}`} />
              <p className="break-words text-sm">{shown.note}</p>
              {approvalCard(shown)}
            </Card>
          </div>
        )}

        {tab === "versions" && (
          <Card>
            <ul className="divide-y divide-border">
              {versions.map((version) => {
                const status = displayVersionStatus(version, drawing.versions);

                return (
                  <li key={version.number} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 tablet:flex-row tablet:items-center tablet:justify-between">
                    <div className="min-w-0 space-y-1 text-sm">
                      <p className="font-semibold">
                        v{version.number} · <StatusText label={versionStatusLabels[status]} colorClass={versionStatusColors[status]} />
                      </p>
                      <p className="text-muted">
                        {formatDate(version.uploadedOn)} · {version.note}
                      </p>
                      <p className="text-muted">
                        PM: <span className={decisionColor[version.pmDecision]}>{decisionLabels[version.pmDecision]}</span> · Client:{" "}
                        <span className={decisionColor[version.clientDecision]}>{decisionLabels[version.clientDecision]}</span>
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="small"
                      onClick={() => {
                        setSelected(version.number);
                        setTab("review");
                      }}
                    >
                      View
                    </Button>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        {tab === "history" && (
          <Card>
            <HistoryList entries={history} label="Revision history" />
          </Card>
        )}

        {tab === "tasks" && (
          <Card>
            {linkedTasks.length === 0 ? (
              <p className="text-sm text-muted">No tasks use this drawing.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {linkedTasks.map((task) => (
                  <li key={task.id} className="flex justify-between gap-3 py-3 first:pt-0">
                    <span>
                      <span className="font-semibold">{task.code}</span> {task.name}
                    </span>
                    <span className="text-muted">Starts {formatDate(task.start)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </Tabs>

      <FormDialog
        open={dialog !== null}
        title={dialog === "upload" ? `Upload ${drawing.code} v${(info.latest?.number ?? 0) + 1}` : dialog === "APPROVED" ? `Approve ${drawing.code} v${pending?.number}` : `Request changes to ${drawing.code} v${pending?.number}`}
        description={
          dialog === "upload"
            ? "The new version needs approval from both the Project Manager and the Client."
            : dialog === "APPROVED"
              ? "Approved only when both the Project Manager and the Client approve. Demo only."
              : "The Architect sees your note and uploads a revised version."
        }
        submitLabel={dialog === "upload" ? "Upload Version" : dialog === "APPROVED" ? "Approve" : "Request Changes"}
        onSubmit={submit}
        onCancel={() => setDialog(null)}
      >
        {dialog === "upload" && <DrawingFileInput name="ver-file" fileName={fileName} onChange={setFileName} error={errors.fileName} />}
        <TextArea
          name="dr-decision-note"
          label={dialog === "upload" ? "What changed" : dialog === "APPROVED" ? "Comment (optional)" : "Changes needed"}
          required={dialog !== "APPROVED"}
          value={note}
          onChange={setNote}
          error={errors.note}
        />
      </FormDialog>
    </div>
  );
}
