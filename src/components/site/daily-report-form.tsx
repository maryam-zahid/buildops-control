"use client";

import { useActionState } from "react";

import { saveDailyReportAction } from "@/actions/progress.actions";

import Button from "@/components/ui/button";
import { CardHeader } from "@/components/ui/card";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";
import { useFormFields } from "@/hooks/use-form-fields";

import type { ActionState } from "@/types/action.types";

const initialState: ActionState = { success: false, message: "" };

function todayInPakistan() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
}

export default function DailyReportForm({
  projects,
}: {
  projects: { id: string; name: string }[];
}) {
  const [state, formAction, pending] = useActionState(saveDailyReportAction, initialState);

  const { bind } = useFormFields(
    {
      projectId: projects[0]?.id ?? "",
      reportDate: todayInPakistan(),
      manpowerCount: "",
      materialNote: "",
      equipmentNote: "",
      issues: "",
      workPerformed: "",
      weather: "",
      remarks: "",
    },
    state
  );

  const errors = state.errors ?? {};

  return (
    <form action={formAction} className="app-card space-y-6" aria-busy={pending}>
      <CardHeader
        title="Submit Daily Site Report"
        description="One report per project per day. Submitting again for the same date updates it."
      />

      <FormMessage state={state} />

      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <div className="app-form-grid">
          <FormField name="projectId" label="Project" required errors={errors.projectId}>
            <select required className="app-input" {...bind("projectId")}>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </FormField>

          <FormField name="reportDate" label="Report Date" required errors={errors.reportDate}>
            <input type="date" required max={todayInPakistan()} className="app-input" {...bind("reportDate")} />
          </FormField>

          <FormField
            name="manpowerCount"
            label="Manpower on Site"
            required
            description="Number of workers present today."
            errors={errors.manpowerCount}
          >
            <input type="number" required min={0} step={1} className="app-input" {...bind("manpowerCount", true)} />
          </FormField>
        </div>

        <FormField
          name="workPerformed"
          label="Work Performed"
          description="Short summary, e.g. footing steel grid A–C, sleeves layout."
          errors={errors.workPerformed}
        >
          <textarea rows={2} maxLength={1000} className="app-input" {...bind("workPerformed")} />
        </FormField>

        <FormField name="materialNote" label="Material Usage" errors={errors.materialNote}>
          <textarea rows={2} maxLength={1000} className="app-input" {...bind("materialNote")} />
        </FormField>

        <FormField name="equipmentNote" label="Equipment Usage" errors={errors.equipmentNote}>
          <textarea rows={2} maxLength={1000} className="app-input" {...bind("equipmentNote")} />
        </FormField>

        <FormField name="issues" label="Issues and Delays" errors={errors.issues}>
          <textarea rows={2} maxLength={1000} className="app-input" {...bind("issues")} />
        </FormField>

        <div className="app-form-grid">
          <FormField name="weather" label="Weather" description="e.g. fog, work stopped 2 hours." errors={errors.weather}>
            <input type="text" maxLength={200} className="app-input" {...bind("weather")} />
          </FormField>
        </div>

        <FormField name="remarks" label="Supervisor Remarks" errors={errors.remarks}>
          <textarea rows={2} maxLength={1000} className="app-input" {...bind("remarks")} />
        </FormField>
      </fieldset>

      <div className="app-form-actions">
        <Button type="submit" disabled={pending || projects.length === 0}>
          {pending ? "Saving..." : "Save Daily Report"}
        </Button>
      </div>
    </form>
  );
}
