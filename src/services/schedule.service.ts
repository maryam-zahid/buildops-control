import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import { addDays, calculateCriticalPath } from "@/lib/cpm";

/* ========================================
   CPM SCHEDULE RECALCULATION
   Runs inside the caller's transaction after any change to
   durations, dependencies or the project start date.
   Throws CpmCycleError if the network contains a loop.
======================================== */

export async function recalculateProjectSchedule(
  tx: Prisma.TransactionClient,
  projectId: string
) {
  const project = await tx.project.findUniqueOrThrow({
    where: { id: projectId },
    select: { startDate: true },
  });

  const tasks = await tx.task.findMany({
    where: { projectId },
    select: { id: true, durationDays: true },
  });

  const dependencies = await tx.taskDependency.findMany({
    where: { successor: { projectId } },
    select: { predecessorId: true, successorId: true },
  });

  const result = calculateCriticalPath(tasks, dependencies);

  for (const task of result.tasks) {
    await tx.task.update({
      where: { id: task.id },
      data: {
        earlyStart: task.earlyStart,
        earlyFinish: task.earlyFinish,
        lateStart: task.lateStart,
        lateFinish: task.lateFinish,
        totalFloat: task.totalFloat,
        isCritical: task.isCritical,
        plannedStart: addDays(project.startDate, task.earlyStart),
        // Finish date is the last working day of the task.
        plannedEnd: addDays(
          project.startDate,
          Math.max(task.earlyStart, task.earlyFinish - 1)
        ),
      },
    });
  }

  return result.projectDuration;
}
