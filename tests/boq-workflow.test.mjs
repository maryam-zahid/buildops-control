import { test } from "node:test";
import assert from "node:assert/strict";

import { activationMissing, boqEditError, boqSubmitProblems, clientDecisionError } from "../src/lib/boq-workflow.ts";

const rated = { code: "FD-01", isLumpSum: false, rateLines: [{ consumptionPerUnit: 1, wastagePercent: 0, rate: 10 }], labourRate: 0, otherRate: 0, total: 1000 };

test("BOQ can be edited only as a draft of an unfinished project", () => {
  assert.equal(boqEditError(null, "PLANNING"), null);
  assert.equal(boqEditError("DRAFT", "ACTIVE"), null);
  assert.match(boqEditError("SUBMITTED", "PLANNING"), /waiting for the Client/);
  assert.match(boqEditError("LOCKED", "ACTIVE"), /budget change request/);
  assert.match(boqEditError("DRAFT", "COMPLETED"), /completed/);
});

test("submission needs items, rates and cost", () => {
  assert.match(boqSubmitProblems([])[0], /at least one/);
  assert.deepEqual(boqSubmitProblems([rated]), []);
  const missing = { ...rated, code: "EX-01", rateLines: [], total: 0 };
  assert.match(boqSubmitProblems([rated, missing])[0], /no rate yet: EX-01/);
  const lump = { ...rated, code: "LS-01", isLumpSum: true, rateLines: [], total: 0 };
  assert.match(boqSubmitProblems([lump])[0], /no cost: LS-01/);
});

test("client decides only a submitted BOQ; activation needs both baselines", () => {
  assert.equal(clientDecisionError("SUBMITTED"), null);
  assert.match(clientDecisionError("DRAFT"), /no BOQ waiting/);
  assert.deepEqual(activationMissing({ scheduleApproved: true, costLocked: true }), []);
  assert.equal(activationMissing({ scheduleApproved: true, costLocked: false }).length, 1);
  assert.match(activationMissing({ scheduleApproved: false, costLocked: false })[0], /schedule baseline/);
});
