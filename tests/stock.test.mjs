import { test } from "node:test";
import assert from "node:assert/strict";

import {
  rateChangePercent,
  shortageQuantity,
  summarizeStock,
  totalsFor,
  validateMaterialRequest,
  validateMovement,
} from "../src/lib/stock.ts";

// OPC Cement example used in the Procurement screen designs.
const cement = [
  { materialId: "cement", type: "OPENING", quantity: 200 },
  { materialId: "cement", type: "RECEIVED", quantity: 800 },
  { materialId: "cement", type: "ISSUED", quantity: 260 },
  { materialId: "cement", type: "RECEIVED", quantity: 400 },
  { materialId: "cement", type: "WASTED", quantity: 20 },
  { materialId: "cement", type: "ISSUED", quantity: 980 },
];

test("available = opening + received + returned − issued − wasted", () => {
  const totals = totalsFor(summarizeStock(cement), "cement");

  assert.deepEqual(totals, {
    opening: 200,
    received: 1200,
    issued: 1240,
    returned: 0,
    wasted: 20,
    available: 140,
  });
});

test("returns add back to stock and unknown materials are zero", () => {
  const totals = summarizeStock([
    { materialId: "steel", type: "RECEIVED", quantity: 1000 },
    { materialId: "steel", type: "ISSUED", quantity: 300 },
    { materialId: "steel", type: "RETURNED", quantity: 50 },
  ]);

  assert.equal(totalsFor(totals, "steel").available, 750);
  assert.equal(totalsFor(totals, "bricks").available, 0);
});

test("shortage against the 7-day need", () => {
  assert.equal(shortageQuantity(140, 420), 280);
  assert.equal(shortageQuantity(610, 600), 0);
});

test("issue cannot exceed available stock and needs a task", () => {
  const errors = validateMovement({ type: "ISSUED", quantity: 180, available: 140, hasOpening: true, note: "", taskId: "" });

  assert.match(errors.quantity, /140/);
  assert.ok(errors.taskId);
  assert.deepEqual(
    validateMovement({ type: "ISSUED", quantity: 100, available: 140, hasOpening: true, note: "", taskId: "t1" }),
    {}
  );
});

test("wastage needs a reason; opening only once", () => {
  assert.ok(validateMovement({ type: "WASTED", quantity: 5, available: 610, hasOpening: true, note: "", taskId: "" }).note);
  assert.ok(validateMovement({ type: "OPENING", quantity: 5, available: 0, hasOpening: true, note: "", taskId: "" }).type);
  assert.deepEqual(validateMovement({ type: "OPENING", quantity: 5, available: 0, hasOpening: false, note: "", taskId: "" }), {});
});

test("material request lines: material once, positive quantity, future date", () => {
  const errors = validateMaterialRequest("2026-12-01", "2026-12-22", [
    { materialId: "cement", quantity: 450 },
    { materialId: "cement", quantity: 10 },
    { materialId: "", quantity: 0 },
  ]);

  assert.ok(errors.neededBy);
  assert.ok(errors["line-1"]);
  assert.ok(errors["line-2"]);
  assert.equal(errors["line-0"], undefined);
  assert.deepEqual(validateMaterialRequest("2027-01-04", "2026-12-22", [{ materialId: "sand", quantity: 900 }]), {});
});

test("rate change percent", () => {
  assert.equal(rateChangePercent(268, 298), 11.2);
  assert.equal(rateChangePercent(0, 100), 0);
});
