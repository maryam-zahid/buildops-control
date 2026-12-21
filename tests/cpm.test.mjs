import test from "node:test";
import assert from "node:assert/strict";

import {
  calculateCriticalPath,
  wouldCreateCycle,
  addDays,
  CpmCycleError,
} from "../src/lib/cpm.ts";

// CPM network from the approved D1 document (activities A-K, durations in weeks)

const D1_NETWORK = [
  { id: "A", durationDays: 4, pred: [], es: 0, ef: 4, ls: 0, lf: 4, tf: 0 },
  { id: "B", durationDays: 4, pred: ["A"], es: 4, ef: 8, ls: 4, lf: 8, tf: 0 },
  { id: "C", durationDays: 4, pred: ["B"], es: 8, ef: 12, ls: 8, lf: 12, tf: 0 },
  { id: "D", durationDays: 5, pred: ["C"], es: 12, ef: 17, ls: 16, lf: 21, tf: 4 },
  { id: "E", durationDays: 4, pred: ["C"], es: 12, ef: 16, ls: 12, lf: 16, tf: 0 },
  { id: "F", durationDays: 5, pred: ["E"], es: 16, ef: 21, ls: 16, lf: 21, tf: 0 },
  { id: "G", durationDays: 5, pred: ["C"], es: 12, ef: 17, ls: 16, lf: 21, tf: 4 },
  { id: "H", durationDays: 4, pred: ["D", "F", "G"], es: 21, ef: 25, ls: 21, lf: 25, tf: 0 },
  { id: "I", durationDays: 2, pred: ["H"], es: 25, ef: 27, ls: 25, lf: 27, tf: 0 },
  { id: "J", durationDays: 3, pred: ["I"], es: 27, ef: 30, ls: 27, lf: 30, tf: 0 },
  { id: "K", durationDays: 2, pred: ["J"], es: 30, ef: 32, ls: 30, lf: 32, tf: 0 },
];

const tasks = D1_NETWORK.map(({ id, durationDays }) => ({ id, durationDays }));

const dependencies = D1_NETWORK.flatMap((activity) =>
  activity.pred.map((predecessorId) => ({
    predecessorId,
    successorId: activity.id,
  }))
);

test("matches every ES, EF, LS, LF and float value in the D1 CPM table", () => {
  const result = calculateCriticalPath(tasks, dependencies);

  assert.equal(result.projectDuration, 32);

  for (const expected of D1_NETWORK) {
    const actual = result.tasks.find((task) => task.id === expected.id);

    assert.deepEqual(
      [actual.earlyStart, actual.earlyFinish, actual.lateStart, actual.lateFinish, actual.totalFloat],
      [expected.es, expected.ef, expected.ls, expected.lf, expected.tf],
      `activity ${expected.id}`
    );
  }
});

test("identifies the D1 critical path A-B-C-E-F-H-I-J-K", () => {
  const result = calculateCriticalPath(tasks, dependencies);

  const critical = result.tasks
    .filter((task) => task.isCritical)
    .map((task) => task.id)
    .join("-");

  assert.equal(critical, "A-B-C-E-F-H-I-J-K");
});

test("detects circular dependencies before and during calculation", () => {
  assert.equal(wouldCreateCycle(dependencies, "K", "A"), true);
  assert.equal(wouldCreateCycle(dependencies, "A", "A"), true);
  assert.equal(wouldCreateCycle(dependencies, "A", "D"), false);

  assert.throws(
    () => calculateCriticalPath(tasks, [...dependencies, { predecessorId: "K", successorId: "A" }]),
    CpmCycleError
  );
});

test("handles tasks without dependencies and empty plans", () => {
  assert.deepEqual(calculateCriticalPath([], []), { projectDuration: 0, tasks: [] });

  const result = calculateCriticalPath(
    [{ id: "X", durationDays: 5 }, { id: "Y", durationDays: 3 }],
    []
  );

  assert.equal(result.projectDuration, 5);
  assert.equal(result.tasks.find((task) => task.id === "Y").totalFloat, 2);
});

test("adds calendar days in UTC", () => {
  assert.equal(addDays(new Date("2027-01-30T00:00:00Z"), 3).toISOString().slice(0, 10), "2027-02-02");
});
