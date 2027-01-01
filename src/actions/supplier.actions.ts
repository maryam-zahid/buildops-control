"use server";

import { revalidatePath } from "next/cache";

import { toActionState } from "@/lib/action-errors";
import { formFields } from "@/lib/form-data";

import { createSupplier, setSupplierActive, updateSupplier } from "@/services/suppliers.service";

import type { ActionState } from "@/types/action.types";

function supplierInput(formData: FormData) {
  return {
    ...formFields(formData, ["name", "category", "city", "contactName", "phone"]),
    materialIds: formData.getAll("materialIds").filter((value): value is string => typeof value === "string"),
  };
}

function revalidateSuppliers() {
  revalidatePath("/dashboard/procurement/suppliers", "layout");
}

export async function saveSupplierAction(
  supplierId: string | null,
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const supplier = supplierId
      ? await updateSupplier(supplierId, supplierInput(formData))
      : await createSupplier(supplierInput(formData));

    revalidateSuppliers();

    return {
      success: true,
      message: supplierId ? `${supplier.code} ${supplier.name} updated.` : `${supplier.code} ${supplier.name} added to the supplier register.`,
    };
  } catch (error) {
    return toActionState(error, "Unable to save the supplier.");
  }
}

export async function setSupplierActiveAction(supplierId: string, isActive: boolean): Promise<ActionState> {
  try {
    const supplier = await setSupplierActive(supplierId, isActive);

    revalidateSuppliers();

    return {
      success: true,
      message: `${supplier.name} is now ${isActive ? "active" : "inactive"}.`,
    };
  } catch (error) {
    return toActionState(error, "Unable to change the supplier.");
  }
}
