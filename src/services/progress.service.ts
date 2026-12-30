import "server-only";

import { TaskStatus } from "@/generated/prisma/enums";

import { prisma } from "@/lib/prisma";
import { requireProjectAccess } from "@/lib/project-access";
import { addDays, daysBetween } from "@/lib/cpm";
import {
  calculatePlannedPercent,
  calculateWeightedPercent,
} from "@/lib/progress";

import { Permission } from "@/constants/permissions";
import { countedReportStatuses } from "@/constants/project";

import type { ProjectProgressSummary } from "@/types/progress.types";

const DAY = 24 * 60 * 60 * 1000;
const MAX_CURVE_POINTS = 52;

function todayUtc() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/* ========================================
   PROJECT PROGRESS (VERIFIED ONLY)
======================================== */

export async function getProjectProgress(
  projectId: string
): Promise<ProjectProgressSummary> {
  await requireProjectAccess(projectId, Permission.PROGRESS_VIEW);

  const project = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    select: { startDate: true, endDate: true, baselineVersion: true },
  });

  const [phases, verifiedReports] = await Promise.all([
    prisma.projectPhase.findMany({
      where: { projectId },
      select: {
        id: true,
        name: true,
        tasks: {
          select: {
            id: true,
            floor: true,
            status: true,
            isCritical: true,
            plannedEffort: true,
            plannedQuantity: true,
            verifiedQuantity: true,
            earlyStart: true,
            earlyFinish: true,
            baselineStart: true,
            baselineEnd: true,
          },
        },
      },
      orderBy: { sortOrder: "asc" },
    }),

    prisma.progressReport.findMany({
      where: {
        status: { in: countedReportStatuses },
        task: { projectId },
      },
      select: { taskId: true, verifiedQuantity: true, verifiedAt: true },
    }),
  ]);

  const tasks = phases.flatMap((phase) => phase.tasks);

  // Planned line: the approved baseline when it exists (it does not move
  // when the current plan changes); otherwise today's CPM plan.
  // A task added after the baseline uses its current CPM dates.

  const hasBaseline = project.baselineVersion > 0;
  const plannedTasks = tasks.map((task) =>
    hasBaseline && task.baselineStart && task.baselineEnd
      ? {
          plannedEffort: task.plannedEffort,
          earlyStart: daysBetween(project.startDate, task.baselineStart),
          earlyFinish: daysBetween(project.startDate, task.baselineEnd) + 1,
        }
      : task
  );

  // Floor / zone grid

  const floorGroups = new Map<string, typeof tasks>();

  for (const task of tasks) {
    const key = task.floor?.trim() || "Unspecified";
    floorGroups.set(key, [...(floorGroups.get(key) ?? []), task]);
  }

  // Weekly S-curve: planned (CPM schedule) vs verified (reports by verification date).
  // Point 0 is the project start. A point shows verified progress when its date
  // has passed, and the first point that is still ahead of today shows the
  // progress verified so far. Work verified before the planned start date
  // therefore appears at the start point instead of disappearing.

  const today = todayUtc();
  const totalDays = Math.max(
    7,
    Math.round((project.endDate.getTime() - project.startDate.getTime()) / DAY)
  );
  const weekCount = Math.min(MAX_CURVE_POINTS, Math.ceil(totalDays / 7));
  const stepDays = Math.ceil(totalDays / weekCount);

  const verifiedUntil = (cutoff: number) => {
    const quantities = new Map<string, number>();

    for (const report of verifiedReports) {
      if (report.verifiedAt && report.verifiedAt.getTime() < cutoff) {
        quantities.set(
          report.taskId,
          (quantities.get(report.taskId) ?? 0) + (report.verifiedQuantity ?? 0)
        );
      }
    }

    return calculateWeightedPercent(
      tasks.map((task) => ({
        plannedEffort: task.plannedEffort,
        plannedQuantity: task.plannedQuantity,
        verifiedQuantity: quantities.get(task.id) ?? 0,
      }))
    );
  };

  const sCurve: ProjectProgressSummary["sCurve"] = [];
  let currentPointShown = false;

  for (let index = 0; index <= weekCount; index++) {
    const offset = index * stepDays;
    const pointDate = addDays(project.startDate, offset);

    let verified: number | null = null;

    if (pointDate.getTime() <= today.getTime()) {
      verified = verifiedUntil(pointDate.getTime() + DAY);
    } else if (!currentPointShown) {
      verified = verifiedUntil(today.getTime() + DAY);
      currentPointShown = true;
    }

    sCurve.push({
      label: `W${Math.round((offset / 7) * 10) / 10}`.replace(".0", ""),
      planned: calculatePlannedPercent(plannedTasks, offset),
      verified,
    });
  }

  const elapsedDays = Math.max(
    0,
    Math.round((today.getTime() - project.startDate.getTime()) / DAY)
  );

  return {
    isBeforePlannedStart: project.startDate.getTime() > today.getTime(),
    projectPercent: calculateWeightedPercent(tasks),
    plannedPercentToday: calculatePlannedPercent(plannedTasks, elapsedDays),
    plannedSource: hasBaseline ? "BASELINE" : "CURRENT_PLAN",
    taskCounts: {
      total: tasks.length,
      notStarted: tasks.filter((task) => task.status === TaskStatus.NOT_STARTED).length,
      inProgress: tasks.filter((task) => task.status === TaskStatus.IN_PROGRESS).length,
      awaitingInspection: tasks.filter((task) => task.status === TaskStatus.AWAITING_INSPECTION).length,
      completed: tasks.filter((task) => task.status === TaskStatus.COMPLETED).length,
      critical: tasks.filter((task) => task.isCritical).length,
    },
    phases: phases.map((phase) => ({
      id: phase.id,
      name: phase.name,
      percent: calculateWeightedPercent(phase.tasks),
      taskCount: phase.tasks.length,
    })),
    floors: [...floorGroups.entries()]
      .map(([floor, floorTasks]) => ({
        floor,
        percent: calculateWeightedPercent(floorTasks),
        taskCount: floorTasks.length,
      }))
      .sort((a, b) => a.floor.localeCompare(b.floor, undefined, { numeric: true })),
    sCurve,
  };
}
