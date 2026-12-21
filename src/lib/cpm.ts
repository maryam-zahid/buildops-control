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
