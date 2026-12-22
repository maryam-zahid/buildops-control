import { test } from "node:test";
import assert from "node:assert/strict";

import {
  canConfirmDelay,
  canRfi,
  clientInvoiceStatus,
  displayVersionStatus,
  drawingState,
  inspectionResult,
  materialCheck,
  readinessStatus,
  validateClientInvoice,
  validateCostEntry,
  validateInspection,
  validateRfi,
  versionStatus,
} from "../src/lib/project-rules.ts";

const v = (number, pmDecision, clientDecision) => ({ number, pmDecision, clientDecision });

test("a drawing version is approved only when both the PM and the Client approve", () => {
  assert.equal(versionStatus(v(1, "APPROVED", "PENDING")), "UNDER_REVIEW");
  assert.equal(versionStatus(v(1, "APPROVED", "APPROVED")), "APPROVED");
  assert.equal(versionStatus(v(1, "APPROVED", "CHANGES_REQUESTED")), "CHANGES_REQUESTED");

  const versions = [v(1, "APPROVED", "APPROVED"), v(2, "PENDING", "PENDING")];
  const state = drawingState(versions);

  assert.equal(state.approved.number, 1);
  assert.equal(state.pending.number, 2);
  assert.equal(state.canUpload, false);
  assert.equal(displayVersionStatus(versions[0], [...versions, v(3, "APPROVED", "APPROVED")]), "SUPERSEDED");
});

test("inspection passes only when every item is OK; Not OK needs a description", () => {
  assert.equal(inspectionResult([{ ok: true }, { ok: true }]), "PASS");
  assert.equal(inspectionResult([{ ok: true }, { ok: false }]), "FAIL");
  assert.equal(inspectionResult([]), "FAIL");

  const errors = validateInspection({ taskId: "t", type: "MASONRY", date: "2026-12-22", today: "2026-12-22", checks: [{ ok: null, note: "" }, { ok: false, note: "" }, { ok: true, note: "" }] });

  assert.ok(errors["check-0"]);
  assert.ok(errors["check-1"]);
  assert.equal(errors["check-2"], undefined);
});

test("RFI: assignee answers a raised RFI; requester closes or follows up an answered one", () => {
  assert.equal(canRfi("RAISED", "ANSWER", true, false), true);
  assert.equal(canRfi("RAISED", "ANSWER", false, true), false);
  assert.equal(canRfi("ANSWERED", "CLOSE", false, true), true);
  assert.equal(canRfi("ANSWERED", "FOLLOW_UP", true, false), false);
  assert.equal(canRfi("CLOSED", "CLOSE", false, true), false);
  assert.ok(validateRfi({ subject: "abc", question: "short", assignedTo: "" }).question);
});

test("readiness: worst check wins; material supply rules", () => {
  assert.equal(readinessStatus([{ state: "OK" }, { state: "OK" }]), "READY");
  assert.equal(readinessStatus([{ state: "OK" }, { state: "RISK" }]), "AT_RISK");
  assert.equal(readinessStatus([{ state: "RISK" }, { state: "BLOCKED" }]), "BLOCKED");

  const base = { need: 420, free: 140, requiredBy: "2026-12-23", approvedRequestCode: null };

  assert.equal(materialCheck({ ...base, free: 500, openOrders: [] }).state, "OK");
  assert.equal(materialCheck({ ...base, openOrders: [{ code: "PO-0014", expectedOn: "2026-12-20", outstanding: 500 }] }).state, "RISK");
  assert.equal(materialCheck({ ...base, openOrders: [{ code: "PO-0018", expectedOn: "2026-12-29", outstanding: 500 }] }).state, "BLOCKED");
  assert.equal(materialCheck({ ...base, openOrders: [], approvedRequestCode: "MR-0032" }).state, "RISK");
  assert.equal(materialCheck({ ...base, openOrders: [] }).state, "BLOCKED");
});

test("delays need a confirmed cause; client invoice status and cost validation", () => {
  assert.equal(canConfirmDelay([{ status: "SUGGESTED" }]), false);
  assert.equal(canConfirmDelay([{ status: "SUGGESTED" }, { status: "CONFIRMED" }]), true);
  assert.equal(clientInvoiceStatus(6000000, 6000000, "2026-12-15", "2026-12-22"), "PAID");
  assert.equal(clientInvoiceStatus(6000000, 3000000, "2026-12-15", "2026-12-22"), "OVERDUE");
  assert.equal(clientInvoiceStatus(6000000, 0, "2026-12-30", "2026-12-22"), "UNPAID");
  assert.ok(validateClientInvoice({ milestone: "Roof slab", amount: 30000000, issuedOn: "2026-12-22", dueOn: "2026-12-30", remainingContract: 24000000 }).amount);
  assert.ok(validateCostEntry({ boqItemCode: "", type: "LABOUR", amount: 0, date: "2026-12-23", today: "2026-12-22", description: "x" }).date);
});
