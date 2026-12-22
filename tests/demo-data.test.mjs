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
