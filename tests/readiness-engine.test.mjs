import test from "node:test";
import assert from "node:assert/strict";

import {
  evaluateTaskReadiness,
  combineStatus,
  countNotEvaluated,
  readinessLabel,
  plannedPercentByDay,
  isInLookAhead,
  READINESS_LOOK_AHEAD_DAYS,
} from "../src/lib/readiness-engine.ts";

const pred = (extra = {}) => ({
  id: "p1", name: "Footing steel", status: "COMPLETED", progressPercent: 100,
  requiresHoldPoint: false, lastInspectionResult: null, forecastFinish: 8, plannedPercent: null, ...extra,
});

const input = (task = {}, rest = {}) => ({
  task: {
    id: "t1", name: "Foundation pour", status: "NOT_STARTED", plannedStart: 10, isCritical: false,
    supervisorName: "Usman", activeWorkerCount: 2, drawingReference: null, lastInspection: null, ...task,
  },
  predecessors: [pred()],
  openIssues: [],
  todayOffset: 5,
  ...rest,
});

const check = (result, key) => result.checks.find((item) => item.key === key);

test("live checks pass -> status READY but labelled as partial: materials and RFI not evaluated", () => {
  const result = evaluateTaskReadiness(input());
  assert.equal(result.status, "READY");
  assert.equal(result.checks.length, 6);
  assert.deepEqual(result.checks.map((item) => item.key), ["PREDECESSORS", "MATERIALS", "ASSIGNMENT", "DRAWING", "INSPECTION", "RFI"]);
  assert.equal(check(result, "MATERIALS").state, "NOT_EVALUATED");
  assert.equal(check(result, "RFI").state, "NOT_EVALUATED");
  // No drawing reference: not applicable, not counted as missing.
  assert.equal(check(result, "DRAWING").state, "NOT_APPLICABLE");
  assert.equal(result.notEvaluatedCount, 2);
  assert.equal(result.fullyReady, false);
  assert.equal(result.label, "Live checks passed · 2 not evaluated");
  assert.match(result.summary, /not full readiness/);
  assert.match(result.summary, /materials available, no blocking rfi/);
});

test("a referenced drawing is not evaluated (applicability known, module not live) and is counted", () => {
  const result = evaluateTaskReadiness(input({ drawingReference: "S-03" }));
  assert.equal(check(result, "DRAWING").state, "NOT_EVALUATED");
  assert.match(check(result, "DRAWING").detail, /S-03/);
  assert.equal(result.status, "READY");
  assert.equal(result.notEvaluatedCount, 3);
  assert.equal(result.label, "Live checks passed · 3 not evaluated");
});

test("no predecessors is not applicable and not counted", () => {
  const result = evaluateTaskReadiness(input({}, { predecessors: [] }));
  assert.equal(check(result, "PREDECESSORS").state, "NOT_APPLICABLE");
  assert.equal(result.notEvaluatedCount, 2);
});

test("blocked and at-risk keep their status and also show the unevaluated count", () => {
  const blocked = evaluateTaskReadiness(input({}, { predecessors: [pred({ status: "IN_PROGRESS", progressPercent: 60 })] }));
  assert.equal(blocked.label, "Blocked · 2 not evaluated");
  assert.match(blocked.summary, /^1 predecessor not completed/);
  assert.equal(blocked.fullyReady, false);

  const risk = evaluateTaskReadiness(input({ drawingReference: "A-01" }, { openIssues: [{ id: "s1", code: "ISS-0001", type: "OTHER", description: "x", estimatedDelayDays: null }] }));
  assert.equal(risk.label, "At risk · 3 not evaluated");
});

test("labels: unqualified Ready only with nothing unevaluated", () => {
  assert.equal(readinessLabel("READY", 0), "Ready");
  assert.equal(readinessLabel("READY", 1), "Live checks passed · 1 not evaluated");
  assert.equal(readinessLabel("AT_RISK", 0), "At risk");
  assert.equal(readinessLabel("BLOCKED", 0), "Blocked");
  const c = (state) => ({ key: "PREDECESSORS", label: "", state, detail: "", evidence: [] });
  assert.equal(countNotEvaluated([c("OK"), c("NOT_APPLICABLE"), c("NOT_EVALUATED"), c("NOT_EVALUATED")]), 2);
  assert.equal(countNotEvaluated([c("OK"), c("NOT_APPLICABLE")]), 0);
});

test("unfinished predecessor blocks and names the responsible task", () => {
  const result = evaluateTaskReadiness(input({}, { predecessors: [pred({ status: "IN_PROGRESS", progressPercent: 60, forecastFinish: 9 })] }));
  assert.equal(result.status, "BLOCKED");
  const c = check(result, "PREDECESSORS");
  assert.equal(c.state, "BLOCKED");
  assert.equal(c.evidence[0].id, "p1");
  assert.match(c.detail, /Footing steel \(60% verified\)/);
  assert.ok(result.summary.startsWith(c.detail));
  assert.match(result.summary, /Not evaluated yet/);
});

test("predecessor at 100% awaiting or failing its hold-point inspection still blocks", () => {
  const awaiting = evaluateTaskReadiness(input({}, { predecessors: [pred({ status: "AWAITING_INSPECTION", requiresHoldPoint: true })] }));
  assert.equal(awaiting.status, "BLOCKED");
  assert.match(check(awaiting, "PREDECESSORS").detail, /waiting for hold-point inspection/);

  const failed = evaluateTaskReadiness(input({}, { predecessors: [pred({ status: "IN_PROGRESS", requiresHoldPoint: true, lastInspectionResult: "FAIL" })] }));
  assert.match(check(failed, "PREDECESSORS").detail, /inspection failed/);
});

test("assignment (SRS 6.8 option a): nobody blocks; a supervisor or workers is enough", () => {
  const nobody = evaluateTaskReadiness(input({ supervisorName: null, activeWorkerCount: 0 }));
  assert.equal(check(nobody, "ASSIGNMENT").state, "BLOCKED");
  assert.equal(check(nobody, "ASSIGNMENT").evidence[0].kind, "ASSIGNMENT");
  const noWorkers = evaluateTaskReadiness(input({ activeWorkerCount: 0 }));
  assert.equal(check(noWorkers, "ASSIGNMENT").state, "OK");
  assert.equal(check(noWorkers, "ASSIGNMENT").detail, "Assigned: Supervisor Usman, 0 workers.");
  assert.equal(noWorkers.status, "READY");
  assert.equal(check(evaluateTaskReadiness(input({ supervisorName: null })), "ASSIGNMENT").state, "OK");
});

test("a failed hold-point inspection on the task itself blocks", () => {
  const result = evaluateTaskReadiness(input({ status: "IN_PROGRESS", lastInspection: { id: "i1", code: "INS-0001", result: "FAIL", failureReason: "Cover blocks missing" } }));
  assert.equal(result.status, "BLOCKED");
  assert.equal(check(result, "INSPECTION").evidence[0].label, "INS-0001");
  assert.match(check(result, "INSPECTION").detail, /Cover blocks missing/);
});

test("warnings: open site issue, passed start, late predecessor forecast, missing schedule", () => {
  const issue = { id: "s1", code: "ISS-0002", type: "EQUIPMENT_BREAKDOWN", description: "Mixer stopped", estimatedDelayDays: 2 };
  const withIssue = evaluateTaskReadiness(input({}, { openIssues: [issue] }));
  assert.equal(withIssue.status, "AT_RISK");
  assert.equal(withIssue.warnings[0].evidence[0].label, "ISS-0002");

  const late = evaluateTaskReadiness(input({ plannedStart: 3 }, { todayOffset: 6 }));
  assert.equal(late.warnings.find((w) => w.key === "START_PASSED").detail, "The planned start was 3 days ago and no work has been verified yet.");

  // Predecessor unfinished and forecast 4 days after this task's start: blocked + explained.
  const forecast = evaluateTaskReadiness(input({}, { predecessors: [pred({ status: "IN_PROGRESS", progressPercent: 50, forecastFinish: 14 })] }));
  assert.equal(forecast.status, "BLOCKED");
  assert.match(forecast.warnings.find((w) => w.key === "PREDECESSOR_FORECAST").detail, /4 days after/);

  const noSchedule = evaluateTaskReadiness(input({ plannedStart: null }));
  assert.equal(noSchedule.status, "AT_RISK");
  assert.equal(noSchedule.warnings[0].key, "NO_SCHEDULE");
});

test("combineStatus (calculation unchanged): blocked beats risk beats ready", () => {
  const c = (state) => ({ key: "PREDECESSORS", label: "", state, detail: "", evidence: [] });
  assert.equal(combineStatus([c("OK"), c("NOT_EVALUATED"), c("NOT_APPLICABLE")], []), "READY");
  assert.equal(combineStatus([c("OK"), c("RISK")], []), "AT_RISK");
  assert.equal(combineStatus([c("RISK"), c("BLOCKED")], []), "BLOCKED");
  assert.equal(combineStatus([c("OK")], [{ key: "SITE_ISSUE", detail: "", evidence: [] }]), "AT_RISK");
});

test("look-ahead window (SRS 6.8): only not-started tasks starting within 14 days, overdue included", () => {
  assert.equal(READINESS_LOOK_AHEAD_DAYS, 14);
  assert.equal(isInLookAhead("IN_PROGRESS", 0, 0), false);
  assert.equal(isInLookAhead("AWAITING_INSPECTION", 0, 0), false);
  assert.equal(isInLookAhead("NOT_STARTED", -3, 0), true);
  assert.equal(isInLookAhead("NOT_STARTED", 14, 0), true);
  assert.equal(isInLookAhead("NOT_STARTED", 15, 0), false);
  assert.equal(isInLookAhead("NOT_STARTED", null, 0), true);
  assert.equal(isInLookAhead("COMPLETED", 0, 0), false);
});

test("potential schedule issue (SRS 6.8): critical task with a predecessor behind its planned progress", () => {
  const behind = pred({ status: "IN_PROGRESS", progressPercent: 40, plannedPercent: 75, forecastFinish: 9 });
  const critical = evaluateTaskReadiness(input({ isCritical: true }, { predecessors: [behind] }));
  const warning = critical.warnings.find((w) => w.key === "PREDECESSOR_BEHIND");
  assert.match(warning.detail, /40% verified, 75% planned by today/);
  assert.equal(warning.evidence[0].detail, "35 points behind plan");

  // Same predecessor, non-critical task: no such warning (SRS ties it to critical tasks).
  const normal = evaluateTaskReadiness(input({ isCritical: false }, { predecessors: [behind] }));
  assert.equal(normal.warnings.some((w) => w.key === "PREDECESSOR_BEHIND"), false);

  // On plan or ahead: no warning; completed or unscheduled predecessors are skipped.
  const onPlan = evaluateTaskReadiness(input({ isCritical: true }, { predecessors: [pred({ status: "IN_PROGRESS", progressPercent: 80, plannedPercent: 75 })] }));
  assert.equal(onPlan.warnings.some((w) => w.key === "PREDECESSOR_BEHIND"), false);
  const unscheduled = evaluateTaskReadiness(input({ isCritical: true }, { predecessors: [pred({ status: "IN_PROGRESS", progressPercent: 0, plannedPercent: null })] }));
  assert.equal(unscheduled.warnings.some((w) => w.key === "PREDECESSOR_BEHIND"), false);
});

test("a completed predecessor with no actual dates still passes and gives no forecast warning", () => {
  const legacy = pred({ status: "COMPLETED", progressPercent: 100, forecastFinish: 50, plannedPercent: 100 });
  const result = evaluateTaskReadiness(input({ isCritical: true, plannedStart: 10 }, { predecessors: [legacy] }));
  assert.equal(check(result, "PREDECESSORS").state, "OK");
  assert.equal(result.warnings.length, 0);
});

test("planned percent by day is linear over the planned days, counting today", () => {
  assert.equal(plannedPercentByDay(0, 4, 0), 25);
  assert.equal(plannedPercentByDay(0, 4, 1), 50);
  assert.equal(plannedPercentByDay(0, 4, 3), 100);
  assert.equal(plannedPercentByDay(0, 4, 10), 100);
  assert.equal(plannedPercentByDay(5, 9, 2), 0);
  assert.equal(plannedPercentByDay(0, 3, 0), 33.3);
  assert.equal(plannedPercentByDay(null, 4, 0), null);
});
