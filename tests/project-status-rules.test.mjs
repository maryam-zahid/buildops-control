import test from "node:test";
import assert from "node:assert/strict";

import {
  siteActivityError,
  planEditError,
  statusChangeError,
  planApprovalProblems,
} from "../src/lib/project-status-rules.ts";

test("site work runs only on active projects; reviews and issues also on hold", () => {
  assert.equal(siteActivityError("ACTIVE", "SUBMIT_PROGRESS"), null);
  assert.match(siteActivityError("PLANNING", "SUBMIT_PROGRESS"), /only while the project is active/);
  assert.match(siteActivityError("ON_HOLD", "SUBMIT_PROGRESS"), /on hold/);
  assert.match(siteActivityError("COMPLETED", "DAILY_REPORT"), /completed/);

  assert.equal(siteActivityError("ON_HOLD", "REVIEW_PROGRESS"), null);
  assert.equal(siteActivityError("ON_HOLD", "REPORT_ISSUE"), null);
  assert.notEqual(siteActivityError("PLANNING", "REPORT_ISSUE"), null);

  assert.equal(siteActivityError("ON_HOLD", "RECORD_INSPECTION"), null);
  assert.match(siteActivityError("COMPLETED", "RECORD_INSPECTION"), /Inspections can be recorded/);
});

test("planning is locked only after completion", () => {
  assert.equal(planEditError("PLANNING"), null);
  assert.equal(planEditError("ACTIVE"), null);
  assert.equal(planEditError("ON_HOLD"), null);
  assert.notEqual(planEditError("COMPLETED"), null);
});

test("status changes follow the plan", () => {
  const ctx = (hasBaseline, unfinishedTaskCount = 0) => ({ hasBaseline, unfinishedTaskCount });

  assert.match(statusChangeError("PLANNING", "ACTIVE", ctx(false)), /Approve the plan/);
  assert.equal(statusChangeError("ON_HOLD", "ACTIVE", ctx(true)), null);
  assert.match(statusChangeError("ACTIVE", "PLANNING", ctx(true)), /on hold instead/);
  assert.match(statusChangeError("ACTIVE", "COMPLETED", ctx(true, 3)), /3 tasks are not completed/);
  assert.match(statusChangeError("ACTIVE", "COMPLETED", ctx(true, 1)), /1 task is not/);
  assert.equal(statusChangeError("ACTIVE", "COMPLETED", ctx(true, 0)), null);
  assert.equal(statusChangeError("ACTIVE", "ACTIVE", ctx(false)), null);
});

test("plan approval lists what is missing", () => {
  const task = (name, extra = {}) => ({ name, durationDays: 3, supervisorId: "s1", hasSchedule: true, ...extra });

  assert.deepEqual(planApprovalProblems("PLANNING", [task("Excavation")]), []);
  assert.match(planApprovalProblems("PLANNING", [])[0], /at least one task/);
  assert.match(planApprovalProblems("COMPLETED", [task("A")])[0], /completed/);

  const problems = planApprovalProblems("PLANNING", [
    task("PCC", { supervisorId: null }),
    task("Steel", { supervisorId: null }),
    task("Pour", { durationDays: 0 }),
  ]);
  assert.equal(problems.length, 2);
  assert.match(problems[0], /duration for: Pour/);
  assert.match(problems[1], /supervisor to: PCC, Steel/);

  const many = planApprovalProblems(
    "ACTIVE",
    ["A", "B", "C", "D", "E"].map((name) => task(name, { supervisorId: null }))
  );
  assert.match(many[0], /A, B, C and 2 more/);
});
