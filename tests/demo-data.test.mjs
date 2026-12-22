import { test } from "node:test";
import assert from "node:assert/strict";

import { boqTotal, createDraftCostState, createLockedCostState } from "../src/demo/boq.ts";
import { decideBudgetChange, lockBoq, nextBudgetChangeCode, saveBoqItem } from "../src/demo/cost-state.ts";
import { addMaterialRequest, addMovement, createProcurementState, stockRows } from "../src/demo/procurement.ts";
import { demoMaterials } from "../src/demo/materials.ts";

/* Demo datasets must agree across screens (BOQ, Estimated Cost,
   Versions, Budget Changes; Stock, Dashboard, Material Requests). */

test("locked baseline equals the BOQ total and version history adds up", () => {
  const state = createLockedCostState();
  const [v2, v1] = state.versions;

  assert.equal(v2.total, boqTotal(state.items));
  assert.equal(v2.total - v1.total, v2.changeFromPrevious);

  const approved = state.budgetChanges
    .filter((change) => change.status === "APPROVED")
    .reduce((sum, change) => sum + change.amount, 0);

  assert.equal(approved, v2.changeFromPrevious);
  assert.equal(v2.changes.reduce((sum, change) => sum + change.newTotal - change.previousTotal, 0), approved);
});

test("BOQ rate lines use the shared material catalogue", () => {
  const names = new Set(demoMaterials.map((material) => material.name));

  for (const item of createLockedCostState().items) {
    for (const line of item.rateLines) {
      assert.ok(names.has(line.materialName), `${item.code} uses ${line.materialName}`);
    }
  }
});

test("approving a budget change creates the next version with the new total", () => {
  const state = createLockedCostState();
  const before = boqTotal(state.items);
  const next = decideBudgetChange(state, "bcr-4", "APPROVED", "OK", "Bilal Ahmed", "2026-12-22");

  assert.equal(next.version, 3);
  assert.equal(next.versions[0].total, before + 312000);
  assert.equal(boqTotal(next.items), before + 312000);
  assert.equal(next.versions[1].status, "SUPERSEDED");
  assert.equal(nextBudgetChangeCode(next), "BCR-005");
});

test("rejecting keeps the baseline; decided changes cannot be decided again", () => {
  const state = createLockedCostState();
  const rejected = decideBudgetChange(state, "bcr-4", "REJECTED", "No", "Bilal Ahmed", "2026-12-22");

  assert.equal(rejected.version, 2);
  assert.equal(boqTotal(rejected.items), boqTotal(state.items));
  assert.equal(decideBudgetChange(rejected, "bcr-4", "APPROVED", null, "Bilal Ahmed", "2026-12-22"), rejected);
});

test("draft BOQ can be edited, then locked as version 1; locked BOQ ignores edits", () => {
  const draft = createDraftCostState();
  const item = { ...draft.items[0], quantity: draft.items[0].quantity + 100 };
  const edited = saveBoqItem(draft, item);
  const locked = lockBoq(edited, "Bilal Ahmed", "2026-12-22");

  assert.equal(locked.stage, "LOCKED");
  assert.equal(locked.versions[0].version, 1);
  assert.equal(locked.versions[0].total, boqTotal(edited.items));
  assert.equal(saveBoqItem(locked, { ...item, quantity: 1 }), locked);
});

test("stock rows match the R1–R3 design figures", () => {
  const rows = new Map(stockRows(createProcurementState()).map((row) => [row.material.id, row]));

  assert.equal(rows.get("cement").available, 140);
  assert.equal(rows.get("cement").shortBy, 280);
  assert.equal(rows.get("steel-12").available, 2150);
  assert.equal(rows.get("bricks").available, 9000);
  assert.equal(rows.get("sand").shortBy, 0);
  assert.equal([...rows.values()].filter((row) => row.shortBy > 0).length, 4);
});

test("an issue reduces available stock; a new request gets the next MR code", () => {
  const state = createProcurementState();
  const issued = addMovement(state, {
    materialId: "cement", type: "ISSUED", quantity: 40, date: "2026-12-22",
    taskName: "Plaster – 1st floor", reference: null, note: null, byName: "Hamza Javed",
  });

  assert.equal(stockRows(issued).find((row) => row.material.id === "cement").available, 100);

  const { state: withRequest } = addMaterialRequest(issued, {
    date: "2026-12-22", neededBy: "2027-01-05", reason: null, status: "PENDING_APPROVAL",
    requestedByName: "Hamza Javed", decidedByName: null, decidedAt: null, decisionNote: null, poCode: null,
    lines: [{ materialId: "cement", quantity: 300, availableAtRequest: 100 }],
  });

  assert.equal(withRequest.requests[0].code, "MR-0035");
});

/* ---------- Procurement II, finance and tasks ---------- */

import { invoiceSummaries, createPurchaseOrder, issuePurchaseOrder, recordGoodsReceipt, receiptsFor, rateAlerts, openPurchaseOrders } from "../src/demo/procurement.ts";
import { demoSevenDayNeed } from "../src/demo/procurement.ts";
import { sevenDayNeedFromTasks } from "../src/demo/tasks.ts";

test("every RECEIVED stock movement comes from a goods receipt of a received PO line", () => {
  const state = createProcurementState();
  const received = state.movements.filter((movement) => movement.type === "RECEIVED");
  const accepted = state.receipts.flatMap((receipt) => receipt.lines.map((line) => ({ ...line, code: receipt.code })));

  assert.equal(received.length, accepted.length);

  for (const movement of received) {
    const [grn] = movement.reference.split(" · ");
    const line = accepted.find((item) => item.code === grn && item.materialId === movement.materialId);

    assert.ok(line, `${movement.reference} ${movement.materialId}`);
    assert.equal(line.accepted, movement.quantity);
  }
});

test("seven-day need equals the material needs of upcoming demo tasks", () => {
  const fromTasks = sevenDayNeedFromTasks();

  for (const [materialId, need] of Object.entries(demoSevenDayNeed)) {
    assert.equal(fromTasks[materialId] ?? 0, need, materialId);
  }
});

test("dashboard figures come from the shared state: open POs, one mismatch, rate alerts", () => {
  const state = createProcurementState();

  assert.deepEqual(openPurchaseOrders(state).map((order) => order.code).sort(), ["PO-0014", "PO-0016", "PO-0017", "PO-0018"]);

  const recorded = invoiceSummaries(state).filter((summary) => summary.invoice.status === "RECORDED");
  assert.deepEqual(recorded.filter((summary) => summary.match.overall !== "MATCHED").map((summary) => summary.invoice.supplierInvoiceNo), ["INV-5521"]);
  assert.equal(rateAlerts(state).find((alert) => alert.material.id === "bricks").change, 6.7);

  for (const summary of invoiceSummaries(state).filter((item) => item.invoice.status === "APPROVED")) {
    assert.equal(summary.match.overall, "MATCHED", summary.invoice.code);
    assert.ok(summary.paid <= summary.total);
  }
});

test("MR → PO → issue → receipt updates the request, PO status and stock", () => {
  let state = createProcurementState();
  const before = stockRows(state).find((row) => row.material.id === "steel-12").available;
  const created = createPurchaseOrder(state, {
    supplierId: "sup-bismillah",
    mrCode: "MR-0032",
    orderDate: "2026-12-22",
    expectedOn: "2026-12-30",
    lines: [{ materialId: "steel-12", quantity: 3000, rate: 275 }],
    note: null,
    createdByName: "Test",
  });

  state = created.state;
  assert.equal(created.code, "PO-0019");
  assert.equal(state.requests.find((request) => request.code === "MR-0032").status, "ORDERED");

  state = issuePurchaseOrder(state, created.code, "2026-12-22");
  const receipt = recordGoodsReceipt(state, {
    poCode: created.code,
    date: "2026-12-22",
    receivedByName: "Test",
    vehicleNo: null,
    lines: [{ materialId: "steel-12", accepted: 1000, rejected: 20, rejectReason: "Bent bars" }],
  });

  state = receipt.state;
  assert.equal(receipt.code, "GRN-0014");
  assert.equal(state.purchaseOrders.find((order) => order.code === created.code).status, "PARTIALLY_RECEIVED");
  assert.equal(receiptsFor(state, created.code).length, 1);
  assert.equal(stockRows(state).find((row) => row.material.id === "steel-12").available, before + 1000);
});

/* ---------- Drawings, quality, readiness and delays ---------- */

import { createProjectRecordsState, decideVersion, recordInspection, updateRfi, getDrawing } from "../src/demo/project-records.ts";
import { evaluateReadiness, dueInspections } from "../src/demo/readiness.ts";
import { drawingState } from "../src/lib/project-rules.ts";

const statusOf = (rows, code) => rows.find((row) => row.task.code === code).status;

test("readiness board: 2 ready, 3 at risk, 3 blocked from the shared demo data", () => {
  const rows = evaluateReadiness(createProcurementState(), createProjectRecordsState(), "2026-12-22");
  const count = (status) => rows.filter((row) => row.status === status).length;

  assert.deepEqual([count("READY"), count("AT_RISK"), count("BLOCKED")], [2, 3, 3]);
  assert.equal(statusOf(rows, "T-22"), "AT_RISK");
  assert.equal(statusOf(rows, "T-23"), "BLOCKED");
  assert.equal(statusOf(rows, "T-41"), "BLOCKED");
});

test("closing the blocking RFI and receiving crush unblocks T-23 only as far as its other checks allow", () => {
  let records = createProjectRecordsState();
  records = updateRfi(records, "RFI-013", "ANSWER", "C7 is 300×600; S-04 v2 will follow.", "Architect", "2026-12-22");
  let rows = evaluateReadiness(createProcurementState(), records, "2026-12-22");
  // Crush is still short with PO-0018 due after the start, so T-23 stays blocked.
  assert.equal(statusOf(rows, "T-23"), "BLOCKED");
  assert.equal(rows.find((row) => row.task.code === "T-23").checks.find((check) => check.key === "RFI").state, "OK");
});

test("a passed re-inspection resolves open defects and the task leaves the quality block", () => {
  const records = createProjectRecordsState();
  const result = recordInspection(records, {
    taskId: "t-31",
    type: "MASONRY",
    date: "2026-12-22",
    inspectorName: "Test",
    checks: [{ key: "a", label: "A", ok: true, note: "" }],
    photoCount: 0,
    note: null,
  });

  assert.deepEqual(result.resolved.sort(), ["DEF-0007", "DEF-0008"]);
  assert.equal(result.state.defects.filter((defect) => defect.status === "OPEN").length, 0);
  assert.ok(!dueInspections(result.state, "2026-12-22").some((task) => task.code === "T-31"));
});

test("drawing S-04 v2 becomes current only after PM and Client approve", () => {
  let records = createProjectRecordsState();
  records = decideVersion(records, "dr-s04", 2, "PM", "APPROVED", "", "2026-12-22");
  assert.equal(drawingState(getDrawing(records, "S-04").versions).approved.number, 1);
  records = decideVersion(records, "dr-s04", 2, "CLIENT", "APPROVED", "", "2026-12-22");
  assert.equal(drawingState(getDrawing(records, "S-04").versions).approved.number, 2);
});

/* ---------- Cost reports ---------- */

import { budgetByPhase, costHeadline, clientCashFlow, supplierPayables } from "../src/demo/cost-reports.ts";

test("cost reports agree with the BOQ baseline, POs, payments and billing", () => {
  const cost = createLockedCostState();
  const procurement = createProcurementState();
  const records = createProjectRecordsState();
  const all = { phase: "ALL", from: "", to: "" };
  const headline = costHeadline(cost, procurement, records);

  assert.equal(headline.budget, boqTotal(cost.items));
  assert.equal(budgetByPhase(cost, procurement, records, all).reduce((sum, row) => sum + row.budget, 0), headline.budget);
  assert.equal(supplierPayables(procurement, all, "2026-12-22").reduce((sum, row) => sum + row.paid, 0), 1780000);

  const cash = clientCashFlow(procurement, records, all, "2026-12-22");
  assert.deepEqual([cash.billed, cash.received, cash.overdue], [24000000, 15000000, 3000000]);
});

test("approving BCR-004 raises the cost report budget by 312,000", () => {
  const before = costHeadline(createLockedCostState(), createProcurementState(), createProjectRecordsState()).budget;
  const approved = decideBudgetChange(createLockedCostState(), "bcr-4", "APPROVED", "ok", "PM", "2026-12-22");

  assert.equal(costHeadline(approved, createProcurementState(), createProjectRecordsState()).budget - before, 312000);
});
