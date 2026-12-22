import { test } from "node:test";
import assert from "node:assert/strict";

import {
  canEquipment,
  canPurchaseOrder,
  isLargeRateChange,
  linesTotal,
  matchInvoice,
  nextCode,
  nextEquipmentStatus,
  outstandingLines,
  paymentStatus,
  statusAfterReceipts,
  validateAllocation,
  validatePayment,
  validatePurchaseOrder,
  validateReceipt,
} from "../src/lib/purchasing.ts";

const order = [
  { materialId: "steel-12", quantity: 3000, rate: 275 },
  { materialId: "steel-16", quantity: 1000, rate: 272 },
];

test("purchase order totals and allowed actions", () => {
  assert.equal(linesTotal(order), 3000 * 275 + 1000 * 272);
  assert.equal(canPurchaseOrder("DRAFT", "ISSUE"), true);
  assert.equal(canPurchaseOrder("ISSUED", "ISSUE"), false);
  assert.equal(canPurchaseOrder("ISSUED", "CANCEL"), true);
  assert.equal(canPurchaseOrder("PARTIALLY_RECEIVED", "CANCEL"), false);
  assert.equal(canPurchaseOrder("PARTIALLY_RECEIVED", "RECEIVE"), true);
  assert.equal(canPurchaseOrder("RECEIVED", "RECEIVE"), false);
});

test("purchase order validation", () => {
  const errors = validatePurchaseOrder({ supplierId: "", orderDate: "2026-12-22", expectedOn: "2026-12-20", lines: [{ materialId: "cement", quantity: 0, rate: 1420 }] });

  assert.ok(errors.supplierId);
  assert.ok(errors.expectedOn);
  assert.ok(errors["line-0"]);
  assert.deepEqual(validatePurchaseOrder({ supplierId: "s", orderDate: "2026-12-22", expectedOn: "2026-12-29", lines: order }), {});
});

test("outstanding ignores rejected goods and drives the PO status", () => {
  const receipts = [{ lines: [{ materialId: "steel-12", accepted: 1000, rejected: 50 }] }];
  const rows = outstandingLines(order, receipts);

  assert.equal(rows[0].outstanding, 2000);
  assert.equal(rows[0].rejected, 50);
  assert.equal(rows[1].outstanding, 1000);
  assert.equal(statusAfterReceipts(order, []), "ISSUED");
  assert.equal(statusAfterReceipts(order, receipts), "PARTIALLY_RECEIVED");
  assert.equal(
    statusAfterReceipts(order, [...receipts, { lines: [{ materialId: "steel-12", accepted: 2000, rejected: 0 }, { materialId: "steel-16", accepted: 1000, rejected: 0 }] }]),
    "RECEIVED"
  );
});

test("goods receipt: accepted + rejected must not exceed outstanding; rejection needs a reason", () => {
  const base = { date: "2026-12-22", today: "2026-12-22" };

  assert.ok(validateReceipt({ ...base, lines: [{ materialId: "x", outstanding: 100, accepted: 90, rejected: 20, rejectReason: "Broken" }] })["line-0"]);
  assert.ok(validateReceipt({ ...base, lines: [{ materialId: "x", outstanding: 100, accepted: 90, rejected: 10, rejectReason: "" }] })["line-0"]);
  assert.ok(validateReceipt({ ...base, lines: [{ materialId: "x", outstanding: 100, accepted: 0, rejected: 0, rejectReason: "" }] }).lines);
  assert.ok(validateReceipt({ date: "2026-12-23", today: "2026-12-22", lines: [{ materialId: "x", outstanding: 100, accepted: 1, rejected: 0, rejectReason: "" }] }).date);
  assert.deepEqual(validateReceipt({ ...base, lines: [{ materialId: "x", outstanding: 100, accepted: 90, rejected: 10, rejectReason: "Bent bars" }] }), {});
});

test("three-way match: rate, quantity received and earlier invoices", () => {
  const receipts = [{ lines: [{ materialId: "steel-12", accepted: 1000, rejected: 0 }] }];

  assert.equal(matchInvoice(order, receipts, [{ materialId: "steel-12", quantity: 1000, rate: 275 }]).overall, "MATCHED");
  assert.equal(matchInvoice(order, receipts, [{ materialId: "steel-12", quantity: 1200, rate: 275 }]).overall, "QUANTITY_MISMATCH");
  assert.equal(matchInvoice(order, receipts, [{ materialId: "steel-12", quantity: 1000, rate: 280 }]).overall, "RATE_MISMATCH");
  assert.equal(matchInvoice(order, receipts, [{ materialId: "cement", quantity: 10, rate: 1420 }]).overall, "NOT_ON_PO");
  assert.equal(
    matchInvoice(order, receipts, [{ materialId: "steel-12", quantity: 600, rate: 275 }], [{ lines: [{ materialId: "steel-12", quantity: 500, rate: 275 }] }]).overall,
    "QUANTITY_MISMATCH"
  );
});

test("payments are records with amount ≤ balance and a reference for bank or cheque", () => {
  const base = { balance: 420000, date: "2026-12-22", today: "2026-12-22" };

  assert.ok(validatePayment({ ...base, amount: 500000, method: "CASH", reference: "" }).amount);
  assert.ok(validatePayment({ ...base, amount: 100000, method: "CHEQUE", reference: "" }).reference);
  assert.deepEqual(validatePayment({ ...base, amount: 100000, method: "CASH", reference: "" }), {});
  assert.equal(paymentStatus(1000, 0), "UNPAID");
  assert.equal(paymentStatus(1000, 400), "PARTIALLY_PAID");
  assert.equal(paymentStatus(1000, 1000), "PAID");
});

test("equipment transitions, allocation dates, rate alerts and codes", () => {
  assert.equal(canEquipment("AVAILABLE", "ALLOCATE"), true);
  assert.equal(canEquipment("IN_USE", "ALLOCATE"), false);
  assert.equal(canEquipment("UNDER_REPAIR", "BREAKDOWN"), false);
  assert.equal(canEquipment("UNDER_REPAIR", "REPAIRED"), true);
  assert.equal(nextEquipmentStatus("ALLOCATE"), "IN_USE");
  assert.equal(nextEquipmentStatus("BREAKDOWN"), "UNDER_REPAIR");
  assert.equal(nextEquipmentStatus("RELEASE"), "AVAILABLE");
  assert.ok(validateAllocation({ taskName: "T", from: "2026-12-25", to: "2026-12-20" }).to);
  assert.equal(isLargeRateChange(1420, 1570), true);
  assert.equal(isLargeRateChange(1420, 1500), false);
  assert.equal(nextCode("PO", ["PO-0018", "PO-0007"]), "PO-0019");
});
