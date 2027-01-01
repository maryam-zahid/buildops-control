import { test } from "node:test";
import assert from "node:assert/strict";

import { budgetAmountError, budgetLimitAmount, decisionStageError, exceedsBudgetLimit, percentOver } from "../src/lib/budget-change.ts";

test("10% limit above the Client-approved total", () => {
  assert.equal(budgetLimitAmount(1_000_000, 10), 1_100_000);
  assert.equal(exceedsBudgetLimit(1_000_000, 1_100_000, 10), false);
  assert.equal(exceedsBudgetLimit(1_000_000, 1_100_001, 10), true);
  assert.equal(exceedsBudgetLimit(1_000_000, 1_060_000, 5), true);
  assert.equal(percentOver(1_000_000, 1_125_000), 12.5);
  assert.equal(percentOver(1_000_000, 950_000), -5);
});

test("change amount must be a non-zero whole number and keep the item at zero or more", () => {
  assert.equal(budgetAmountError(50_000, 12_000), null);
  assert.equal(budgetAmountError(50_000, -50_000), null);
  assert.match(budgetAmountError(50_000, 0), /whole rupees/);
  assert.match(budgetAmountError(50_000, 10.5), /whole rupees/);
  assert.match(budgetAmountError(50_000, -60_000), /below zero/);
});

test("decisions at the right stage only", () => {
  assert.equal(decisionStageError("PENDING_PM", "PM"), null);
  assert.match(decisionStageError("PENDING_CLIENT", "PM"), /not waiting for the Project Manager/);
  assert.equal(decisionStageError("PENDING_CLIENT", "CLIENT"), null);
  assert.match(decisionStageError("APPROVED", "CLIENT"), /not waiting for the Client/);
});
