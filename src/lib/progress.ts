/* ========================================
   VERIFIED PROGRESS CALCULATIONS
   Pure functions: only supervisor-verified quantities count.
======================================== */

export type ProgressTask = {
  plannedEffort: number;
  plannedQuantity: number | null;
  verifiedQuantity: number;
};

function roundOne(value: number) {
  return Math.round(value * 10) / 10;
}

/* Task percentage: verified quantity / planned quantity, capped at 100.
   Without a planned quantity the verified value is treated as a percentage. */

export function calculateTaskPercent(task: ProgressTask): number {
  const raw =
    task.plannedQuantity && task.plannedQuantity > 0
      ? (task.verifiedQuantity / task.plannedQuantity) * 100
      : task.verifiedQuantity;

  return roundOne(Math.max(0, Math.min(100, raw)));
}

/* Phase or project percentage, weighted by planned effort. */

export function calculateWeightedPercent(
  tasks: readonly ProgressTask[]
): number {
  const totalEffort = tasks.reduce(
    (sum, task) => sum + Math.max(0, task.plannedEffort),
    0
  );

  if (totalEffort === 0) {
    return 0;
  }

  const earned = tasks.reduce(
    (sum, task) =>
      sum + Math.max(0, task.plannedEffort) * calculateTaskPercent(task),
    0
  );

  return roundOne(earned / totalEffort);
}

/* Remaining quantity that can still be verified for a task. */

export function remainingQuantity(task: ProgressTask): number | null {
  if (!task.plannedQuantity || task.plannedQuantity <= 0) {
    return Math.max(0, 100 - task.verifiedQuantity);
  }

  return Math.max(0, task.plannedQuantity - task.verifiedQuantity);
}

/* Planned percentage of a set of tasks at a given day offset,
   assuming effort is spread evenly over each task's planned duration. */

export type PlannedTask = {
  plannedEffort: number;
  earlyStart: number | null;
  earlyFinish: number | null;
};

export function calculatePlannedPercent(
  tasks: readonly PlannedTask[],
  dayOffset: number
): number {
  const totalEffort = tasks.reduce(
    (sum, task) => sum + Math.max(0, task.plannedEffort),
    0
  );

  if (totalEffort === 0) {
    return 0;
  }

  const planned = tasks.reduce((sum, task) => {
    if (task.earlyStart === null || task.earlyFinish === null) {
      return sum;
    }

    const duration = task.earlyFinish - task.earlyStart;

    let share = 0;

    if (dayOffset >= task.earlyFinish) {
      share = 1;
    } else if (dayOffset > task.earlyStart && duration > 0) {
      share = (dayOffset - task.earlyStart) / duration;
    }

    return sum + Math.max(0, task.plannedEffort) * share;
  }, 0);

  return roundOne((planned / totalEffort) * 100);
}
