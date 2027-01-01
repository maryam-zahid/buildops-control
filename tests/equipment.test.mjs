import { test } from "node:test";
import assert from "node:assert/strict";

import { allocationErrors, equipmentActionError, equipmentStatusFor, rangesOverlap, rentError } from "../src/lib/equipment.ts";

test("equipment status follows open repairs and open allocations", () => {
  assert.equal(equipmentStatusFor(false, 0), "AVAILABLE");
  assert.equal(equipmentStatusFor(false, 2), "IN_USE");
  assert.equal(equipmentStatusFor(true, 1), "UNDER_REPAIR");
});

test("breakdown and repair are allowed only from the right status", () => {
  assert.equal(equipmentActionError("AVAILABLE", "BREAKDOWN"), null);
  assert.equal(equipmentActionError("IN_USE", "BREAKDOWN"), null);
  assert.match(equipmentActionError("UNDER_REPAIR", "BREAKDOWN"), /already under repair/);
  assert.equal(equipmentActionError("UNDER_REPAIR", "REPAIRED"), null);
  assert.match(equipmentActionError("AVAILABLE", "REPAIRED"), /Only equipment under repair/);
});

test("rented equipment needs a daily rent", () => {
  assert.equal(rentError("OWNED", null), null);
  assert.match(rentError("RENTED", null), /daily rent/);
  assert.match(rentError("RENTED", 0), /daily rent/);
  assert.equal(rentError("RENTED", 15000), null);
});

test("allocations may not overlap open allocations and need a valid range", () => {
  const open = [{ fromDate: "2027-01-10", toDate: "2027-01-15", taskName: "Excavation" }];
  assert.equal(rangesOverlap(open[0], { fromDate: "2027-01-15", toDate: "2027-01-20" }), true);
  assert.equal(rangesOverlap(open[0], { fromDate: "2027-01-16", toDate: "2027-01-20" }), false);

  assert.deepEqual(allocationErrors({ status: "IN_USE", fromDate: "2027-01-16", toDate: "2027-01-18", openAllocations: open }), {});
  assert.match(allocationErrors({ status: "IN_USE", fromDate: "2027-01-12", toDate: "2027-01-18", openAllocations: open }).fromDate, /busy from 2027-01-10 to 2027-01-15/);
  assert.match(allocationErrors({ status: "AVAILABLE", fromDate: "2027-01-12", toDate: "2027-01-11", openAllocations: [] }).toDate, /cannot be before/);
  assert.match(allocationErrors({ status: "UNDER_REPAIR", fromDate: "2027-01-20", toDate: "2027-01-21", openAllocations: open }).equipmentId, /under repair/);
});

test("equipment cannot be allocated to completed projects or tasks", async () => {
  const { taskAllocationError } = await import("../src/lib/equipment.ts");
  assert.equal(taskAllocationError("PLANNING", "NOT_STARTED"), null);
  assert.equal(taskAllocationError("ACTIVE", "IN_PROGRESS"), null);
  assert.match(taskAllocationError("COMPLETED", "IN_PROGRESS"), /project is completed/);
  assert.match(taskAllocationError("ACTIVE", "COMPLETED"), /task is completed/);
});
