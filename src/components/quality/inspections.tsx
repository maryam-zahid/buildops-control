"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import Button, { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import DataList from "@/components/ui/data-list";
import FilterBar from "@/components/ui/filter-bar";
import { SearchFilter, SelectFilter, optionsFrom } from "@/components/ui/filter-controls";
import { FormErrorSummary, SelectInput, TextArea, TextInput } from "@/components/ui/inputs";
import StatGrid from "@/components/ui/stat-grid";
import StatusText from "@/components/ui/status-text";
import DemoResultMessage from "@/components/demo/demo-result-message";
import { useProjectRecordsDemo } from "@/components/demo/demo-project-data-provider";

import { daysBetween, todayInPakistan } from "@/lib/dates";
import { inspectionResult, validateInspection } from "@/lib/project-rules";
import { formatDate } from "@/constants/project";
import { inspectionChecklists, inspectionTypeLabels, openDefects, recordInspection } from "@/demo/project-records";
import { dueInspections } from "@/demo/readiness";
import { demoTasks, getDemoTask } from "@/demo/tasks";

import type { InspectionType } from "@/types/demo-task.types";

/* ========================================
   Q1 INSPECTIONS AND Q2 DEFECTS
   Fixed checklist with OK / Not OK; PASS only when every item is OK.
   FAIL raises one defect per Not OK item; a later PASS on the task
   resolves its open defects (re-inspection).
======================================== */

const resultColor = { PASS: "text-success", FAIL: "text-danger" } as const;

export function QualityLinks({ projectId, current }: { projectId: string; current: "inspections" | "defects" | "rfis" }) {
  const links = [
    { key: "inspections", label: "Inspections", href: `/dashboard/projects/${projectId}/inspections` },
    { key: "defects", label: "Defects", href: `/dashboard/projects/${projectId}/inspections/defects` },
    { key: "rfis", label: "RFIs", href: `/dashboard/projects/${projectId}/rfis` },
  ];

  return (
    <nav aria-label="Quality screens" className="flex flex-wrap gap-2">
      {links.map((link) => (
        <LinkButton key={link.key} href={link.href} size="small" variant={link.key === current ? "primary" : "secondary"} aria-current={link.key === current ? "page" : undefined}>
          {link.label}
        </LinkButton>
      ))}
    </nav>
  );
}

export function InspectionsList({ projectId, canRecord, today, justCreated }: { projectId: string; canRecord: boolean; today: string; justCreated: string | null }) {
  const { state } = useProjectRecordsDemo(projectId);
  const [result, setResult] = useState("ALL");
  const [type, setType] = useState("ALL");
  const [search, setSearch] = useState("");
  const due = dueInspections(state, today);

  const filtered = state.inspections.filter((inspection) => {
    const task = getDemoTask(inspection.taskId);
    const term = search.trim().toLowerCase();

    return (
      (result === "ALL" || inspection.result === result) &&
      (type === "ALL" || inspection.type === type) &&
      (!term || `${inspection.code} ${task?.name ?? ""}`.toLowerCase().includes(term))
    );
  });

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <DemoResultMessage message={justCreated} />

      <StatGrid
        label="Inspection statistics"
        statistics={[
          { label: "Inspections", value: state.inspections.length, description: "Recorded on this project" },
          { label: "Passed", value: state.inspections.filter((item) => item.result === "PASS").length, description: "All checklist items OK", tone: "success" },
          { label: "Failed", value: state.inspections.filter((item) => item.result === "FAIL").length, description: "Defects raised", tone: "danger" },
          { label: "Due", value: due.length, description: "Upcoming or re-inspection", tone: due.length ? "warning" : "default" },
        ]}
      />

      {due.length > 0 && (
        <Card className="space-y-3">
          <CardHeader title="Inspections Due" description="Tasks starting within 7 days without a pass, or with open defects." />
          <ul className="divide-y divide-border text-sm">
            {due.map((task) => {
              const defects = openDefects(state, task.id).length;

              return (
                <li key={task.id} className="flex flex-col gap-2 py-3 first:pt-0 tablet:flex-row tablet:items-center tablet:justify-between">
                  <span>
                    <span className="font-semibold">{task.code}</span> {task.name} · {inspectionTypeLabels[task.inspectionType!]}
                    <span className={`block ${defects ? "text-danger" : "text-muted"}`}>
                      {defects ? `Re-inspection: ${defects} open defect${defects > 1 ? "s" : ""}` : `Starts ${formatDate(task.start)}`}
                    </span>
                  </span>
                  {canRecord && (
                    <LinkButton href={`/dashboard/projects/${projectId}/inspections/new?task=${task.id}`} size="small" variant="secondary">
                      {defects ? "Re-inspect" : "Inspect"}
                    </LinkButton>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <FilterBar
        resultText={`Showing ${filtered.length} of ${state.inspections.length} inspections`}
        canReset={result !== "ALL" || type !== "ALL" || search !== ""}
        onReset={() => {
          setResult("ALL");
          setType("ALL");
          setSearch("");
        }}
      >
        <SelectFilter id="ins-result" label="Result" value={result} allLabel="Pass and fail" options={[{ value: "PASS", label: "Pass" }, { value: "FAIL", label: "Fail" }]} onChange={setResult} />
        <SelectFilter id="ins-type" label="Type" value={type} allLabel="All types" options={optionsFrom(inspectionTypeLabels)} onChange={setType} />
        <SearchFilter id="ins-search" placeholder="Inspection or task" value={search} onChange={setSearch} />
      </FilterBar>

      <DataList
        label="Inspections"
        rows={filtered}
        rowKey={(inspection) => inspection.id}
        title={(inspection) => inspection.code}
        status={(inspection) => <StatusText label={inspection.result === "PASS" ? "Pass" : "Fail"} colorClass={resultColor[inspection.result]} />}
        emptyTitle="No matching inspections"
        columns={[
          { key: "code", header: "Inspection", cell: (inspection) => <span className="font-semibold">{inspection.code}</span> },
          { key: "date", header: "Date", mobile: true, cell: (inspection) => formatDate(inspection.date) },
          { key: "task", header: "Task", mobile: true, cell: (inspection) => getDemoTask(inspection.taskId)?.name },
          { key: "type", header: "Type", mobile: true, cell: (inspection) => inspectionTypeLabels[inspection.type] },
          {
            key: "items",
            header: "Not OK items",
            cell: (inspection) => inspection.checks.filter((check) => !check.ok).map((check) => check.note || check.label).join("; ") || "—",
          },
          { key: "by", header: "Inspector", cell: (inspection) => inspection.inspectorName },
          { key: "result", header: "Result", cell: (inspection) => <StatusText label={inspection.result === "PASS" ? "Pass" : "Fail"} colorClass={resultColor[inspection.result]} /> },
        ]}
      />
    </div>
  );
}

export function InspectionForm({ projectId, inspectorName, initialTaskId }: { projectId: string; inspectorName: string; initialTaskId: string | null }) {
  const router = useRouter();
  const { state, update } = useProjectRecordsDemo(projectId);
  const initialTask = initialTaskId ? getDemoTask(initialTaskId) : undefined;
  const [taskId, setTaskId] = useState(initialTask?.id ?? "");
  const [type, setType] = useState<InspectionType | "">(initialTask?.inspectionType ?? "");
  const [date, setDate] = useState(todayInPakistan);
  const [answers, setAnswers] = useState<{ ok: boolean | null; note: string }[]>(
    initialTask?.inspectionType ? inspectionChecklists[initialTask.inspectionType].map(() => ({ ok: null, note: "" })) : []
  );
  const [photoCount, setPhotoCount] = useState(0);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const items = type ? inspectionChecklists[type] : [];
  const complete = answers.length > 0 && answers.every((answer) => answer.ok !== null);
  const preview = complete ? inspectionResult(answers.map((answer) => ({ ok: Boolean(answer.ok) }))) : null;
  const open = taskId ? openDefects(state, taskId) : [];

  function chooseType(value: string) {
    setType(value as InspectionType | "");
    setAnswers(value ? inspectionChecklists[value as InspectionType].map(() => ({ ok: null, note: "" })) : []);
  }

  function submit() {
    const nextErrors = validateInspection({ taskId, type, date, today: todayInPakistan(), checks: answers });

    if (photoCount > 5) {
      nextErrors.photos = "Attach at most 5 photos.";
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0 || !type) {
      return;
    }

    const result = recordInspection(state, {
      taskId,
      type,
      date,
      inspectorName,
      checks: items.map((item, index) => ({ ...item, ok: Boolean(answers[index].ok), note: answers[index].note.trim() })),
      photoCount,
      note: note.trim() || null,
    });

    update(() => result.state);

    const summary =
      result.raised.length > 0
        ? `${result.code} is shown as FAIL; ${result.raised.join(", ")} raised.`
        : `${result.code} is shown as PASS.${result.resolved.length ? ` ${result.resolved.join(", ")} resolved by this re-inspection.` : ""}`;

    router.push(`/dashboard/projects/${projectId}/inspections?created=${encodeURIComponent(summary)}`);
  }

  return (
    <Card className="min-w-0 space-y-6">
      <CardHeader title="Inspection Checklist" description="The result is PASS only when every item is OK." />
      <div className="grid grid-cols-1 gap-5 tablet:grid-cols-3">
        <SelectInput
          name="ins-task"
          label="Task"
          required
          value={taskId}
          onChange={(value) => {
            setTaskId(value);
            const task = getDemoTask(value);
            if (task?.inspectionType && !type) {
              chooseType(task.inspectionType);
            }
          }}
          placeholder="Select task"
          options={demoTasks.filter((task) => task.inspectionType).map((task) => ({ value: task.id, label: `${task.code} ${task.name}` }))}
          error={errors.taskId}
        />
        <SelectInput name="ins-type" label="Inspection type" required value={type} onChange={chooseType} placeholder="Select type" options={optionsFrom(inspectionTypeLabels)} error={errors.type} />
        <TextInput name="ins-date" label="Date" type="date" required value={date} onChange={setDate} error={errors.date} />
      </div>

      {open.length > 0 && (
        <p className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
          Re-inspection: {open.map((defect) => `${defect.code} (${defect.description})`).join("; ")}. A PASS resolves these defects.
        </p>
      )}

      {items.length > 0 && (
        <fieldset className="min-w-0 space-y-3">
          <legend className="app-label mb-2">Checklist</legend>
          {items.map((item, index) => {
            const answer = answers[index];
            const error = errors[`check-${index}`];

            return (
              <div key={item.key} className={`space-y-3 rounded-lg border p-4 ${answer?.ok === false ? "border-danger" : "border-border"}`}>
                <div className="flex flex-col gap-3 tablet:flex-row tablet:items-center tablet:justify-between">
                  <p className="font-medium">{item.label}</p>
                  <div role="radiogroup" aria-label={item.label} className="grid grid-cols-2 gap-2">
                    {[true, false].map((value) => (
                      <label key={String(value)} className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 text-sm font-semibold ${answer?.ok === value ? (value ? "border-success bg-success/10 text-success" : "border-danger bg-danger/10 text-danger") : "border-border"}`}>
                        <input
                          type="radio"
                          className="sr-only"
                          name={`check-${index}`}
                          checked={answer?.ok === value}
                          onChange={() => setAnswers(answers.map((current, position) => (position === index ? { ...current, ok: value } : current)))}
                        />
                        {value ? "OK" : "Not OK"}
                      </label>
                    ))}
                  </div>
                </div>
                {answer?.ok === false && (
                  <TextInput
                    name={`check-note-${index}`}
                    label="Defect description"
                    required
                    value={answer.note}
                    onChange={(text) => setAnswers(answers.map((current, position) => (position === index ? { ...current, note: text } : current)))}
                  />
                )}
                {error && (
                  <p role="alert" className="text-sm text-danger">
                    {error}
                  </p>
                )}
              </div>
            );
          })}
        </fieldset>
      )}

      <div className="grid grid-cols-1 gap-5 tablet:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <label htmlFor="ins-photos" className="app-label">
            Photos
          </label>
          <input id="ins-photos" type="file" accept="image/*" multiple onChange={(event) => setPhotoCount(event.target.files?.length ?? 0)} className="app-input" />
          <p className="app-description">{photoCount ? `${photoCount} selected (not uploaded in the demo)` : "Up to 5 photos. Demo: files are not uploaded."}</p>
          {errors.photos && (
            <p role="alert" className="text-sm text-danger">
              {errors.photos}
            </p>
          )}
        </div>
        <TextArea name="ins-note" label="General note" value={note} onChange={setNote} />
      </div>

      {preview && (
        <p className={`text-lg font-bold ${resultColor[preview]}`} aria-live="polite">
          Result: {preview}
          {preview === "FAIL" && ` · ${answers.filter((answer) => answer.ok === false).length} defect(s) will be raised`}
        </p>
      )}

      <FormErrorSummary show={Object.keys(errors).length > 0} />

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 tablet:flex-row tablet:justify-end">
        <LinkButton href={`/dashboard/projects/${projectId}/inspections`} variant="secondary">
          Cancel
        </LinkButton>
        <Button type="button" onClick={submit}>
          Record Inspection
        </Button>
      </div>
    </Card>
  );
}

export function DefectsList({ projectId, canReinspect, today }: { projectId: string; canReinspect: boolean; today: string }) {
  const { state } = useProjectRecordsDemo(projectId);
  const [status, setStatus] = useState("OPEN");
  const [search, setSearch] = useState("");

  const filtered = state.defects.filter((defect) => {
    const task = getDemoTask(defect.taskId);
    const term = search.trim().toLowerCase();

    return (status === "ALL" || defect.status === status) && (!term || `${defect.code} ${defect.description} ${task?.name ?? ""}`.toLowerCase().includes(term));
  });
  const open = state.defects.filter((defect) => defect.status === "OPEN");
  const oldest = open.reduce((max, defect) => Math.max(max, daysBetween(defect.raisedOn, today)), 0);

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <StatGrid
        label="Defect statistics"
        statistics={[
          { label: "Open Defects", value: open.length, description: "Block the task until re-inspected", tone: open.length ? "danger" : "success" },
          { label: "Oldest Open", value: open.length ? `${oldest} days` : "—", description: "Age since the failed inspection", tone: oldest > 7 ? "danger" : "warning" },
          { label: "Resolved", value: state.defects.length - open.length, description: "Closed by a passed re-inspection", tone: "success" },
          { label: "Tasks Affected", value: new Set(open.map((defect) => defect.taskId)).size, description: "With open defects" },
        ]}
      />

      <FilterBar
        resultText={`Showing ${filtered.length} of ${state.defects.length} defects`}
        canReset={status !== "OPEN" || search !== ""}
        onReset={() => {
          setStatus("OPEN");
          setSearch("");
        }}
      >
        <SelectFilter id="def-status" label="Status" value={status} allLabel="All statuses" options={[{ value: "OPEN", label: "Open" }, { value: "RESOLVED", label: "Resolved" }]} onChange={setStatus} />
        <SearchFilter id="def-search" placeholder="Defect, task or description" value={search} onChange={setSearch} />
      </FilterBar>

      <DataList
        label="Defects"
        rows={filtered}
        rowKey={(defect) => defect.id}
        title={(defect) => defect.code}
        status={(defect) => <StatusText label={defect.status === "OPEN" ? "Open" : "Resolved"} colorClass={defect.status === "OPEN" ? "text-danger" : "text-success"} />}
        emptyTitle={status === "OPEN" ? "No open defects" : "No matching defects"}
        emptyDescription={status === "OPEN" ? "Every failed item has passed re-inspection." : "Try another filter."}
        columns={[
          { key: "code", header: "Defect", cell: (defect) => <span className="font-semibold">{defect.code}</span> },
          { key: "task", header: "Task", mobile: true, cell: (defect) => getDemoTask(defect.taskId)?.name },
          { key: "description", header: "Description", mobile: true, cell: (defect) => defect.description },
          { key: "from", header: "Raised by", cell: (defect) => `${defect.inspectionCode} · ${formatDate(defect.raisedOn)}` },
          {
            key: "age",
            header: "Age",
            align: "right",
            mobile: true,
            cell: (defect) =>
              defect.status === "OPEN" ? (
                <span className={daysBetween(defect.raisedOn, today) > 7 ? "font-semibold text-danger" : ""}>{daysBetween(defect.raisedOn, today)} days</span>
              ) : (
                `Resolved ${formatDate(defect.resolvedOn)} (${defect.resolvedBy})`
              ),
          },
        ]}
        actions={(defect) =>
          canReinspect && defect.status === "OPEN" ? (
            <LinkButton href={`/dashboard/projects/${projectId}/inspections/new?task=${defect.taskId}`} size="small" variant="secondary">
              Re-inspect
            </LinkButton>
          ) : null
        }
      />
    </div>
  );
}
