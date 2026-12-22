"use client";

import { useMemo, useState, type FormEvent } from "react";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import FilterBar from "@/components/ui/filter-bar";
import FormField from "@/components/ui/form-field";
import StatusText from "@/components/ui/status-text";
import DemoResultMessage from "@/components/demo/demo-result-message";

import { formatDate } from "@/constants/project";
import {
  demoEquipment,
  siteIssueStatusColors,
  siteIssueStatusLabels,
  siteIssueTypeLabels,
} from "@/demo/site-issues";

import {
  siteIssueTypes,
  type IssueTaskOption,
  type SiteIssueItem,
  type SiteIssueType,
} from "@/types/site-issue.types";

/* ========================================
   ISSUE REPORTS (S5 supervisor, W4 worker)
   Demo workflow: the form validates and adds the issue to the
   list on screen only. Tasks come from the user's real tasks.
======================================== */

type IssueReportsProps = {
  initialIssues: SiteIssueItem[];
  tasks: IssueTaskOption[];
  reporterName: string;
  // Supervisors can attach equipment and record delay days.
  canReportDelays: boolean;
};

type FormValues = {
  type: SiteIssueType | "";
  taskId: string;
  equipment: string;
  delayDays: string;
  description: string;
};

const emptyForm: FormValues = {
  type: "",
  taskId: "",
  equipment: "",
  delayDays: "",
  description: "",
};

type FormErrors = Partial<Record<keyof FormValues, string[]>>;

function validate(values: FormValues, canReportDelays: boolean): FormErrors {
  const errors: FormErrors = {};

  if (!values.type) {
    errors.type = ["Select the issue type."];
  }

  if (!values.taskId) {
    errors.taskId = ["Select the affected task."];
  }

  if (values.type === "EQUIPMENT_BREAKDOWN" && !values.equipment) {
    errors.equipment = ["Select the equipment that broke down."];
  }

  if (values.type === "DELAY" && canReportDelays) {
    const days = Number(values.delayDays);

    if (!values.delayDays || !Number.isInteger(days) || days < 1 || days > 90) {
      errors.delayDays = ["Enter the delay in whole days (1–90)."];
    }
  }

  if (values.description.trim().length < 10) {
    errors.description = ["Describe the issue in at least 10 characters."];
  }

  return errors;
}

export default function IssueReports({
  initialIssues,
  tasks,
  reporterName,
  canReportDelays,
}: IssueReportsProps) {
  const [issues, setIssues] = useState(initialIssues);
  const [values, setValues] = useState<FormValues>(emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [result, setResult] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<SiteIssueType | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "OPEN" | "RESOLVED">("ALL");

  const allowedTypes = canReportDelays
    ? siteIssueTypes
    : siteIssueTypes.filter((type) => type !== "DELAY");

  const filtered = useMemo(
    () =>
      issues.filter(
        (issue) =>
          (typeFilter === "ALL" || issue.type === typeFilter) &&
          (statusFilter === "ALL" || issue.status === statusFilter)
      ),
    [issues, typeFilter, statusFilter]
  );

  function setField<K extends keyof FormValues>(field: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors = validate(values, canReportDelays);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0 || !values.type) {
      setResult(null);
      return;
    }

    const task = tasks.find((option) => option.id === values.taskId);

    setIssues((current) => [
      {
        id: `demo-new-${current.length + 1}`,
        type: values.type as SiteIssueType,
        taskId: values.taskId,
        taskName: task?.name ?? "Selected task",
        equipmentName: values.type === "EQUIPMENT_BREAKDOWN" ? values.equipment : null,
        description: values.description.trim(),
        delayDays:
          values.type === "DELAY" && values.delayDays ? Number(values.delayDays) : null,
        reportedByName: reporterName,
        reportedAt: new Date().toISOString(),
        status: "OPEN",
      },
      ...current,
    ]);

    setResult(
      values.type === "DELAY"
        ? "The issue is shown as Open, and a delay report would be sent to the Project Manager."
        : "The issue is shown as Open and would be sent to your supervisor."
    );
    setValues(emptyForm);
  }

  const fieldProps = (name: keyof FormValues) => ({
    id: name,
    name,
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <form
        noValidate
        onSubmit={handleSubmit}
        className="app-card max-w-4xl space-y-6"
      >
        <CardHeader
          title={canReportDelays ? "Report Issue or Delay" : "Report an Issue"}
          description={
            canReportDelays
              ? "A DELAY issue also creates a delay report for the Project Manager."
              : "Your supervisor sees the issue straight away."
          }
        />

        <DemoResultMessage message={result} />

        <div className="app-form-grid">
          <FormField name="type" label="Issue type" required errors={errors.type}>
            <select
              {...fieldProps("type")}
              value={values.type}
              onChange={(event) => setField("type", event.target.value as SiteIssueType)}
              className="app-input"
            >
              <option value="" disabled>
                Select issue type
              </option>
              {allowedTypes.map((type) => (
                <option key={type} value={type}>
                  {siteIssueTypeLabels[type]}
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            name="taskId"
            label="Task"
            required
            description={tasks.length === 0 ? "You have no tasks to report against yet." : undefined}
            errors={errors.taskId}
          >
            <select
              {...fieldProps("taskId")}
              value={values.taskId}
              onChange={(event) => setField("taskId", event.target.value)}
              className="app-input"
            >
              <option value="" disabled>
                Select task
              </option>
              {tasks.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.name} · {task.projectName}
                </option>
              ))}
            </select>
          </FormField>

          {canReportDelays && values.type === "DELAY" && (
            <FormField name="delayDays" label="Delay (days)" required errors={errors.delayDays}>
              <input
                {...fieldProps("delayDays")}
                type="number"
                min={1}
                max={90}
                inputMode="numeric"
                value={values.delayDays}
                onChange={(event) => setField("delayDays", event.target.value)}
                className="app-input"
              />
            </FormField>
          )}

          {canReportDelays && values.type === "EQUIPMENT_BREAKDOWN" && (
            <FormField name="equipment" label="Equipment" required errors={errors.equipment}>
              <select
                {...fieldProps("equipment")}
                value={values.equipment}
                onChange={(event) => setField("equipment", event.target.value)}
                className="app-input"
              >
                <option value="" disabled>
                  Select equipment
                </option>
                {demoEquipment.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </FormField>
          )}
        </div>

        <FormField name="description" label="Description" required errors={errors.description}>
          <textarea
            {...fieldProps("description")}
            rows={3}
            maxLength={1000}
            value={values.description}
            onChange={(event) => setField("description", event.target.value)}
            className="app-input"
          />
        </FormField>

        <div className="app-form-actions">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setValues(emptyForm);
              setErrors({});
            }}
          >
            Clear
          </Button>
          <Button type="submit" disabled={tasks.length === 0}>
            {canReportDelays ? "Submit Issue" : "Send to Supervisor"}
          </Button>
        </div>
      </form>

      <section className="space-y-4">
        <h2 className="app-section-title">
          {canReportDelays ? "Issues on Your Tasks" : "My Recent Issues"}
        </h2>

        <FilterBar
          resultText={`Showing ${filtered.length} of ${issues.length} issues`}
          canReset={typeFilter !== "ALL" || statusFilter !== "ALL"}
          onReset={() => {
            setTypeFilter("ALL");
            setStatusFilter("ALL");
          }}
        >
          <div className="min-w-0 space-y-2">
            <label htmlFor="issue-type-filter" className="app-label">
              Type
            </label>
            <select
              id="issue-type-filter"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value as SiteIssueType | "ALL")}
              className="app-input"
            >
              <option value="ALL">All types</option>
              {siteIssueTypes.map((type) => (
                <option key={type} value={type}>
                  {siteIssueTypeLabels[type]}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0 space-y-2">
            <label htmlFor="issue-status-filter" className="app-label">
              Status
            </label>
            <select
              id="issue-status-filter"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as "ALL" | "OPEN" | "RESOLVED")
              }
              className="app-input"
            >
              <option value="ALL">All statuses</option>
              <option value="OPEN">Open</option>
              <option value="RESOLVED">Resolved</option>
            </select>
          </div>
        </FilterBar>

        {filtered.length === 0 ? (
          <EmptyState title="No matching issues" description="Try another type or status." />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:hidden">
              {filtered.map((issue) => (
                <Card key={issue.id} className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-semibold">{siteIssueTypeLabels[issue.type]}</h3>
                    <StatusText
                      label={siteIssueStatusLabels[issue.status]}
                      colorClass={siteIssueStatusColors[issue.status]}
                    />
                  </div>
                  <p className="text-sm text-muted">
                    {formatDate(issue.reportedAt)} · {issue.taskName}
                  </p>
                  <p className="break-words text-sm">{issue.description}</p>
                </Card>
              ))}
            </div>

            <Card className="hidden desktop:block">
              <div className="overflow-x-auto">
                <table className="app-table w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th scope="col" className="p-3">Date</th>
                      <th scope="col" className="p-3">Type</th>
                      <th scope="col" className="p-3">Task</th>
                      <th scope="col" className="p-3">Description</th>
                      <th scope="col" className="p-3">Reported by</th>
                      <th scope="col" className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((issue) => (
                      <tr key={issue.id} className="border-b border-border last:border-b-0">
                        <td className="whitespace-nowrap p-3">{formatDate(issue.reportedAt)}</td>
                        <td className="p-3">
                          {siteIssueTypeLabels[issue.type]}
                          {issue.delayDays !== null && (
                            <span className="block text-xs text-muted">{issue.delayDays} days</span>
                          )}
                        </td>
                        <td className="p-3">
                          {issue.taskName}
                          {issue.equipmentName && (
                            <span className="block text-xs text-muted">{issue.equipmentName}</span>
                          )}
                        </td>
                        <td className="p-3">{issue.description}</td>
                        <td className="p-3">{issue.reportedByName}</td>
                        <td className="p-3">
                          <StatusText
                            label={siteIssueStatusLabels[issue.status]}
                            colorClass={siteIssueStatusColors[issue.status]}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}
      </section>
    </div>
  );
}
