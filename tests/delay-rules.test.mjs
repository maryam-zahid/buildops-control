import test from "node:test";
import assert from "node:assert/strict";

import {
  suggestDelayCauses,
  pickSuggestions,
  causeForIssueType,
  nextDelayCode,
  delayCauseTypes,
  delayCauseLabels,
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
