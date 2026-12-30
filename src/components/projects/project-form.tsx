"use client";

import { useActionState } from "react";

import {
  createProjectAction,
  updateProjectAction,
} from "@/actions/project.actions";

import Button, { LinkButton } from "@/components/ui/button";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";
import { useFormFields } from "@/hooks/use-form-fields";

import {
  projectStatusOptions,
  projectTypeOptions,
} from "@/constants/project";

import type { ActionState } from "@/types/action.types";
import type { ProjectDetails, UserOption } from "@/types/project.types";

const initialState: ActionState = { success: false, message: "" };

type ProjectFormProps = {
  project?: ProjectDetails;
  clients: UserOption[];
  // Create mode only: active Project Manager accounts.
  managers?: UserOption[];
  // Only the administrator chooses or changes the client.
  canChangeClient: boolean;
};

export default function ProjectForm({
  project,
  clients,
  managers = [],
  canChangeClient,
}: ProjectFormProps) {
  const isEdit = Boolean(project);

  const action = project
    ? updateProjectAction.bind(null, project.id)
    : createProjectAction;

  const [state, formAction, pending] = useActionState(action, initialState);

  const { bind } = useFormFields(
    {
      name: project?.name ?? "",
      type: project?.type ?? "RESIDENTIAL",
      location: project?.location ?? "",
      floors: project ? String(project.floors) : "",
      coveredArea: project ? String(project.coveredArea) : "",
      units: project?.units ? String(project.units) : "",
      startDate: project?.startDate.slice(0, 10) ?? "",
      endDate: project?.endDate.slice(0, 10) ?? "",
      clientId: project?.clientId ?? "",
      managerId: "",
      status: project?.status ?? "PLANNING",
    },
    state
  );

  const errors = state.errors ?? {};

  return (
    <form action={formAction} className="app-card space-y-6" aria-busy={pending}>
      <FormMessage state={state} />

      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <legend className="app-section-title mb-4">Project Specification</legend>

        <div className="app-form-grid">
          <div className="tablet:col-span-2">
            <FormField name="name" label="Project Name" required errors={errors.name}>
              <input type="text" required minLength={3} maxLength={120} className="app-input" {...bind("name")} />
            </FormField>
          </div>

          <FormField name="type" label="Project Type" required errors={errors.type}>
            <select required className="app-input" {...bind("type")}>
              {projectTypeOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FormField>

          <FormField name="location" label="Location" required errors={errors.location}>
            <input type="text" required minLength={3} maxLength={200} className="app-input" {...bind("location")} />
          </FormField>

          <FormField name="floors" label="Number of Floors" required errors={errors.floors}>
            <input type="number" required min={1} max={200} step={1} className="app-input" {...bind("floors")} />
          </FormField>

          <FormField
            name="coveredArea"
            label="Covered Area (sq ft)"
            required
            errors={errors.coveredArea}
          >
            <input type="number" required min={1} step="any" className="app-input" {...bind("coveredArea")} />
          </FormField>

          <FormField
            name="units"
            label="Units"
            description="Optional number of residential or commercial units."
            errors={errors.units}
          >
            <input type="number" min={1} step={1} className="app-input" {...bind("units", true)} />
          </FormField>

          {!isEdit && (
            <FormField
              name="managerId"
              label="Project Manager"
              required
              description="The Project Manager is added to the project and manages its planning."
              errors={errors.managerId}
            >
              <select required className="app-input" {...bind("managerId", true)}>
                <option value="" disabled>
                  Select a Project Manager
                </option>
                {managers.map((manager) => (
                  <option key={manager.id} value={manager.id}>
                    {manager.name}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          {canChangeClient ? (
            <FormField
              name="clientId"
              label="Client"
              description="The selected client is added to the project automatically."
              errors={errors.clientId}
            >
              <select className="app-input" {...bind("clientId", true)}>
                <option value="">No client yet</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                  </option>
                ))}
              </select>
            </FormField>
          ) : (
            <div className="min-w-0 space-y-2">
              <p className="app-label">Client</p>
              <p className="text-sm font-medium">
                {project?.clientName ?? "Not assigned"}
              </p>
              <p className="app-description">
                Only the administrator can change the client.
              </p>
              <input type="hidden" name="clientId" value={project?.clientId ?? ""} />
            </div>
          )}
        </div>
      </fieldset>

      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <legend className="app-section-title mb-4">Schedule</legend>

        <div className="app-form-grid">
          <FormField
            name="startDate"
            label="Start Date"
            required
            description={isEdit ? "Changing the start date moves every planned task date." : undefined}
            errors={errors.startDate}
          >
            <input type="date" required className="app-input" {...bind("startDate", isEdit)} />
          </FormField>

          <FormField name="endDate" label="Planned End Date" required errors={errors.endDate}>
            <input type="date" required className="app-input" {...bind("endDate")} />
          </FormField>

          {isEdit && (
            <FormField name="status" label="Project Status" required description="The project becomes Active when the PM approves the plan on the Schedule page. Completed needs every task completed." errors={errors.status}>
              <select required className="app-input" {...bind("status")}>
                {projectStatusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </FormField>
          )}
        </div>
      </fieldset>

      <div className="app-form-actions">
        <LinkButton
          href={project ? `/dashboard/projects/${project.id}` : "/dashboard/projects"}
          variant="secondary"
        >
          Cancel
        </LinkButton>

        <Button type="submit" disabled={pending || (!isEdit && managers.length === 0)}>
          {pending
            ? "Saving..."
            : isEdit
              ? "Save Changes"
              : "Create Project"}
        </Button>
      </div>
    </form>
  );
}
