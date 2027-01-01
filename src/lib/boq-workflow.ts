/* ========================================
   BOQ WORKFLOW RULES (Module 5, LIVE)
   Pure functions shared by the BOQ services and their tests.

   DRAFT --PM submits--> SUBMITTED --Client approves--> LOCKED (cost baseline)
                              \\--Client asks for changes--> DRAFT
   After locking, approved budget changes add a new LOCKED version and
   the previous one becomes ARCHIVED.
======================================== */

import { isMissingRate, type BoqItemInput } from "@/lib/boq";

export type BoqStatusValue = "DRAFT" | "SUBMITTED" | "LOCKED" | "ARCHIVED";

export function boqEditError(versionStatus: BoqStatusValue | null, projectStatus: string): string | null {
  if (projectStatus === "COMPLETED") {
    return "This project is completed, so its BOQ can no longer be changed.";
  }

  if (versionStatus === "SUBMITTED") {
    return "The BOQ is waiting for the Client's approval and cannot be edited.";
  }

  if (versionStatus === "LOCKED" || versionStatus === "ARCHIVED") {
    return "The BOQ is locked. Changes after locking go through a budget change request.";
  }

  return null;
}

export type SubmitItem = Pick<BoqItemInput, "isLumpSum" | "rateLines" | "labourRate" | "otherRate"> & {
  code: string;
  total: number;
};

export function boqSubmitProblems(items: readonly SubmitItem[]): string[] {
  if (items.length === 0) {
    return ["Add at least one BOQ item before submitting."];
  }

  const problems: string[] = [];
  const missing = items.filter((item) => isMissingRate(item)).map((item) => item.code);
  const zero = items.filter((item) => !isMissingRate(item) && item.total <= 0).map((item) => item.code);

  if (missing.length > 0) {
    problems.push(`These items have no rate yet: ${missing.join(", ")}.`);
  }

  if (zero.length > 0) {
    problems.push(`These items have no cost: ${zero.join(", ")}.`);
  }

  return problems;
}

export function clientDecisionError(versionStatus: BoqStatusValue | null): string | null {
  return versionStatus === "SUBMITTED" ? null : "There is no BOQ waiting for approval.";
}

/* A project becomes active only when both baselines are approved. */
export function activationMissing(input: { scheduleApproved: boolean; costLocked: boolean }): string[] {
  const missing: string[] = [];

  if (!input.scheduleApproved) missing.push("schedule baseline (plan approval)");
  if (!input.costLocked) missing.push("cost baseline (BOQ approved and locked by the Client)");

  return missing;
}
