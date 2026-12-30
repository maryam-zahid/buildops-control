/* ========================================
   CRITICAL PATH METHOD (CPM)
   Pure functions: no database or framework imports,
   so they can be tested with node:test.
======================================== */

export type CpmTask = {
  id: string;
  durationDays: number;
};

export type CpmDependency = {
  predecessorId: string;
  successorId: string;
};

export type CpmTaskResult = {
  id: string;
  earlyStart: number;
  earlyFinish: number;
  lateStart: number;
  lateFinish: number;
  totalFloat: number;
  isCritical: boolean;
};

export type CpmResult = {
  projectDuration: number;
  tasks: CpmTaskResult[];
};

export class CpmCycleError extends Error {
  taskIds: string[];

  constructor(taskIds: string[]) {
    super("The task dependencies contain a circular loop.");
    this.name = "CpmCycleError";
    this.taskIds = taskIds;
  }
}

/* Finish-to-Start network: forward pass, backward pass and float. */

export function calculateCriticalPath(
  tasks: readonly CpmTask[],
  dependencies: readonly CpmDependency[]
): CpmResult {
  const durations = new Map<string, number>();
  const predecessors = new Map<string, string[]>();
  const successors = new Map<string, string[]>();

  for (const task of tasks) {
    durations.set(task.id, Math.max(0, task.durationDays));
    predecessors.set(task.id, []);
    successors.set(task.id, []);
  }

  for (const dependency of dependencies) {
    if (
      !durations.has(dependency.predecessorId) ||
      !durations.has(dependency.successorId)
    ) {
      continue;
    }

    predecessors.get(dependency.successorId)?.push(dependency.predecessorId);
    successors.get(dependency.predecessorId)?.push(dependency.successorId);
  }

  // Topological order (Kahn). Tasks left over belong to a cycle.

  const inDegree = new Map<string, number>();

  for (const task of tasks) {
    inDegree.set(task.id, predecessors.get(task.id)?.length ?? 0);
  }

  const queue = tasks
    .filter((task) => inDegree.get(task.id) === 0)
    .map((task) => task.id);

  const order: string[] = [];

  while (queue.length > 0) {
    const id = queue.shift() as string;
    order.push(id);

    for (const successorId of successors.get(id) ?? []) {
      const remaining = (inDegree.get(successorId) ?? 0) - 1;
      inDegree.set(successorId, remaining);

      if (remaining === 0) {
        queue.push(successorId);
      }
    }
  }

  if (order.length !== tasks.length) {
    const ordered = new Set(order);

    throw new CpmCycleError(
      tasks.filter((task) => !ordered.has(task.id)).map((task) => task.id)
    );
  }

  // Forward pass

  const earlyStart = new Map<string, number>();
  const earlyFinish = new Map<string, number>();

  for (const id of order) {
    const start = Math.max(
      0,
      ...(predecessors.get(id) ?? []).map(
        (predecessorId) => earlyFinish.get(predecessorId) ?? 0
      )
    );

    earlyStart.set(id, start);
    earlyFinish.set(id, start + (durations.get(id) ?? 0));
  }

  const projectDuration = Math.max(0, ...earlyFinish.values());

  // Backward pass

  const lateStart = new Map<string, number>();
  const lateFinish = new Map<string, number>();

  for (const id of [...order].reverse()) {
    const next = successors.get(id) ?? [];

    const finish =
      next.length > 0
        ? Math.min(
            ...next.map((successorId) => lateStart.get(successorId) ?? 0)
          )
        : projectDuration;

    lateFinish.set(id, finish);
    lateStart.set(id, finish - (durations.get(id) ?? 0));
  }

  return {
    projectDuration,

    tasks: order.map((id) => {
      const totalFloat = (lateStart.get(id) ?? 0) - (earlyStart.get(id) ?? 0);

      return {
        id,
        earlyStart: earlyStart.get(id) ?? 0,
        earlyFinish: earlyFinish.get(id) ?? 0,
        lateStart: lateStart.get(id) ?? 0,
        lateFinish: lateFinish.get(id) ?? 0,
        totalFloat,
        isCritical: totalFloat === 0,
      };
    }),
  };
}

/* ========================================
   FORECAST (STATUS-DATE SCHEDULE)
   The CPM plan above assumes every task starts as early as possible.
   The forecast re-runs the forward pass from today's situation:
   - completed tasks finish on their actual finish date;
   - started tasks still need their remaining share of the duration;
   - nothing that is unfinished can finish before today.
   Offsets are days from the project start; finish offsets are
   exclusive (a task on day 0 with duration 2 finishes at offset 2).
======================================== */

export type ForecastTask = CpmTask & {
  status: "NOT_STARTED" | "IN_PROGRESS" | "AWAITING_INSPECTION" | "COMPLETED";
  progressPercent: number;
  actualStartOffset: number | null;
  actualFinishOffset: number | null;
};

export type ForecastTaskResult = {
  id: string;
  forecastStart: number;
  forecastFinish: number;
  /* Forecast finish minus planned (CPM) early finish. */
  slipDays: number;
};

export type ForecastResult = {
  plannedDuration: number;
  forecastDuration: number;
  slipDays: number;
  tasks: ForecastTaskResult[];
};

export function calculateForecast(
  tasks: readonly ForecastTask[],
  dependencies: readonly CpmDependency[],
  todayOffset: number
): ForecastResult {
  const plan = calculateCriticalPath(tasks, dependencies);
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const plannedFinish = new Map(plan.tasks.map((task) => [task.id, task.earlyFinish]));

  const predecessors = new Map<string, string[]>();
  for (const dependency of dependencies) {
    if (byId.has(dependency.predecessorId) && byId.has(dependency.successorId)) {
      const list = predecessors.get(dependency.successorId) ?? [];
      list.push(dependency.predecessorId);
      predecessors.set(dependency.successorId, list);
    }
  }

  const start = new Map<string, number>();
  const finish = new Map<string, number>();
  const today = Math.max(0, todayOffset);

  // plan.tasks is already in topological order.
  for (const { id } of plan.tasks) {
    const task = byId.get(id) as ForecastTask;
    const duration = Math.max(0, task.durationDays);
    const ready = Math.max(
      0,
      ...(predecessors.get(id) ?? []).map((predecessorId) => finish.get(predecessorId) ?? 0)
    );

    if (task.status === "COMPLETED") {
      const taskStart = task.actualStartOffset ?? Math.max(0, (task.actualFinishOffset ?? ready) - duration + 1);
      const taskFinish = task.actualFinishOffset !== null ? task.actualFinishOffset + 1 : Math.max(ready, taskStart) + duration;
      start.set(id, taskStart);
      finish.set(id, taskFinish);
      continue;
    }

    const started = task.status === "IN_PROGRESS" || task.progressPercent > 0;

    if (started) {
      const remainingShare = 1 - Math.min(100, Math.max(0, task.progressPercent)) / 100;
      const remainingDays = Math.max(1, Math.ceil(duration * remainingShare));
      const taskStart = task.actualStartOffset ?? ready;
      start.set(id, taskStart);
      finish.set(id, Math.max(today, ready) + remainingDays);
      continue;
    }

    const taskStart = Math.max(ready, today);
    start.set(id, taskStart);
    finish.set(id, taskStart + duration);
  }

  const forecastDuration = Math.max(0, ...finish.values());

  return {
    plannedDuration: plan.projectDuration,
    forecastDuration,
    slipDays: forecastDuration - plan.projectDuration,
    tasks: plan.tasks.map(({ id }) => ({
      id,
      forecastStart: start.get(id) ?? 0,
      forecastFinish: finish.get(id) ?? 0,
      slipDays: (finish.get(id) ?? 0) - (plannedFinish.get(id) ?? 0),
    })),
  };
}

/* Whole days between two UTC calendar dates (b - a). */

export function daysBetween(a: Date, b: Date): number {
  const day = 24 * 60 * 60 * 1000;
  const start = Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate());
  const end = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate());
  return Math.round((end - start) / day);
}

/* True when adding predecessor -> successor would create a loop. */

export function wouldCreateCycle(
  dependencies: readonly CpmDependency[],
  predecessorId: string,
  successorId: string
): boolean {
  if (predecessorId === successorId) {
    return true;
  }

  const successors = new Map<string, string[]>();

  for (const dependency of dependencies) {
    const list = successors.get(dependency.predecessorId) ?? [];
    list.push(dependency.successorId);
    successors.set(dependency.predecessorId, list);
  }

  const stack = [successorId];
  const visited = new Set<string>();

  while (stack.length > 0) {
    const id = stack.pop() as string;

    if (id === predecessorId) {
      return true;
    }

    if (visited.has(id)) {
      continue;
    }

    visited.add(id);
    stack.push(...(successors.get(id) ?? []));
  }

  return false;
}

/* Calendar date helper: day offsets from the project start (UTC dates). */

export function addDays(date: Date, days: number): Date {
  const result = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );

  result.setUTCDate(result.getUTCDate() + days);

  return result;
}
