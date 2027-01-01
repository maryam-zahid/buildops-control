"use server";

import { revalidatePath } from "next/cache";

import { toActionState } from "@/lib/action-errors";
import { formFields } from "@/lib/form-data";

import { createMaterial, setMaterialActive, updateMaterial } from "@/services/materials.service";

import type { ActionState } from "@/types/action.types";

const fields = ["name", "unit", "category"] as const;

function revalidateMaterials() {
  revalidatePath("/dashboard/procurement/materials");
  revalidatePath("/dashboard/procurement/suppliers", "layout");
}

export async function saveMaterialAction(
  materialId: string | null,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const material = materialId
      ? await updateMaterial(materialId, formFields(formData, fields))
      : await createMaterial(formFields(formData, fields));

    revalidateMaterials();

    return {
      success: true,
      message: materialId ? `${material.code} ${material.name} updated.` : `${material.code} ${material.name} added to the catalogue.`,
    };
  } catch (error) {
    return toActionState(error, "Unable to save the material.");
  }
}

export async function setMaterialActiveAction(materialId: string, isActive: boolean): Promise<ActionState> {
  try {
    const material = await setMaterialActive(materialId, isActive);

    revalidateMaterials();

    return {
      success: true,
      message: `${material.name} is now ${isActive ? "active" : "inactive"}.`,
    };
  } catch (error) {
    return toActionState(error, "Unable to change the material.");
  }
}
