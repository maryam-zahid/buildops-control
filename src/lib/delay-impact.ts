/* ========================================
   DELAY SCHEDULE IMPACT (MODULE 9, SRS 6.9 section 8)
   Pure functions: no database or framework imports,
   so they can be tested with node:test.

   The delayed task's duration is extended by the delay days and the
   Critical Path Method is run again on the same network:
   - project impact = new project duration − old duration
     (equals max(0, delay − total float) for a single delay);
   - affected successors = every task downstream of the delayed task,
     with how far its start moves; float absorbs part or all of it;
   - a successor that had float but now has none "becomes critical".
   Example (SRS): sleeves float 2 days, delay 3 days → project +1 day.
======================================== */

import { calculateCriticalPath, type CpmDependency, type CpmTask } from "@/lib/cpm";

export type AffectedTask = {
  id: string;
  startShiftDays: number;
  finishShiftDays: number;
  floatBefore: number;
  floatAfter: number;
  becomesCritical: boolean;
};

export type DelayImpact = {
  delayDays: number;
  taskFloat: number;
  taskWasCritical: boolean;
  /* Days the delay uses from the task's float. */
  absorbedByFloat: number;
  projectImpactDays: number;
  baseProjectDuration: number;
  newProjectDuration: number;
  affected: AffectedTask[];
};

/* Every task reachable from the delayed task through successors. */
export function downstreamTasks(dependencies: readonly CpmDependency[], taskId: string): string[] {
  const successors = new Map<string, string[]>();
  for (const dependency of dependencies) {
    successors.set(dependency.predecessorId, [...(successors.get(dependency.predecessorId) ?? []), dependency.successorId]);
  }

  const seen = new Set<string>();
  const order: string[] = [];
  const queue = [...(successors.get(taskId) ?? [])];

  while (queue.length > 0) {
    const id = queue.shift() as string;
    if (seen.has(id) || id === taskId) continue;
    seen.add(id);
    order.push(id);
    queue.push(...(successors.get(id) ?? []));
  }

  return order;
}

export function calculateDelayImpact(
  tasks: readonly CpmTask[],
  dependencies: readonly CpmDependency[],
  delayedTaskId: string,
  delayDays: number
): DelayImpact | null {
  if (!tasks.some((task) => task.id === delayedTaskId)) {
    return null;
  }

  const days = Math.max(0, Math.round(delayDays));
  const base = calculateCriticalPath(tasks, dependencies);
  const delayed = calculateCriticalPath(
    tasks.map((task) => (task.id === delayedTaskId ? { ...task, durationDays: task.durationDays + days } : task)),
    dependencies
  );

  const before = new Map(base.tasks.map((task) => [task.id, task]));
  const after = new Map(delayed.tasks.map((task) => [task.id, task]));
  const own = before.get(delayedTaskId)!;

  const affected = downstreamTasks(dependencies, delayedTaskId).map((id) => {
    const b = before.get(id)!;
    const a = after.get(id)!;
    return {
      id,
      startShiftDays: a.earlyStart - b.earlyStart,
      finishShiftDays: a.earlyFinish - b.earlyFinish,
      floatBefore: b.totalFloat,
      floatAfter: a.totalFloat,
      becomesCritical: a.isCritical && !b.isCritical,
    };
  });

  const projectImpactDays = delayed.projectDuration - base.projectDuration;

  return {
    delayDays: days,
    taskFloat: own.totalFloat,
    taskWasCritical: own.isCritical,
    absorbedByFloat: Math.min(days, own.totalFloat),
    projectImpactDays,
    baseProjectDuration: base.projectDuration,
    newProjectDuration: delayed.projectDuration,
    affected,
  };
}
