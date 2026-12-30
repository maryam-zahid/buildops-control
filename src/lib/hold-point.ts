/* ========================================
   HOLD-POINT INSPECTION RULES (G5)
   Pure functions: no database or framework imports,
   so they can be tested with node:test.

   Verified progress and inspection approval are separate:
   - progress (quantity, %) changes only through supervisor verification;
   - the inspection decides only whether a 100% task may be COMPLETED.

   Without a hold point:  100% verified -> COMPLETED (unchanged behaviour).
   With a hold point:     100% verified -> AWAITING_INSPECTION
                          PASS -> COMPLETED (actual finish = inspection day)
                          FAIL -> IN_PROGRESS (reason required); the work is
                                  corrected on site and re-inspected. No new
                                  quantity can be added, because progress is
                                  already 100%.
======================================== */

export type TaskStatusValue =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "AWAITING_INSPECTION"
  | "COMPLETED";

export type InspectionResultValue = "PASS" | "FAIL";

/* Status after a verification changed the task's progress. */

export function statusAfterVerification(
  progressPercent: number,
  requiresHoldPoint: boolean
): TaskStatusValue {
  if (progressPercent < 100) {
    return "IN_PROGRESS";
  }

  return requiresHoldPoint ? "AWAITING_INSPECTION" : "COMPLETED";
}

/* Status after a hold-point inspection. */

export function statusAfterInspection(
  result: InspectionResultValue
): TaskStatusValue {
  return result === "PASS" ? "COMPLETED" : "IN_PROGRESS";
}

export type InspectableTask = {
  requiresHoldPoint: boolean;
  status: TaskStatusValue;
  progressPercent: number;
};

/* Returns why an inspection cannot be recorded now, or null. */

export function inspectionError(task: InspectableTask): string | null {
  if (!task.requiresHoldPoint) {
    return "This task does not require a hold-point inspection.";
  }

  if (task.status === "COMPLETED") {
    return "This task has already passed its inspection and is completed.";
  }

  if (task.progressPercent < 100) {
    return "The inspection is recorded after all planned work is verified (100%).";
  }

  return null;
}

/* The task is fully verified but not yet passed: the worker cannot add
   quantity; the work is corrected on site and inspected again. */

export function isWaitingForInspection(task: InspectableTask): boolean {
  return (
    task.requiresHoldPoint &&
    task.status !== "COMPLETED" &&
    task.progressPercent >= 100
  );
}

export function submissionBlockedReason(task: InspectableTask): string | null {
  if (task.status === "COMPLETED") {
    return "This task is already completed.";
  }

  if (task.status === "AWAITING_INSPECTION") {
    return "All planned work is verified. The task is waiting for its hold-point inspection.";
  }

  if (isWaitingForInspection(task)) {
    return "All planned work is verified. The inspection failed, so correct the work on site and ask your supervisor for a re-inspection; no new quantity can be added.";
  }

  return null;
}

/* Dependent work: a successor cannot receive progress while any
   hold-point predecessor has not passed its inspection. */

export type PredecessorState = {
  name: string;
  requiresHoldPoint: boolean;
  status: TaskStatusValue;
};

export function holdPointBlockers(
  predecessors: readonly PredecessorState[]
): string[] {
  return predecessors
    .filter((task) => task.requiresHoldPoint && task.status !== "COMPLETED")
    .map((task) => task.name);
}

export function dependentWorkError(
  predecessors: readonly PredecessorState[]
): string | null {
  const blockers = holdPointBlockers(predecessors);

  if (blockers.length === 0) {
    return null;
  }

  return `Work on this task is blocked until the hold-point inspection passes for: ${blockers.join(", ")}.`;
}

/* The PM cannot override an inspection by editing the plan:
   once a task is fully verified or has been inspected, its hold-point
   flag and planned quantity are locked. */

export type PlanLockTask = InspectableTask & {
  inspectionCount: number;
};

export function holdPointLockReason(task: PlanLockTask): string | null {
  if (task.inspectionCount > 0) {
    return "This task already has inspection records, so its hold-point setting and planned quantity cannot change.";
  }

  if (task.status === "COMPLETED" || task.status === "AWAITING_INSPECTION") {
    return "This task is fully verified, so its hold-point setting and planned quantity cannot change.";
  }

  return null;
}

/* Removing a dependency must not bypass an inspection that is due or failed. */

export function dependencyRemovalError(
  predecessor: InspectableTask & { name: string; lastResult: InspectionResultValue | null }
): string | null {
  if (!predecessor.requiresHoldPoint || predecessor.status === "COMPLETED") {
    return null;
  }

  if (predecessor.lastResult === "FAIL" || predecessor.status === "AWAITING_INSPECTION") {
    return `${predecessor.name} is waiting for its hold-point inspection, so this dependency cannot be removed until the inspection passes.`;
  }

  return null;
}
