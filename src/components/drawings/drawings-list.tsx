"use client";

import { useState } from "react";

import Button, { LinkButton } from "@/components/ui/button";
import DataList from "@/components/ui/data-list";
import FilterBar from "@/components/ui/filter-bar";
import { SearchFilter, SelectFilter, optionsFrom } from "@/components/ui/filter-controls";
import FormDialog from "@/components/ui/form-dialog";
import { SelectInput, TextArea, TextInput } from "@/components/ui/inputs";
import StatGrid from "@/components/ui/stat-grid";
import StatusText from "@/components/ui/status-text";
import DemoResultMessage from "@/components/demo/demo-result-message";
import { useProjectRecordsDemo } from "@/components/demo/demo-project-data-provider";

import { todayInPakistan } from "@/lib/dates";
import { versionStatus } from "@/lib/project-rules";
import { addDrawing, disciplineLabels, drawingSummary, versionStatusColors, versionStatusLabels } from "@/demo/project-records";

import type { DrawingDiscipline } from "@/types/project-records.types";

/* AR3 Drawings: discipline filter, current approved and pending
   version with whose approval is pending; Architect adds drawings. */

type Summary = ReturnType<typeof drawingSummary>;

export function pendingWith(summary: Summary) {
  const pending = summary.pending;

  if (!pending) {
    return null;
  }

  return [pending.pmDecision === "PENDING" && "Project Manager", pending.clientDecision === "PENDING" && "Client"].filter(Boolean).join(" and ");
}

export function latestStatus(summary: Summary) {
  return summary.latest ? versionStatus(summary.latest) : "UNDER_REVIEW";
}

export default function DrawingsList({ projectId, canAdd, userName }: { projectId: string; canAdd: boolean; userName: string }) {
  const { state, update } = useProjectRecordsDemo(projectId);
  const [discipline, setDiscipline] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ code: "", title: "", discipline: "ARCHITECTURAL", fileName: "", note: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  const summaries = state.drawings.map(drawingSummary);
  const filtered = summaries.filter((summary) => {
    const term = search.trim().toLowerCase();

    return (
      (discipline === "ALL" || summary.drawing.discipline === discipline) &&
      (status === "ALL" || latestStatus(summary) === status) &&
      (!term || `${summary.drawing.code} ${summary.drawing.title}`.toLowerCase().includes(term))
    );
  });

  function submit() {
    const code = form.code.trim().toUpperCase();
    const nextErrors: Record<string, string> = {};

    if (!/^[AESP]-\d{2}$/.test(code)) {
      nextErrors.code = "Use a code like A-06 (A, S, E or P, a dash and two digits).";
    } else if (state.drawings.some((drawing) => drawing.code === code)) {
      nextErrors.code = "This drawing code already exists.";
    }

    if (form.title.trim().length < 5) {
      nextErrors.title = "Enter a title (at least 5 characters).";
    }

    if (!form.fileName) {
      nextErrors.fileName = "Choose the drawing file (PDF or DWG).";
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    update((current) =>
      addDrawing(current, {
        code,
        title: form.title.trim(),
        discipline: form.discipline as DrawingDiscipline,
        versions: [
          {
            number: 1,
            fileName: form.fileName,
            uploadedOn: todayInPakistan(),
            uploadedByName: userName,
            note: form.note.trim() || "First issue",
            pmDecision: "PENDING",
            pmNote: null,
            pmDate: null,
            clientDecision: "PENDING",
            clientNote: null,
            clientDate: null,
          },
        ],
      })
    );
    setMessage(`${code} v1 is shown as Under review, waiting for the Project Manager and the Client. The file was not uploaded.`);
    setOpen(false);
  }

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <StatGrid
        label="Drawing statistics"
        statistics={[
          { label: "Drawings", value: summaries.length, description: "In this project" },
          { label: "Approved", value: summaries.filter((summary) => summary.approved && !summary.pending).length, description: "Current version approved", tone: "success" },
          { label: "Under Review", value: summaries.filter((summary) => summary.pending).length, description: "Waiting for PM or Client", tone: "warning" },
          { label: "Changes Requested", value: summaries.filter((summary) => summary.changesRequested).length, description: "Architect to revise", tone: "danger" },
        ]}
      />

      {canAdd && (
        <div className="flex justify-end">
          <Button
            type="button"
            onClick={() => {
              setForm({ code: "", title: "", discipline: "ARCHITECTURAL", fileName: "", note: "" });
              setErrors({});
              setOpen(true);
            }}
          >
            Add Drawing
          </Button>
        </div>
      )}

      <DemoResultMessage message={message} />

      <FilterBar
        resultText={`Showing ${filtered.length} of ${summaries.length} drawings`}
        canReset={discipline !== "ALL" || status !== "ALL" || search !== ""}
        onReset={() => {
          setDiscipline("ALL");
          setStatus("ALL");
          setSearch("");
        }}
      >
        <SelectFilter id="dr-discipline" label="Discipline" value={discipline} allLabel="All disciplines" options={optionsFrom(disciplineLabels)} onChange={setDiscipline} />
        <SelectFilter
          id="dr-status"
          label="Latest version"
          value={status}
          allLabel="All statuses"
          options={optionsFrom({ UNDER_REVIEW: versionStatusLabels.UNDER_REVIEW, APPROVED: versionStatusLabels.APPROVED, CHANGES_REQUESTED: versionStatusLabels.CHANGES_REQUESTED })}
          onChange={setStatus}
        />
        <SearchFilter id="dr-search" placeholder="Code or title" value={search} onChange={setSearch} />
      </FilterBar>

      <DataList
        label="Drawings"
        rows={filtered}
        rowKey={(summary) => summary.drawing.id}
        title={(summary) => `${summary.drawing.code} ${summary.drawing.title}`}
        status={(summary) => <StatusText label={versionStatusLabels[latestStatus(summary)]} colorClass={versionStatusColors[latestStatus(summary)]} />}
        emptyTitle="No matching drawings"
        columns={[
          { key: "code", header: "Code", cell: (summary) => <span className="font-semibold">{summary.drawing.code}</span> },
          { key: "title", header: "Title", cell: (summary) => summary.drawing.title },
          { key: "discipline", header: "Discipline", mobile: true, cell: (summary) => disciplineLabels[summary.drawing.discipline] },
          { key: "approved", header: "Current approved", mobile: true, cell: (summary) => (summary.approved ? `v${summary.approved.number}` : "None") },
          {
            key: "pending",
            header: "Pending",
            mobile: true,
            cell: (summary) =>
              summary.pending ? (
                <span className="text-warning">
                  v{summary.pending.number} · with {pendingWith(summary)}
                </span>
              ) : summary.changesRequested ? (
                <span className="text-danger">v{summary.changesRequested.number} changes requested</span>
              ) : (
                "—"
              ),
          },
          {
            key: "status",
            header: "Status",
            cell: (summary) => <StatusText label={versionStatusLabels[latestStatus(summary)]} colorClass={versionStatusColors[latestStatus(summary)]} />,
          },
        ]}
        actions={(summary) => (
          <LinkButton href={`/dashboard/projects/${projectId}/drawings/${summary.drawing.id}`} variant="secondary" size="small">
            Open
          </LinkButton>
        )}
      />

      <FormDialog
        open={open}
        title="Add Drawing"
        description="Version 1 goes to the Project Manager and the Client for approval."
        submitLabel="Add Drawing"
        onSubmit={submit}
        onCancel={() => setOpen(false)}
      >
        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
          <TextInput name="dr-code" label="Code" required placeholder="A-06" value={form.code} onChange={(code) => setForm({ ...form, code })} error={errors.code} />
          <SelectInput name="dr-disc" label="Discipline" value={form.discipline} onChange={(value) => setForm({ ...form, discipline: value })} options={optionsFrom(disciplineLabels)} />
        </div>
        <TextInput name="dr-title" label="Title" required value={form.title} onChange={(title) => setForm({ ...form, title })} error={errors.title} />
        <DrawingFileInput name="dr-file" fileName={form.fileName} onChange={(fileName) => setForm({ ...form, fileName })} error={errors.fileName} />
        <TextArea name="dr-note" label="Note" value={form.note} onChange={(note) => setForm({ ...form, note })} />
      </FormDialog>
    </div>
  );
}

/* Only the file name is kept; demo screens never upload files. */
export function DrawingFileInput({ name, fileName, onChange, error }: { name: string; fileName: string; onChange: (name: string) => void; error?: string }) {
  return (
    <div className="min-w-0 space-y-2">
      <label htmlFor={name} className="app-label">
        Drawing file <span className="text-danger" aria-hidden="true">*</span>
      </label>
      <input
        id={name}
        type="file"
        accept=".pdf,.dwg"
        aria-invalid={error ? true : undefined}
        onChange={(event) => onChange(event.target.files?.[0]?.name ?? "")}
        className="app-input file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1 file:font-semibold"
      />
      <p className="app-description">{fileName ? `Selected: ${fileName}` : "PDF or DWG. Demo: only the name is shown, the file is not uploaded."}</p>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
