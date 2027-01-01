import "server-only";

import { ProjectStatus, Role } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/action-errors";
import {
  addDays,
  calculateCriticalPath,
  calculateForecast,
  daysBetween,
} from "@/lib/cpm";
import { requireProjectAccess } from "@/lib/project-access";
import { planApprovalProblems } from "@/lib/project-status-rules";

import { Permission } from "@/constants/permissions";

import { createAuditLog } from "@/services/audit.service";
import { approvePlanSchema } from "@/validations/task.schema";

import type { ScheduleSummary } from "@/types/task.types";

/* ========================================
   CPM SCHEDULE RECALCULATION
   Runs inside the caller's transaction after any change to
   durations, dependencies or the project start date.
   Throws CpmCycleError if the network contains a loop.
   The approved baseline is never changed here.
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

/* ========================================
   FORECAST (read side)
   Calculated on every read, because it depends on today's date.
======================================== */

function todayUtc() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/* Last working day for an exclusive finish offset. */
function finishDate(start: Date, finishOffset: number) {
  return addDays(start, Math.max(0, finishOffset - 1));
}

export async function loadProjectForecast(
  client: Prisma.TransactionClient | typeof prisma,
  projectId: string
) {
  const project = await client.project.findUniqueOrThrow({
    where: { id: projectId },
    select: { startDate: true, endDate: true },
  });

  const [tasks, dependencies] = await Promise.all([
    client.task.findMany({
      where: { projectId },
      select: {
        id: true,
        durationDays: true,
        status: true,
        progressPercent: true,
        actualStart: true,
        actualFinish: true,
      },
    }),
    client.taskDependency.findMany({
      where: { successor: { projectId } },
      select: { predecessorId: true, successorId: true },
    }),
  ]);

  const offset = (date: Date | null) =>
    date ? daysBetween(project.startDate, date) : null;

  const forecast = calculateForecast(
    tasks.map((task) => ({
      id: task.id,
      durationDays: task.durationDays,
      status: task.status,
      progressPercent: task.progressPercent,
      actualStartOffset: offset(task.actualStart),
      actualFinishOffset: offset(task.actualFinish),
    })),
    dependencies,
    daysBetween(project.startDate, todayUtc())
  );

  return { project, forecast };
}

export async function getScheduleSummary(
  projectId: string
): Promise<ScheduleSummary> {
  await requireProjectAccess(projectId, Permission.TASK_VIEW);

  const [{ project, forecast }, details, taskChecks] = await Promise.all([
    loadProjectForecast(prisma, projectId),
    prisma.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { status: true, baselineVersion: true, baselineSetAt: true },
    }),
    prisma.task.findMany({
      where: { projectId },
      select: {
        name: true,
        durationDays: true,
        supervisorId: true,
        earlyStart: true,
        baselineEnd: true,
      },
    }),
  ]);

  const hasTasks = taskChecks.length > 0;

  const plannedFinish = hasTasks
    ? finishDate(project.startDate, forecast.plannedDuration)
    : null;
  const forecastFinish = hasTasks
    ? finishDate(project.startDate, forecast.forecastDuration)
    : null;

  const baselineEnds = taskChecks
    .map((task) => task.baselineEnd)
    .filter((date): date is Date => date !== null);
  const baselineFinish = baselineEnds.length
    ? new Date(Math.max(...baselineEnds.map((date) => date.getTime())))
    : null;

  return {
    status: details.status,
    baselineVersion: details.baselineVersion,
    baselineSetAt: details.baselineSetAt?.toISOString() ?? null,
    expectedCompletion: project.endDate.toISOString(),
    plannedFinish: plannedFinish?.toISOString() ?? null,
    baselineFinish: baselineFinish?.toISOString() ?? null,
    forecastFinish: forecastFinish?.toISOString() ?? null,
    daysLateVsExpected: forecastFinish
      ? Math.max(0, daysBetween(project.endDate, forecastFinish))
      : 0,
    daysLateVsBaseline:
      forecastFinish && baselineFinish
        ? Math.max(0, daysBetween(baselineFinish, forecastFinish))
        : 0,
    approvalProblems: planApprovalProblems(
      details.status,
      taskChecks.map((task) => ({
        name: task.name,
        durationDays: task.durationDays,
        supervisorId: task.supervisorId,
        hasSchedule: task.earlyStart !== null,
      }))
    ),
  };
}

/* ========================================
   PLAN APPROVAL (SCHEDULE BASELINE)
   PM approves the plan: today's CPM dates become the baseline
   (planned line of the S-curve). The first approval moves the
   project from Planning to Active. A later re-baseline needs a reason.
======================================== */

export async function approvePlan(projectId: string, input: unknown) {
  const user = await requireProjectAccess(projectId, Permission.PROJECT_MANAGE);

  if (user.role !== Role.PROJECT_MANAGER) {
    throw new DomainError("Only the Project Manager can approve the plan.");
  }

  const data = approvePlanSchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
      const project = await tx.project.findUniqueOrThrow({
        where: { id: projectId },
        select: { name: true, status: true, baselineVersion: true },
      });

      const isRebaseline = project.baselineVersion > 0;

      if (isRebaseline && !data.reason) {
        throw new DomainError(
          "Give a reason for changing the approved baseline.",
          "reason"
        );
      }

      // Recalculate first so the baseline uses up-to-date CPM dates.
      await recalculateProjectSchedule(tx, projectId);

      const tasks = await tx.task.findMany({
        where: { projectId },
        select: {
          id: true,
          name: true,
          durationDays: true,
          supervisorId: true,
          earlyStart: true,
          plannedStart: true,
          plannedEnd: true,
        },
      });

      const problems = planApprovalProblems(
        project.status,
        tasks.map((task) => ({
          name: task.name,
          durationDays: task.durationDays,
          supervisorId: task.supervisorId,
          hasSchedule: task.earlyStart !== null,
        }))
      );

      if (problems.length > 0) {
        throw new DomainError(problems.join(" "));
      }

      for (const task of tasks) {
        await tx.task.update({
          where: { id: task.id },
          data: { baselineStart: task.plannedStart, baselineEnd: task.plannedEnd },
        });
      }

      const version = project.baselineVersion + 1;
      // A project becomes active only when the Client has also approved and
      // locked the BOQ (cost baseline). Projects already active keep their status.
      const costBaseline = await tx.boqVersion.findFirst({
        where: { projectId, status: { in: ["LOCKED", "ARCHIVED"] } },
        select: { id: true },
      });
      const newStatus =
        project.status === ProjectStatus.PLANNING && costBaseline
          ? ProjectStatus.ACTIVE
          : project.status;

      await tx.project.update({
        where: { id: projectId },
        data: {
          baselineVersion: version,
          baselineSetAt: new Date(),
          status: newStatus,
        },
      });

      await createAuditLog(
        {
          actorId: user.id,
          action: isRebaseline ? "PLAN_REBASELINED" : "PLAN_APPROVED",
          entityType: "Project",
          entityId: projectId,
          description: isRebaseline
            ? `Set schedule baseline v${version} for ${project.name}.`
            : newStatus === ProjectStatus.ACTIVE
              ? `Approved the plan for ${project.name}; baseline v1 set and project is now active.`
              : `Approved the plan for ${project.name}; baseline v1 set. The project stays in planning until the Client locks the BOQ.`,
          metadata: {
            baselineVersion: version,
            taskCount: tasks.length,
            previousStatus: project.status,
            newStatus,
            reason: data.reason,
          },
        },
        tx
      );

      return { version, status: newStatus };
    },
    { isolationLevel: "Serializable" }
  );
}
