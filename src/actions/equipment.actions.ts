"use server";

import { revalidatePath } from "next/cache";

import { toActionState } from "@/lib/action-errors";
import { formFields } from "@/lib/form-data";

import {
  allocateEquipment,
  createEquipment,
  markEquipmentRepaired,
  recordEquipmentBreakdown,
  releaseEquipmentAllocation,
  setEquipmentActive,
  updateEquipment,
} from "@/services/equipment.service";

import type { ActionState } from "@/types/action.types";

function revalidateEquipment() {
  revalidatePath("/dashboard/procurement/equipment", "layout");
  revalidatePath("/dashboard/projects", "layout");
  revalidatePath("/dashboard/site/issues");
}

export async function saveEquipmentAction(
  equipmentId: string | null,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const input = formFields(formData, ["name", "ownership", "dailyRent"]);
    const equipment = equipmentId ? await updateEquipment(equipmentId, input) : await createEquipment(input);

    revalidateEquipment();

    return {
      success: true,
      message: equipmentId ? `${equipment.code} ${equipment.name} updated.` : `${equipment.code} ${equipment.name} added to the register.`,
    };
  } catch (error) {
    return toActionState(error, "Unable to save the equipment.");
  }
}

export async function setEquipmentActiveAction(equipmentId: string, isActive: boolean): Promise<ActionState> {
  try {
    const equipment = await setEquipmentActive(equipmentId, isActive);

    revalidateEquipment();

    return { success: true, message: `${equipment.code} is now ${isActive ? "in service" : "retired"}.` };
  } catch (error) {
    return toActionState(error, "Unable to change the equipment.");
  }
}

export async function recordEquipmentBreakdownAction(
  equipmentId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const result = await recordEquipmentBreakdown(equipmentId, formFields(formData, ["note"]));

    revalidateEquipment();

    return { success: true, message: `${result.code} ${result.name} is now under repair.` };
  } catch (error) {
    return toActionState(error, "Unable to record the breakdown.");
  }
}

export async function markEquipmentRepairedAction(
  equipmentId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const result = await markEquipmentRepaired(equipmentId, formFields(formData, ["note"]));

    revalidateEquipment();

    return {
      success: true,
      message: `${result.code} ${result.name} is repaired and ${result.status === "IN_USE" ? "back in use" : "available"}.`,
    };
  } catch (error) {
    return toActionState(error, "Unable to mark the equipment repaired.");
  }
}

export async function allocateEquipmentAction(
  projectId: string,
  taskId: string,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const result = await allocateEquipment(projectId, taskId, formFields(formData, ["equipmentId", "fromDate", "toDate"]));

    revalidateEquipment();

    return { success: true, message: `${result.code} ${result.name} allocated to ${result.taskName}.` };
  } catch (error) {
    return toActionState(error, "Unable to allocate the equipment.");
  }
}

export async function releaseEquipmentAction(projectId: string, allocationId: string): Promise<ActionState> {
  try {
    const result = await releaseEquipmentAllocation(projectId, allocationId);

    revalidateEquipment();

    return { success: true, message: `${result.code} released from ${result.taskName}.` };
  } catch (error) {
    return toActionState(error, "Unable to release the equipment.");
  }
}
