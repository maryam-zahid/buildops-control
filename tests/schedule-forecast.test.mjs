import test from "node:test";
import assert from "node:assert/strict";

import { calculateForecast, daysBetween } from "../src/lib/cpm.ts";

// SRS Module 2 foundation example (days): A2 -> B4 -> C2 -> (D5, E3) -> F1.
const deps = [
  ["A", "B"], ["B", "C"], ["C", "D"], ["C", "E"], ["D", "F"], ["E", "F"],
].map(([predecessorId, successorId]) => ({ predecessorId, successorId }));

const base = (id, durationDays, extra = {}) => ({
  id,
  durationDays,
  status: "NOT_STARTED",
  progressPercent: 0,
  actualStartOffset: null,
  actualFinishOffset: null,
  ...extra,
});

const network = () => [
  base("A", 2), base("B", 4), base("C", 2), base("D", 5), base("E", 3), base("F", 1),
];

test("forecast equals the CPM plan at day 0 with no progress", () => {
  const result = calculateForecast(network(), deps, 0);
  assert.equal(result.plannedDuration, 14);
  assert.equal(result.forecastDuration, 14);
  assert.equal(result.slipDays, 0);
});

test("unstarted work cannot be forecast to start before today", () => {
  // Day 5 and nothing done: A (2 days) now runs days 5-6, project slips 5 days.
  const result = calculateForecast(network(), deps, 5);
  const a = result.tasks.find((task) => task.id === "A");
  assert.equal(a.forecastStart, 5);
  assert.equal(a.forecastFinish, 7);
  assert.equal(result.forecastDuration, 19);
  assert.equal(result.slipDays, 5);
});

test("completed tasks use actual finish; started tasks need the remaining share", () => {
  const tasks = network().map((task) => {
    if (task.id === "A") return { ...task, status: "COMPLETED", progressPercent: 100, actualStartOffset: 0, actualFinishOffset: 1 };
    if (task.id === "B") return { ...task, status: "IN_PROGRESS", progressPercent: 50, actualStartOffset: 2 };
    return task;
  });

  // Today = day 4: B has 50% of 4 days left = 2 days -> finishes at 6 (on plan).
  const result = calculateForecast(tasks, deps, 4);
  const b = result.tasks.find((task) => task.id === "B");
  assert.equal(b.forecastFinish, 6);
  assert.equal(result.forecastDuration, 14);
});

test("a late critical task pushes the project; a task with float does not", () => {
  // E has 2 days float. Day 8, C done on time, E started late with 3 days left,
  // D has 5 days left. D (critical) drives: 8 + 5 = 13, F = 14 -> no slip.
  const tasks = network().map((task) => {
    if (["A", "B", "C"].includes(task.id)) return { ...task, status: "COMPLETED", progressPercent: 100, actualFinishOffset: { A: 1, B: 5, C: 7 }[task.id] };
    return task;
  });
  assert.equal(calculateForecast(tasks, deps, 8).slipDays, 0);

  // Same day, but D still has not started at day 10: 10 + 5 + 1 = 16 -> 2 days late.
  assert.equal(calculateForecast(tasks, deps, 10).slipDays, 2);
});

test("an unfinished task at 100% is forecast to finish no earlier than today", () => {
  const tasks = [base("A", 3, { status: "IN_PROGRESS", progressPercent: 100, actualStartOffset: 0 })];
  assert.equal(calculateForecast(tasks, [], 6).forecastDuration, 7);

  // Awaiting its hold-point inspection: still unfinished, so not before today.
  const awaiting = [base("A", 3, { status: "AWAITING_INSPECTION", progressPercent: 100, actualStartOffset: 0 })];
  assert.equal(calculateForecast(awaiting, [], 6).forecastDuration, 7);
});

test("daysBetween counts whole UTC calendar days", () => {
  assert.equal(daysBetween(new Date("2027-01-04"), new Date("2027-01-14")), 10);
  assert.equal(daysBetween(new Date("2027-01-14"), new Date("2027-01-04")), -10);
});
