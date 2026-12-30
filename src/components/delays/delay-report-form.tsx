"use client";

import { useActionState, useState } from "react";

import { reportDelayAction } from "@/actions/delay.actions";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";
import StatusText from "@/components/ui/status-text";

import { formatDate } from "@/constants/project";
import { delayStatusColors, delayStatusLabels } from "@/constants/delay";
import { delayCauseLabels, delayCauseTypes, type DelayCauseTypeValue } from "@/lib/delay-rules";

import type { ActionState } from "@/types/action.types";
import type { DelayReportTaskOption, MyDelayReportItem } from "@/types/delay.types";

/* ========================================
   REPORT DELAY (Module 9, LIVE) — worker, site supervisor and project manager
   Choosing a task shows causes suggested from its live readiness
   (incomplete predecessor, failed inspection, missing team, open site
   issue). Ticked causes are saved as links for the PM to review.
======================================== */

const initialState: ActionState = { success: false, message: "" };

/* initialTaskId: a task chosen from a readiness suggestion; its readiness
   causes are ticked and the first one becomes the main cause. */
export function DelayReportForm({ tasks, initialTaskId }: { tasks: DelayReportTaskOption[]; initialTaskId?: string }) {
  const [state, formAction, pending] = useActionState(reportDelayAction, initialState);
  const initialTask = tasks.find((item) => item.id === initialTaskId);
  const [taskId, setTaskId] = useState(initialTask?.id ?? "");
  const [causeType, setCauseType] = useState<DelayCauseTypeValue | "">(initialTask?.suggestions[0]?.causeType ?? "");
  const [selected, setSelected] = useState<string[]>(initialTask?.suggestions.map((item) => item.key) ?? []);
  const [formKey, setFormKey] = useState(0);
  const [handledState, setHandledState] = useState(state);

  if (state !== handledState) {
    setHandledState(state);

    if (state.success) {
      setTaskId("");
      setCauseType("");
      setSelected([]);
      setFormKey((key) => key + 1);
    }
  }

  const task = tasks.find((item) => item.id === taskId);
  const errors = state.errors ?? {};

  return (
    <form key={formKey} id="report-delay" action={formAction} className="app-card max-w-4xl space-y-6" aria-busy={pending}>
      <CardHeader
        title="Report a Delay"
        description="Saved straight away for the Project Manager. Tick the records that explain the delay; the system suggests them from the task's readiness."
      />

      <FormMessage state={state} />

      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <div className="app-form-grid">
          <FormField name="delay-task" label="Task" required errors={errors.taskId}>
            <select
              id="delay-task"
              name="taskId"
              required
              value={taskId}
              onChange={(event) => {
                setTaskId(event.target.value);
                const next = tasks.find((item) => item.id === event.target.value);
                setSelected(next?.suggestions.map((item) => item.key) ?? []);
                setCauseType(next?.suggestions[0]?.causeType ?? "");
              }}
              className="app-input"
            >
              <option value="" disabled>
                Select task
              </option>
              {tasks.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.projectName}
                </option>
              ))}
            </select>
          </FormField>

          <FormField name="delay-cause" label="Main cause" required errors={errors.causeType}>
            <select
              id="delay-cause"
              name="causeType"
              required
              value={causeType}
              onChange={(event) => setCauseType(event.target.value as DelayCauseTypeValue)}
              className="app-input"
            >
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

          <FormField name="delay-days" label="Expected delay (days)" required errors={errors.estimatedDays}>
            <input id="delay-days" name="estimatedDays" type="number" min={0} max={90} inputMode="numeric" required className="app-input" />
          </FormField>

          {task && task.openIssues.length > 0 && (
            <FormField name="delay-issue" label="Related site issue" description="Optional. The issue is linked as evidence." errors={errors.siteIssueId}>
              <select id="delay-issue" name="siteIssueId" defaultValue="" className="app-input">
                <option value="">None</option>
                {task.openIssues.map((issue) => (
                  <option key={issue.id} value={issue.id}>
                    {issue.code} · {issue.description.slice(0, 60)}
                  </option>
                ))}
              </select>
            </FormField>
          )}
        </div>

        {task && (
          <fieldset className="space-y-2">
            <legend className="app-label">Suggested causes from readiness</legend>
            {task.suggestions.length === 0 ? (
              <p className="text-sm text-muted">
                Readiness shows no blocker on this task right now. The delay is saved without links; the Project Manager can add them later.
              </p>
            ) : (
              <ul className="space-y-2">
                {task.suggestions.map((item) => (
                  <li key={item.key}>
                    <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-border p-3 text-sm hover:bg-surface-hover">
                      <input
                        type="checkbox"
                        name="suggestionKeys"
                        value={item.key}
                        checked={selected.includes(item.key)}
                        onChange={(event) =>
                          setSelected((current) =>
                            event.target.checked ? [...current, item.key] : current.filter((key) => key !== item.key)
                          )
                        }
                        className="mt-1"
                      />
                      <span className="min-w-0">
                        <span className="font-semibold">{delayCauseLabels[item.causeType]}</span>
                        <span className="text-muted"> · </span>
                        <span className="break-words">
                          {item.label}: {item.detail}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            {errors.suggestionKeys && <p className="text-sm text-danger">{errors.suggestionKeys.join(" ")}</p>}
          </fieldset>
        )}

        <FormField name="delay-description" label="What happened" required errors={errors.description}>
          <textarea id="delay-description" name="description" rows={3} minLength={10} maxLength={1000} required className="app-input" />
        </FormField>

        <FormField
          name="delay-photos"
          label="Photos"
          description="Optional. Up to 3 JPG, PNG or WEBP images, 3 MB each."
          errors={errors.photos}
        >
          <input id="delay-photos" name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple className="app-input" />
        </FormField>
      </fieldset>

      <div className="app-form-actions">
        <Button type="submit" disabled={pending || tasks.length === 0}>
          {pending ? "Saving..." : "Report Delay"}
        </Button>
      </div>
    </form>
  );
}

export function MyDelayReports({ delays }: { delays: MyDelayReportItem[] }) {
  return (
    <section className="space-y-4">
      <h2 className="app-section-title">Delay Reports</h2>
      {delays.length === 0 ? (
        <EmptyState title="No delays reported" description="Delays you report, or delays on tasks you supervise, appear here." />
      ) : (
        <div className="grid grid-cols-1 gap-4 desktop:grid-cols-2">
          {delays.map((delay) => (
            <Card key={delay.id} className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-semibold">
                    {delay.code} · {delayCauseLabels[delay.causeType]} · {delay.estimatedDays} days
                  </h3>
                  <p className="text-sm text-muted">
                    {formatDate(delay.reportedAt)} · {delay.taskName} · {delay.projectName}
                  </p>
                </div>
                <StatusText label={delayStatusLabels[delay.status]} colorClass={delayStatusColors[delay.status]} />
              </div>
              <p className="whitespace-pre-line break-words text-sm">{delay.description}</p>
              <p className="text-xs text-muted">
                Reported by {delay.reportedByName} · {delay.linkCount} linked record{delay.linkCount === 1 ? "" : "s"}
              </p>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
