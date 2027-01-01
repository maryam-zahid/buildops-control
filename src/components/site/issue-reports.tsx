"use client";

import { useActionState, useMemo, useState } from "react";

import {
  reportSiteIssueAction,
  resolveSiteIssueAction,
} from "@/actions/site-issue.actions";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import FilterBar from "@/components/ui/filter-bar";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";
import StatusText from "@/components/ui/status-text";
import { useFormFields } from "@/hooks/use-form-fields";

import { formatDate } from "@/constants/project";

import {
  siteIssueTypes,
  type IssueTaskOption,
  type SiteIssueItem,
  type SiteIssueStatus,
  type SiteIssueType,
} from "@/types/site-issue.types";
import type { ActionState } from "@/types/action.types";

/* ========================================
   SITE ISSUE REPORTS (Module 3, LIVE)
   Worker: reports on an assigned task. Site Supervisor: reports on a
   supervised task and resolves issues on it. Project Manager: sees all
   project issues on Site Reports and can resolve them.
======================================== */

export const siteIssueTypeLabels: Record<SiteIssueType, string> = {
  DELAY: "Delay",
  EQUIPMENT_BREAKDOWN: "Equipment breakdown",
  SHORTAGE: "Material shortage",
  OTHER: "Other",
};

const statusLabels: Record<SiteIssueStatus, string> = {
  OPEN: "Open",
  RESOLVED: "Resolved",
};

const statusColors: Record<SiteIssueStatus, string> = {
  OPEN: "text-warning",
  RESOLVED: "text-success",
};

const initialState: ActionState = { success: false, message: "" };

/* ---------- Report form ---------- */

function IssueReportForm({ tasks }: { tasks: IssueTaskOption[] }) {
  const [state, formAction, pending] = useActionState(reportSiteIssueAction, initialState);

  const emptyValues = {
    type: "",
    taskId: "",
    equipmentName: "",
    equipmentId: "",
    estimatedDelayDays: "",
    description: "",
  };

  const { values, bind, reset } = useFormFields(emptyValues, state);
  const [handledState, setHandledState] = useState(state);

  if (state !== handledState) {
    setHandledState(state);

    if (state.success) {
      reset();
    }
  }

  const errors = state.errors ?? {};
  const taskEquipment = tasks.find((task) => task.id === values.taskId)?.equipment ?? [];
  // Default to the first allocated machine; "OTHER" means a machine outside the register.
  const equipmentChoice = taskEquipment.some((item) => item.id === values.equipmentId)
    ? values.equipmentId
    : values.equipmentId === "OTHER"
      ? "OTHER"
      : (taskEquipment[0]?.id ?? "OTHER");
  const equipmentId = equipmentChoice === "OTHER" ? "" : equipmentChoice;

  return (
    <form action={formAction} className="app-card max-w-4xl space-y-6" aria-busy={pending}>
      <CardHeader
        title="Report an Issue"
        description="Saved straight away. The task's supervisor and the Project Manager see it, and a delay report (Module 9) can link to it later."
      />

      <FormMessage state={state} />

      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <div className="app-form-grid">
          <FormField name="type" label="Issue type" required errors={errors.type}>
            <select required className="app-input" {...bind("type")}>
              <option value="" disabled>
                Select issue type
              </option>
              {siteIssueTypes.map((type) => (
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
            <select required className="app-input" {...bind("taskId")}>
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

          {values.type === "DELAY" && (
            <FormField
              name="estimatedDelayDays"
              label="Expected delay (days)"
              required
              errors={errors.estimatedDelayDays}
            >
              <input
                type="number"
                min={1}
                max={90}
                inputMode="numeric"
                required
                className="app-input"
                {...bind("estimatedDelayDays")}
              />
            </FormField>
          )}

          {values.type === "EQUIPMENT_BREAKDOWN" && taskEquipment.length > 0 && (
            <FormField
              name="equipmentId"
              label="Equipment"
              required
              description="Machines allocated to this task. The chosen machine goes under repair in the Equipment Register."
              errors={errors.equipmentId}
            >
              <input type="hidden" name="equipmentId" value={equipmentId} />
              <select className="app-input" {...bind("equipmentId", true)} name={undefined} value={equipmentChoice}>
                {taskEquipment.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
                <option value="OTHER">Other equipment (not in the register)</option>
              </select>
            </FormField>
          )}

          {values.type === "EQUIPMENT_BREAKDOWN" && !equipmentId && (
            <FormField
              name="equipmentName"
              label={taskEquipment.length > 0 ? "Other equipment" : "Equipment"}
              required
              description="No register machine is allocated to this task. Name the equipment, e.g. Vibrator V-02."
              errors={errors.equipmentName}
            >
              <input type="text" maxLength={100} required className="app-input" {...bind("equipmentName", true)} />
            </FormField>
          )}
        </div>

        <FormField name="description" label="Description" required errors={errors.description}>
          <textarea rows={3} minLength={10} maxLength={1000} required className="app-input" {...bind("description")} />
        </FormField>
      </fieldset>

      <div className="app-form-actions">
        <Button type="submit" disabled={pending || tasks.length === 0}>
          {pending ? "Saving..." : "Report Issue"}
        </Button>
      </div>
    </form>
  );
}

/* ---------- Resolve form (inline) ---------- */

function ResolveIssueForm({ issue }: { issue: SiteIssueItem }) {
  const [state, formAction, pending] = useActionState(
    resolveSiteIssueAction.bind(null, issue.id),
    initialState
  );
  const [open, setOpen] = useState(false);
  const fieldId = `resolution-${issue.id}`;

  if (!open) {
    return (
      <Button size="small" variant="secondary" onClick={() => setOpen(true)}>
        Resolve
      </Button>
    );
  }

  return (
    <form action={formAction} className="space-y-3" aria-busy={pending}>
      <FormMessage state={state} />
      <FormField name={fieldId} label="How was it resolved?" required errors={state.errors?.resolutionNote}>
        <textarea
          id={fieldId}
          name="resolutionNote"
          rows={2}
          minLength={5}
          maxLength={500}
          required
          className="app-input"
        />
      </FormField>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="small" disabled={pending}>
          {pending ? "Saving..." : "Mark Resolved"}
        </Button>
        <Button type="button" size="small" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/* ---------- Issue list with filters ---------- */

export function IssueList({
  issues,
  title,
  showProject = false,
}: {
  issues: SiteIssueItem[];
  title: string;
  showProject?: boolean;
}) {
  const [typeFilter, setTypeFilter] = useState<SiteIssueType | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<SiteIssueStatus | "ALL">("ALL");

  const filtered = useMemo(
    () =>
      issues.filter(
        (issue) =>
          (typeFilter === "ALL" || issue.type === typeFilter) &&
          (statusFilter === "ALL" || issue.status === statusFilter)
      ),
    [issues, typeFilter, statusFilter]
  );

  return (
    <section className="space-y-4">
      <h2 className="app-section-title">{title}</h2>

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
            onChange={(event) => setStatusFilter(event.target.value as SiteIssueStatus | "ALL")}
            className="app-input"
          >
            <option value="ALL">All statuses</option>
            <option value="OPEN">Open</option>
            <option value="RESOLVED">Resolved</option>
          </select>
        </div>
      </FilterBar>

      {issues.length === 0 ? (
        <EmptyState title="No issues reported" description="Issues reported from site appear here." />
      ) : filtered.length === 0 ? (
        <EmptyState title="No matching issues" description="Try another type or status." />
      ) : (
        <div className="grid grid-cols-1 gap-4 desktop:grid-cols-2">
          {filtered.map((issue) => (
            <Card key={issue.id} id={`issue-${issue.id}`} className="scroll-mt-24 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-semibold">
                    {issue.code ? `${issue.code} · ` : ""}
                    {siteIssueTypeLabels[issue.type]}
                    {issue.delayDays !== null && ` · ${issue.delayDays} days`}
                  </h3>
                  <p className="text-sm text-muted">
                    {formatDate(issue.reportedAt)} · {issue.taskName}
                    {showProject && issue.projectName ? ` · ${issue.projectName}` : ""}
                  </p>
                </div>
                <StatusText label={statusLabels[issue.status]} colorClass={statusColors[issue.status]} />
              </div>

              {issue.equipmentName && (
                <p className="text-sm">
                  <span className="text-muted">Equipment: </span>
                  {issue.equipmentName}
                </p>
              )}

              <p className="whitespace-pre-line break-words text-sm">{issue.description}</p>
              <p className="text-xs text-muted">Reported by {issue.reportedByName}</p>

              {issue.status === "RESOLVED" && (
                <p className="rounded-lg bg-success/10 p-3 text-sm">
                  Resolved {issue.resolvedAt ? formatDate(issue.resolvedAt) : ""}
                  {issue.resolvedByName ? ` by ${issue.resolvedByName}` : ""}
                  {issue.resolutionNote ? `: ${issue.resolutionNote}` : ""}
                </p>
              )}

              {issue.canResolve && <ResolveIssueForm issue={issue} />}
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}

/* ---------- Site page (worker / supervisor) ---------- */

export default function IssueReports({
  issues,
  tasks,
  listTitle,
}: {
  issues: SiteIssueItem[];
  tasks: IssueTaskOption[];
  listTitle: string;
}) {
  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <IssueReportForm tasks={tasks} />
      <IssueList issues={issues} title={listTitle} showProject />
    </div>
  );
}
