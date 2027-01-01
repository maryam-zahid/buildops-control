/* ========================================
   EQUIPMENT RULES (Module 4, LIVE)
   Pure functions shared by the equipment service and its tests.

   Status:
   - UNDER_REPAIR while a breakdown is open (set on breakdown, cleared
     when the Procurement Officer marks it repaired).
   - otherwise IN_USE while the machine has at least one open
     (unreleased) task allocation, else AVAILABLE.
======================================== */

export type EquipmentStatusValue = "AVAILABLE" | "IN_USE" | "UNDER_REPAIR";

export type EquipmentRecordAction = "BREAKDOWN" | "REPAIRED";

export type OpenAllocation = { fromDate: string; toDate: string; taskName: string };

export function equipmentStatusFor(underRepair: boolean, openAllocations: number): EquipmentStatusValue {
  if (underRepair) return "UNDER_REPAIR";
  return openAllocations > 0 ? "IN_USE" : "AVAILABLE";
}

export function equipmentActionError(status: EquipmentStatusValue, action: EquipmentRecordAction): string | null {
  if (action === "BREAKDOWN" && status === "UNDER_REPAIR") {
    return "This equipment is already under repair.";
  }

  if (action === "REPAIRED" && status !== "UNDER_REPAIR") {
    return "Only equipment under repair can be marked repaired.";
  }

  return null;
}

export function rentError(ownership: "OWNED" | "RENTED", dailyRent: number | null): string | null {
  if (ownership === "RENTED" && (dailyRent === null || dailyRent <= 0)) {
    return "Enter the daily rent for rented equipment.";
  }

  return null;
}

/* Date ranges are inclusive YYYY-MM-DD strings. */
export function rangesOverlap(a: { fromDate: string; toDate: string }, b: { fromDate: string; toDate: string }) {
  return a.fromDate <= b.toDate && b.fromDate <= a.toDate;
}

export function allocationErrors(input: {
  status: EquipmentStatusValue;
  fromDate: string;
  toDate: string;
  openAllocations: readonly OpenAllocation[];
}): Record<string, string> {
  const errors: Record<string, string> = {};

  if (input.status === "UNDER_REPAIR") {
    errors.equipmentId = "This equipment is under repair and cannot be allocated.";
  }

  if (input.toDate < input.fromDate) {
    errors.toDate = "The end date cannot be before the start date.";
  } else {
    const clash = input.openAllocations.find((allocation) => rangesOverlap(allocation, input));

    if (clash) {
      errors.fromDate = `This equipment is busy from ${clash.fromDate} to ${clash.toDate}.`;
    }
  }

  return errors;
}

export function taskAllocationError(projectStatus: string, taskStatus: string): string | null {
  if (projectStatus === "COMPLETED") {
    return "This project is completed, so equipment can no longer be allocated.";
  }

  if (taskStatus === "COMPLETED") {
    return "This task is completed, so equipment can no longer be allocated to it.";
  }

  return null;
}
