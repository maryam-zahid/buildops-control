"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { toActionState } from "@/lib/action-errors";
import { formFields } from "@/lib/form-data";

import {
  createProject,
  saveRequirement,
  updateProject,
} from "@/services/projects.service";

import type { ActionState } from "@/types/action.types";

const projectKeys = [
  "name",
  "type",
  "location",
  "floors",
  "coveredArea",
  "units",
  "startDate",
  "endDate",
  "clientId",
] as const;

export async function createProjectAction(
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  let projectId: string;

  try {
    const project = await createProject(
      formFields(formData, [...projectKeys, "managerId"])
    );
    projectId = project.id;
  } catch (error) {
    return toActionState(error, "Unable to create the project.");
  }

  revalidatePath("/dashboard/projects");
  revalidatePath("/dashboard/admin/projects");

  redirect(`/dashboard/projects/${projectId}`);
}

export async function updateProjectAction(
  projectId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const result = await updateProject(
      projectId,
      formFields(formData, [...projectKeys, "status"])
    );

    revalidatePath("/dashboard/projects");
    revalidatePath(`/dashboard/projects/${projectId}`, "layout");

    return {
      success: true,
      message: result.changed
        ? "Project updated successfully."
        : "No changes were made.",
    };
  } catch (error) {
    return toActionState(error, "Unable to update the project.");
  }
}

export async function saveRequirementAction(
  projectId: string,
  requirementId: string | null,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const result = await saveRequirement(
      projectId,
      requirementId,
      formFields(formData, ["room", "length", "width", "specification"])
    );

    revalidatePath(`/dashboard/projects/${projectId}/requirements`);

    return {
      success: true,
      message: !result.changed
        ? "No changes were made."
        : requirementId
          ? "Requirement updated as a new revision."
          : "Requirement added.",
    };
  } catch (error) {
    return toActionState(error, "Unable to save the requirement.");
  }
}
