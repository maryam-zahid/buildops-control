import test from "node:test";
import assert from "node:assert/strict";

import { calculateDelayImpact, downstreamTasks } from "../src/lib/delay-impact.ts";

// SRS Module 2 foundation network (days): A2 -> B4 -> C2 -> D5 (critical) / E3 (float 2) -> F1 -> G3 (float 1) / H4 -> I6.
const tasks = [
  ["A", 2], ["B", 4], ["C", 2], ["D", 5], ["E", 3], ["F", 1], ["G", 3], ["H", 4], ["I", 6],
].map(([id, durationDays]) => ({ id, durationDays }));
const deps = [
  ["A", "B"], ["B", "C"], ["C", "D"], ["C", "E"], ["D", "F"], ["E", "F"], ["F", "G"], ["F", "H"], ["G", "I"], ["H", "I"],
].map(([predecessorId, successorId]) => ({ predecessorId, successorId }));

test("SRS example: sleeves (E) float 2, delay 3 -> project +1 day and E becomes critical", () => {
  const impact = calculateDelayImpact(tasks, deps, "E", 3);
  assert.equal(impact.taskFloat, 2);
  assert.equal(impact.taskWasCritical, false);
  assert.equal(impact.absorbedByFloat, 2);
  assert.equal(impact.baseProjectDuration, 24);
  assert.equal(impact.newProjectDuration, 25);
  assert.equal(impact.projectImpactDays, 1);
  const f = impact.affected.find((task) => task.id === "F");
  assert.deepEqual([f.startShiftDays, f.finishShiftDays], [1, 1]);
});

test("delay fully absorbed by float: successors do not move, project unchanged", () => {
  const impact = calculateDelayImpact(tasks, deps, "E", 2);
  assert.equal(impact.projectImpactDays, 0);
  assert.ok(impact.affected.every((task) => task.startShiftDays === 0));
});

test("critical task delay moves every successor and the project day for day", () => {
  const impact = calculateDelayImpact(tasks, deps, "D", 4);
  assert.equal(impact.taskWasCritical, true);
  assert.equal(impact.absorbedByFloat, 0);
  assert.equal(impact.projectImpactDays, 4);
  assert.deepEqual(impact.affected.map((t) => t.id), ["F", "G", "H", "I"]);
  assert.ok(impact.affected.every((t) => t.startShiftDays === 4));
});

test("float on the delayed task and on successors is respected", () => {
  // G has 1 day of float: a 2-day delay moves I (and the project) by 1 day.
  const g = calculateDelayImpact(tasks, deps, "G", 2);
  assert.equal(g.taskFloat, 1);
  assert.equal(g.projectImpactDays, 1);
  assert.equal(g.affected.find((t) => t.id === "I").startShiftDays, 1);

  // E's successors F..I are already critical, so none "becomes" critical.
  const e = calculateDelayImpact(tasks, deps, "E", 2);
  assert.ok(e.affected.every((t) => !t.becomesCritical));

  // A critical delay shifts everything equally; floats elsewhere stay the same.
  const a = calculateDelayImpact(tasks, deps, "A", 1);
  assert.equal(a.affected.find((t) => t.id === "G").floatAfter, 1);
  assert.equal(a.affected.find((t) => t.id === "E").becomesCritical, false);
});

test("downstream lists every reachable successor once; unknown task gives null", () => {
  assert.deepEqual(downstreamTasks(deps, "C"), ["D", "E", "F", "G", "H", "I"]);
  assert.deepEqual(downstreamTasks(deps, "I"), []);
  assert.equal(calculateDelayImpact(tasks, deps, "Z", 3), null);
});

test("becomesCritical: a parallel branch with float turns critical when its float is used up", () => {
  // X(5) -> Z and Y(2) -> W(1) -> Z: Y and W have 2 days of float.
  // Delay Y by 2: W loses its float (becomes critical), project unchanged; delay 3: project +1.
  const t = [{ id: "X", durationDays: 5 }, { id: "Y", durationDays: 2 }, { id: "W", durationDays: 1 }, { id: "Z", durationDays: 1 }];
  const d = [{ predecessorId: "X", successorId: "Z" }, { predecessorId: "Y", successorId: "W" }, { predecessorId: "W", successorId: "Z" }];
  const two = calculateDelayImpact(t, d, "Y", 2);
  assert.equal(two.projectImpactDays, 0);
  const w = two.affected.find((task) => task.id === "W");
  assert.equal(w.floatBefore, 2);
  assert.equal(w.floatAfter, 0);
  assert.equal(w.becomesCritical, true);
  assert.equal(calculateDelayImpact(t, d, "Y", 3).projectImpactDays, 1);
});
