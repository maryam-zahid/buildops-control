import test from "node:test";
import assert from "node:assert/strict";

import {
  calculateTaskPercent,
  calculateWeightedPercent,
  remainingQuantity,
  calculatePlannedPercent,
} from "../src/lib/progress.ts";

const excavation = { plannedEffort: 10, plannedQuantity: 200, verifiedQuantity: 50 };
const foundation = { plannedEffort: 30, plannedQuantity: 100, verifiedQuantity: 100 };
const finishing = { plannedEffort: 10, plannedQuantity: null, verifiedQuantity: 40 };

test("task percent uses verified quantity only and is capped at 100", () => {
  assert.equal(calculateTaskPercent(excavation), 25);
  assert.equal(calculateTaskPercent(finishing), 40);
  assert.equal(
    calculateTaskPercent({ plannedEffort: 5, plannedQuantity: 10, verifiedQuantity: 12 }),
    100
  );
  assert.equal(
    calculateTaskPercent({ plannedEffort: 5, plannedQuantity: 10, verifiedQuantity: 0 }),
    0
  );
});

test("project percent is weighted by planned effort", () => {
  // (10 x 25 + 30 x 100 + 10 x 40) / 50 = 73
  assert.equal(calculateWeightedPercent([excavation, foundation, finishing]), 73);
  assert.equal(calculateWeightedPercent([]), 0);
});

test("remaining quantity never goes below zero", () => {
  assert.equal(remainingQuantity(excavation), 150);
  assert.equal(remainingQuantity(finishing), 60);
  assert.equal(
    remainingQuantity({ plannedEffort: 1, plannedQuantity: 10, verifiedQuantity: 15 }),
    0
  );
});

test("planned percent follows the CPM schedule", () => {
  const plan = [
    { plannedEffort: 10, earlyStart: 0, earlyFinish: 10 },
    { plannedEffort: 10, earlyStart: 10, earlyFinish: 20 },
  ];

  assert.equal(calculatePlannedPercent(plan, 0), 0);
  assert.equal(calculatePlannedPercent(plan, 5), 25);
  assert.equal(calculatePlannedPercent(plan, 10), 50);
  assert.equal(calculatePlannedPercent(plan, 25), 100);
});
