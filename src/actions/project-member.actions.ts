"use server";

import { revalidatePath } from "next/cache";

import { toActionState } from "@/lib/action-errors";
import { formText } from "@/lib/form-data";

import {
  addProjectMember,
  assignProjectManager,
  removeProjectMember,
} from "@/services/project-members.service";

import type { ActionState } from "@/types/action.types";

/* Both membership screens show the same data, so both are refreshed. */

function revalidateProjectAccess(projectId: string) {
  revalidatePath("/dashboard/admin/projects");
  revalidatePath(`/dashboard/admin/projects/${projectId}/members`);
  revalidatePath("/dashboard/projects");
  revalidatePath(`/dashboard/projects/${projectId}`, "layout");
}

export async function addProjectMemberAction(
  projectId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const result = await addProjectMember({
      projectId,
      userId: formText(formData, "userId"),
    });

    revalidateProjectAccess(projectId);

    return {
      success: true,
      message: result.changed
        ? "User assigned to the project."
        : "This user is already a project member.",
    };
  } catch (error) {
    return toActionState(error, "Unable to assign the user to this project.");
  }
}

export async function removeProjectMemberAction(
  projectId: string,
  userId: string
): Promise<ActionState> {
  try {
    await removeProjectMember({ projectId, userId });

    revalidateProjectAccess(projectId);

    return { success: true, message: "User removed from the project." };
  } catch (error) {
    return toActionState(error, "Unable to remove the user from this project.");
  }
}

export async function assignProjectManagerAction(
  projectId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const result = await assignProjectManager({
      projectId,
      managerId: formText(formData, "managerId"),
    });

    revalidateProjectAccess(projectId);

    return {
      success: true,
      message: result.changed
        ? "Project Manager assigned."
        : "This user is already the Project Manager.",
    };
  } catch (error) {
    return toActionState(error, "Unable to assign the Project Manager.");
  }
}
