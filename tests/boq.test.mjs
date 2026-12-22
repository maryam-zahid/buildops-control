import { test } from "node:test";
import assert from "node:assert/strict";

import {
  calculateItemCost,
  calculateLineCost,
  calculateMaterialPerUnit,
  costPerArea,
  isMissingRate,
  lumpSumDifference,
  quantityVariance,
  rateVariance,
  sharePercent,
  sumCosts,
} from "../src/lib/boq.ts";

// RCC-02 slab example used in the BOQ screen designs.
const rcc02 = {
  quantity: 3200,
  isLumpSum: false,
  rateLines: [
    { consumptionPerUnit: 0.22, wastagePercent: 2, rate: 1420 },
    { consumptionPerUnit: 0.44, wastagePercent: 5, rate: 95 },
    { consumptionPerUnit: 0.88, wastagePercent: 5, rate: 140 },
    { consumptionPerUnit: 2.1, wastagePercent: 3, rate: 275 },
  ],
  labourRate: 280,
  otherRate: 50,
  lumpSumMaterial: 0,
  lumpSumLabour: 0,
  lumpSumOther: 0,
};

test("line cost applies wastage before the rate", () => {
  assert.equal(calculateLineCost(rcc02.rateLines[0]), 318.65);
  assert.equal(calculateLineCost(rcc02.rateLines[3]), 594.83);
});

test("material cost per unit sums the rate-analysis lines", () => {
  assert.equal(calculateMaterialPerUnit(rcc02.rateLines), 1086.73);
});

test("item cost for RCC-02 matches the design example", () => {
  const cost = calculateItemCost(rcc02);

  assert.equal(cost.materialCost, 3477536);
  assert.equal(cost.labourCost, 896000);
  assert.equal(cost.otherCost, 160000);
  assert.equal(cost.total, 4533536);
});

test("lump-sum items use their fixed shares", () => {
  const cost = calculateItemCost({
    ...rcc02,
    isLumpSum: true,
    rateLines: [],
    lumpSumMaterial: 1950000,
    lumpSumLabour: 380000,
    lumpSumOther: 70000,
  });

  assert.equal(cost.total, 2400000);
  assert.equal(lumpSumDifference(2400000, 1950000, 380000, 80000), -10000);
});

test("missing rate is flagged only for rate-analysis items", () => {
  assert.equal(isMissingRate({ isLumpSum: false, rateLines: [], labourRate: 0, otherRate: 0 }), true);
  assert.equal(isMissingRate({ isLumpSum: false, rateLines: [], labourRate: 40, otherRate: 10 }), false);
  assert.equal(isMissingRate({ isLumpSum: true, rateLines: [], labourRate: 0, otherRate: 0 }), false);
});

test("totals, cost per sq ft and shares", () => {
  const totals = sumCosts([calculateItemCost(rcc02), calculateItemCost(rcc02)]);

  assert.equal(totals.total, 9067072);
  assert.equal(costPerArea(92400000, 34200), 2702);
  assert.equal(costPerArea(1000, 0), 0);
  assert.equal(sharePercent(36020000, 92400000), 39);
});

test("rate and quantity variance", () => {
  assert.equal(rateVariance(275, 289, 9900), 138600);
  assert.equal(rateVariance(95, 92, 4100), -12300);
  assert.equal(quantityVariance(9800, 9900, 275), 27500);
});

test("approved budget changes are added to the item total", () => {
  const cost = calculateItemCost({ ...rcc02, budgetAdjustment: 312000 });

  assert.equal(cost.adjustment, 312000);
  assert.equal(cost.total, 4845536);
  assert.equal(sumCosts([cost]).adjustment, 312000);
});
