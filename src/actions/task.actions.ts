"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { toActionState } from "@/lib/action-errors";
import { formFields, formText } from "@/lib/form-data";

import {
  addDependency,
  assignWorker,
  createPhase,
  createTask,
  removeDependency,
  setTaskSupervisor,
  unassignWorker,
  updateTask,
} from "@/services/tasks.service";
import { approvePlan } from "@/services/schedule.service";

import type { ActionState } from "@/types/action.types";

const taskKeys = [
  "phaseId",
  "name",
  "floor",
  "zone",
  "priority",
  "durationDays",
  "plannedEffort",
  "plannedQuantity",
  "unit",
  "requiresHoldPoint",
  "drawingReference",
] as const;

// Any planning change can move dates across the whole project.

function revalidatePlan(projectId: string) {
  revalidatePath(`/dashboard/projects/${projectId}`, "layout");
  revalidatePath("/dashboard/site", "layout");
}

export async function createPhaseAction(
  projectId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await createPhase(projectId, { name: formText(formData, "name") });

    revalidatePlan(projectId);

    return { success: true, message: "Phase added." };
  } catch (error) {
    return toActionState(error, "Unable to add the phase.");
  }
}

export async function createTaskAction(
  projectId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  let taskId: string;

  try {
    const task = await createTask(projectId, formFields(formData, taskKeys));
    taskId = task.id;
  } catch (error) {
    return toActionState(error, "Unable to create the task.");
  }

  revalidatePlan(projectId);

  redirect(`/dashboard/projects/${projectId}/tasks/${taskId}`);
}

export async function updateTaskAction(
  projectId: string,
  taskId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const result = await updateTask(
      projectId,
      taskId,
      formFields(formData, taskKeys)
    );

    revalidatePlan(projectId);

    return {
      success: true,
      message: result.changed
        ? "Task updated and schedule recalculated."
        : "No changes were made.",
    };
  } catch (error) {
    return toActionState(error, "Unable to update the task.");
  }
}

export async function addDependencyAction(
  projectId: string,
  taskId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const result = await addDependency(projectId, {
      taskId,
      predecessorId: formText(formData, "predecessorId"),
    });

    revalidatePlan(projectId);

    return {
      success: true,
      message: result.changed
        ? "Dependency added and schedule recalculated."
        : "This dependency already exists.",
    };
  } catch (error) {
    return toActionState(error, "Unable to add the dependency.");
  }
}

export async function removeDependencyAction(
  projectId: string,
  dependencyId: string
): Promise<ActionState> {
  try {
    await removeDependency(projectId, dependencyId);

    revalidatePlan(projectId);

    return { success: true, message: "Dependency removed." };
  } catch (error) {
    return toActionState(error, "Unable to remove the dependency.");
  }
}

export async function setTaskSupervisorAction(
  projectId: string,
  taskId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const result = await setTaskSupervisor(projectId, {
      taskId,
      supervisorId: formText(formData, "supervisorId"),
    });

    revalidatePlan(projectId);

    return {
      success: true,
      message: result.changed ? "Supervisor updated." : "No changes were made.",
    };
  } catch (error) {
    return toActionState(error, "Unable to update the supervisor.");
  }
}

export async function assignWorkerAction(
  projectId: string,
  taskId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const result = await assignWorker(projectId, {
      taskId,
      workerId: formText(formData, "workerId"),
    });

    revalidatePlan(projectId);

    return {
      success: true,
      message: result.changed
        ? "Worker assigned."
        : "This worker is already assigned.",
    };
  } catch (error) {
    return toActionState(error, "Unable to assign the worker.");
  }
}

export async function unassignWorkerAction(
  projectId: string,
  assignmentId: string
): Promise<ActionState> {
  try {
    await unassignWorker(projectId, assignmentId);

    revalidatePlan(projectId);

    return { success: true, message: "Worker removed from the task." };
  } catch (error) {
    return toActionState(error, "Unable to remove the worker.");
  }
}

export async function approvePlanAction(
  projectId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const result = await approvePlan(projectId, {
      reason: formText(formData, "reason"),
    });

    revalidatePlan(projectId);
    revalidatePath("/dashboard", "layout");

    return {
      success: true,
      message:
        result.version === 1
          ? result.status === "ACTIVE"
            ? "Plan approved. Baseline v1 is set and the project is now active."
            : "Plan approved and schedule baseline v1 is set. The project becomes active when the Client approves and locks the BOQ (cost baseline)."
          : `Baseline v${result.version} is set.`,
    };
  } catch (error) {
    return toActionState(error, "Unable to approve the plan.");
  }
}
