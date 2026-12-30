import test from "node:test";
import assert from "node:assert/strict";

import {
  suggestDelayCauses,
  pickSuggestions,
  causeForIssueType,
  nextDelayCode,
  delayCauseTypes,
  delayCauseLabels,
  overdueBlockedTasks,
  summarizeDelays,
} from "../src/lib/delay-rules.ts";

const readiness = {
  status: "BLOCKED",
  summary: "",
  checks: [
    { key: "PREDECESSORS", label: "", state: "BLOCKED", detail: "", evidence: [{ kind: "TASK", id: "p1", label: "Footing steel", detail: "60% verified" }] },
    { key: "MATERIALS", label: "", state: "NOT_EVALUATED", detail: "", evidence: [] },
    { key: "ASSIGNMENT", label: "", state: "RISK", detail: "", evidence: [{ kind: "ASSIGNMENT", id: "t1", label: "Task team", detail: "Supervisor Usman, 0 workers" }] },
    { key: "DRAWING", label: "", state: "OK", detail: "", evidence: [] },
    { key: "INSPECTION", label: "", state: "BLOCKED", detail: "", evidence: [{ kind: "INSPECTION", id: "i1", label: "INS-0001", detail: "Failed hold-point inspection" }] },
    { key: "RFI", label: "", state: "NOT_EVALUATED", detail: "", evidence: [] },
  ],
  warnings: [
    { key: "SITE_ISSUE", detail: "", evidence: [{ kind: "SITE_ISSUE", id: "s1", label: "ISS-0002", detail: "Equipment breakdown" }] },
    // Same predecessor again from the forecast warning: must not duplicate.
    { key: "PREDECESSOR_FORECAST", detail: "", evidence: [{ kind: "TASK", id: "p1", label: "Footing steel", detail: "Forecast finish after planned start" }] },
  ],
};

test("readiness blockers and warnings become one suggestion per record", () => {
  const list = suggestDelayCauses("t1", readiness, { s1: "EQUIPMENT_BREAKDOWN" });
  assert.deepEqual(list.map((item) => [item.key, item.causeType]), [
    ["TASK:p1", "INCOMPLETE_PREDECESSOR"],
    ["ASSIGNMENT:t1", "INSUFFICIENT_WORKFORCE"],
    ["INSPECTION:i1", "FAILED_INSPECTION"],
    ["SITE_ISSUE:s1", "EQUIPMENT_BREAKDOWN"],
  ]);
});

test("not evaluated and not applicable checks never become delay causes", () => {
  const partial = {
    status: "READY",
    summary: "",
    checks: [
      { key: "MATERIALS", label: "", state: "NOT_EVALUATED", detail: "", evidence: [{ kind: "TASK", id: "x", label: "x", detail: "x" }] },
      { key: "DRAWING", label: "", state: "NOT_APPLICABLE", detail: "", evidence: [] },
      { key: "RFI", label: "", state: "NOT_EVALUATED", detail: "", evidence: [] },
    ],
    warnings: [],
  };
  assert.deepEqual(suggestDelayCauses("t1", partial), []);
});

test("passing and not-evaluated checks give no suggestions", () => {
  const ready = { status: "READY", summary: "", checks: readiness.checks.map((check) => ({ ...check, state: check.state === "NOT_EVALUATED" ? "NOT_EVALUATED" : "OK" })), warnings: [] };
  assert.deepEqual(suggestDelayCauses("t1", ready), []);
});

test("site issue types map to cause types", () => {
  assert.equal(causeForIssueType("SHORTAGE"), "MATERIAL_SHORTAGE");
  assert.equal(causeForIssueType("EQUIPMENT_BREAKDOWN"), "EQUIPMENT_BREAKDOWN");
  assert.equal(causeForIssueType("DELAY"), "OTHER");
  assert.equal(causeForIssueType("unknown"), "OTHER");
});

test("only offered suggestions can be picked; duplicates ignored", () => {
  const offered = suggestDelayCauses("t1", readiness, {});
  const result = pickSuggestions(offered, ["TASK:p1", "TASK:p1", "TASK:forged"]);
  assert.deepEqual(result.picked.map((item) => item.key), ["TASK:p1"]);
  assert.deepEqual(result.unknown, ["TASK:forged"]);
});

test("delay codes and labels", () => {
  assert.equal(nextDelayCode(0), "DL-0001");
  assert.equal(nextDelayCode(41), "DL-0042");
  assert.equal(delayCauseTypes.length, 11);
  for (const type of delayCauseTypes) assert.ok(delayCauseLabels[type]);
});

import {
  linkReviewError,
  delayDecisionError,
  resolveDelayError,
  correctiveActionError,
  evidenceChanges,
} from "../src/lib/delay-rules.ts";

test("link review: confirm suggested, remove with a note, keep one cause on confirmed delays", () => {
  assert.equal(linkReviewError("REPORTED", "SUGGESTED", "CONFIRM", null, 0), null);
  assert.match(linkReviewError("REPORTED", "CONFIRMED", "CONFIRM", null, 1), /Only a suggested/);
  assert.match(linkReviewError("REPORTED", "SUGGESTED", "REMOVE", "", 0), /why the link is removed/);
  assert.equal(linkReviewError("REPORTED", "SUGGESTED", "REMOVE", "Not related", 0), null);
  assert.match(linkReviewError("CONFIRMED", "CONFIRMED", "REMOVE", "Wrong record", 1), /at least one confirmed cause/);
  assert.equal(linkReviewError("CONFIRMED", "CONFIRMED", "REMOVE", "Wrong record", 2), null);
  assert.match(linkReviewError("RESOLVED", "SUGGESTED", "CONFIRM", null, 0), /closed/);
  assert.match(linkReviewError("REPORTED", "REMOVED", "REMOVE", "again", 0), /already removed/);
});

test("delay decision: confirm needs a confirmed link, dismiss needs a note, only once", () => {
  assert.match(delayDecisionError("REPORTED", "CONFIRM", 0, null), /at least one cause/);
  assert.equal(delayDecisionError("REPORTED", "CONFIRM", 1, null), null);
  assert.match(delayDecisionError("REPORTED", "DISMISS", 0, "no"), /why the delay is dismissed/);
  assert.equal(delayDecisionError("REPORTED", "DISMISS", 0, "Duplicate of DL-0001"), null);
  assert.match(delayDecisionError("CONFIRMED", "DISMISS", 1, "late change"), /already been decided/);
});

test("resolve and corrective action rules", () => {
  assert.match(resolveDelayError("REPORTED", "done done"), /Only a confirmed/);
  assert.match(resolveDelayError("CONFIRMED", ""), /how the delay was resolved/);
  assert.equal(resolveDelayError("CONFIRMED", "Bricks delivered"), null);
  assert.equal(correctiveActionError("REPORTED"), null);
  assert.equal(correctiveActionError("CONFIRMED"), null);
  assert.notEqual(correctiveActionError("RESOLVED"), null);
});

test("evidence changes compare the snapshot with the record now", () => {
  assert.deepEqual(evidenceChanges({ status: "NOT_STARTED", progressPercent: 0 }, { status: "IN_PROGRESS", progressPercent: 40 }), [
    { field: "status", before: "NOT_STARTED", after: "IN_PROGRESS" },
    { field: "progressPercent", before: "0", after: "40" },
  ]);
  assert.deepEqual(evidenceChanges({ status: "OPEN" }, { status: "OPEN" }), []);
  assert.deepEqual(evidenceChanges({ status: "OPEN" }, null), [{ field: "record", before: "present", after: "no longer found" }]);
});

test("a predecessor behind plan suggests an incomplete-predecessor cause", () => {
  const behind = { status: "AT_RISK", summary: "", checks: [], warnings: [{ key: "PREDECESSOR_BEHIND", detail: "", evidence: [{ kind: "TASK", id: "p9", label: "PCC", detail: "20 points behind plan" }] }] };
  assert.deepEqual(suggestDelayCauses("t1", behind).map((s) => [s.key, s.causeType]), [["TASK:p9", "INCOMPLETE_PREDECESSOR"]]);
});

/* ---------- Readiness → Delay suggestion ---------- */

test("overdueBlockedTasks keeps blocked, not-started tasks past planned start with no open delay", () => {
  const rows = [
    { taskId: "a", taskStatus: "NOT_STARTED", plannedStart: "2026-12-20T00:00:00.000Z", readiness: { status: "BLOCKED" } },
    { taskId: "b", taskStatus: "NOT_STARTED", plannedStart: "2026-12-30T00:00:00.000Z", readiness: { status: "BLOCKED" } }, // starts today
    { taskId: "c", taskStatus: "NOT_STARTED", plannedStart: "2026-12-20T00:00:00.000Z", readiness: { status: "AT_RISK" } },
    { taskId: "d", taskStatus: "IN_PROGRESS", plannedStart: "2026-12-20T00:00:00.000Z", readiness: { status: "BLOCKED" } },
    { taskId: "e", taskStatus: "NOT_STARTED", plannedStart: null, readiness: { status: "BLOCKED" } },
    { taskId: "f", taskStatus: "NOT_STARTED", plannedStart: "2026-12-01T00:00:00.000Z", readiness: { status: "BLOCKED" } }, // has open delay
  ];
  const result = overdueBlockedTasks(rows, "2026-12-30T00:00:00.000Z", new Set(["f"]));
  assert.deepEqual(result.map((row) => row.taskId), ["a"]);
});

/* ---------- Delay summary ---------- */

test("summarizeDelays groups by cause, leaves out dismissed and adds confirmed impact", () => {
  const summary = summarizeDelays([
    { causeType: "MATERIAL_SHORTAGE", status: "CONFIRMED", confirmedImpactDays: 2 },
    { causeType: "MATERIAL_SHORTAGE", status: "RESOLVED", confirmedImpactDays: 1 },
    { causeType: "MATERIAL_SHORTAGE", status: "REPORTED", confirmedImpactDays: null },
    { causeType: "WEATHER", status: "CONFIRMED", confirmedImpactDays: 0 },
    { causeType: "WEATHER", status: "CONFIRMED", confirmedImpactDays: null },
    { causeType: "OTHER", status: "DISMISSED", confirmedImpactDays: 5 },
  ]);
  assert.equal(summary.counted, 5);
  assert.equal(summary.totalImpactDays, 3);
  assert.deepEqual(
    summary.causes.map((cause) => [cause.causeType, cause.count, cause.confirmed, cause.impactDays]),
    [
      ["MATERIAL_SHORTAGE", 3, 2, 3],
      ["WEATHER", 2, 2, 0],
    ]
  );
  assert.equal(summary.causes[0].label, "Material shortage");
});

test("summarizeDelays of no delays is empty", () => {
  assert.deepEqual(summarizeDelays([]), { counted: 0, totalImpactDays: 0, causes: [] });
});
