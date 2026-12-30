import test from "node:test";
import assert from "node:assert/strict";

import {
  statusAfterVerification,
  statusAfterInspection,
  inspectionError,
  submissionBlockedReason,
  isWaitingForInspection,
  holdPointBlockers,
  dependentWorkError,
  holdPointLockReason,
  dependencyRemovalError,
} from "../src/lib/hold-point.ts";

const task = (extra = {}) => ({
  requiresHoldPoint: true,
  status: "IN_PROGRESS",
  progressPercent: 60,
  ...extra,
});

test("tasks without a hold point complete at 100% exactly as before", () => {
  assert.equal(statusAfterVerification(60, false), "IN_PROGRESS");
  assert.equal(statusAfterVerification(100, false), "COMPLETED");
});

test("hold-point tasks wait for inspection at 100%", () => {
  assert.equal(statusAfterVerification(99.9, true), "IN_PROGRESS");
  assert.equal(statusAfterVerification(100, true), "AWAITING_INSPECTION");
});

test("PASS completes; FAIL returns the task to In Progress", () => {
  assert.equal(statusAfterInspection("PASS"), "COMPLETED");
  assert.equal(statusAfterInspection("FAIL"), "IN_PROGRESS");
});

test("inspection can be recorded only on a fully verified hold-point task", () => {
  assert.match(inspectionError(task({ requiresHoldPoint: false })), /does not require/);
  assert.match(inspectionError(task()), /100%/);
  assert.match(inspectionError(task({ status: "COMPLETED", progressPercent: 100 })), /already passed/);
  assert.equal(inspectionError(task({ status: "AWAITING_INSPECTION", progressPercent: 100 })), null);
  // Re-inspection after FAIL: In Progress but still 100% verified.
  assert.equal(inspectionError(task({ status: "IN_PROGRESS", progressPercent: 100 })), null);
});

test("no new quantity while awaiting or after a failed inspection (no duplicates, no >100%)", () => {
  assert.equal(submissionBlockedReason(task()), null);
  assert.match(submissionBlockedReason(task({ status: "AWAITING_INSPECTION", progressPercent: 100 })), /waiting for its hold-point inspection/);
  assert.match(submissionBlockedReason(task({ status: "IN_PROGRESS", progressPercent: 100 })), /re-inspection/);
  assert.match(submissionBlockedReason(task({ status: "COMPLETED", progressPercent: 100 })), /already completed/);
  assert.equal(isWaitingForInspection(task({ progressPercent: 100 })), true);
  // A task without a hold point at 100% is simply completed.
  assert.equal(isWaitingForInspection({ requiresHoldPoint: false, status: "COMPLETED", progressPercent: 100 }), false);
});

test("dependent work stays blocked until hold-point predecessors pass", () => {
  const predecessors = [
    { name: "Footing steel", requiresHoldPoint: true, status: "AWAITING_INSPECTION" },
    { name: "Plumbing sleeves", requiresHoldPoint: false, status: "IN_PROGRESS" },
    { name: "PCC", requiresHoldPoint: true, status: "COMPLETED" },
  ];
  assert.deepEqual(holdPointBlockers(predecessors), ["Footing steel"]);
  assert.match(dependentWorkError(predecessors), /Footing steel/);
  // Predecessors without a hold point keep the old behaviour (no block).
  assert.equal(dependentWorkError([predecessors[1], predecessors[2]]), null);
});

test("the PM cannot change hold point or planned quantity once inspected or fully verified", () => {
  assert.equal(holdPointLockReason({ ...task(), inspectionCount: 0 }), null);
  assert.match(holdPointLockReason({ ...task(), inspectionCount: 1 }), /inspection records/);
  assert.match(holdPointLockReason({ ...task({ status: "AWAITING_INSPECTION", progressPercent: 100 }), inspectionCount: 0 }), /fully verified/);
});

test("removing a dependency cannot bypass a due or failed inspection", () => {
  const predecessor = (extra) => ({ name: "Footing steel", requiresHoldPoint: true, status: "IN_PROGRESS", progressPercent: 100, lastResult: null, ...extra });
  assert.match(dependencyRemovalError(predecessor({ lastResult: "FAIL" })), /cannot be removed/);
  assert.match(dependencyRemovalError(predecessor({ status: "AWAITING_INSPECTION" })), /cannot be removed/);
  assert.equal(dependencyRemovalError(predecessor({ status: "COMPLETED", lastResult: "PASS" })), null);
  assert.equal(dependencyRemovalError(predecessor({ progressPercent: 50 })), null);
  assert.equal(dependencyRemovalError({ ...predecessor({ lastResult: "FAIL" }), requiresHoldPoint: false }), null);
});
