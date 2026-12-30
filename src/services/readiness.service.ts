import "server-only";

import { InspectionPurpose, Role, SiteIssueStatus, TaskStatus } from "@/generated/prisma/enums";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { daysBetween } from "@/lib/cpm";
import { requireProjectAccess } from "@/lib/project-access";
import {
  evaluateTaskReadiness,
  isInLookAhead,
  plannedPercentByDay,
  type ReadinessInput,
} from "@/lib/readiness-engine";

import { Permission } from "@/constants/permissions";

import { loadProjectForecast } from "@/services/schedule.service";

import type { ProjectReadiness, TaskReadinessRow } from "@/types/readiness.types";

/* ========================================
   TASK READINESS (MODULE 8, LIVE PART)
   Calculated on every request from the database (SRS: "har request
   par calculate"), so it always reflects the latest verification,
   inspection, assignment, issue and schedule change.
======================================== */

function todayUtc() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/* Builds readiness for every unfinished task of a project (or a subset). */

export async function computeProjectReadiness(
  projectId: string,
  onlyTaskIds?: readonly string[]
): Promise<{ today: string; rows: TaskReadinessRow[] }> {
  const [{ project, forecast }, tasks, dependencies, issues] = await Promise.all([
    loadProjectForecast(prisma, projectId),
    prisma.task.findMany({
      where: { projectId },
      select: {
        id: true,
        name: true,
        status: true,
        progressPercent: true,
        requiresHoldPoint: true,
        earlyStart: true,
        earlyFinish: true,
        baselineStart: true,
        baselineEnd: true,
        plannedStart: true,
        isCritical: true,
        totalFloat: true,
        drawingReference: true,
        phase: { select: { name: true } },
        supervisor: { select: { firstName: true, lastName: true } },
        _count: { select: { assignments: { where: { unassignedAt: null } } } },
        inspections: {
          where: { purpose: InspectionPurpose.HOLD_POINT },
          select: { id: true, code: true, result: true, failureReason: true },
          orderBy: { attempt: "desc" },
          take: 1,
        },
      },
      orderBy: [{ earlyStart: "asc" }, { createdAt: "asc" }],
    }),
    prisma.taskDependency.findMany({
      where: { successor: { projectId } },
      select: { predecessorId: true, successorId: true },
    }),
    prisma.siteIssue.findMany({
      where: { projectId, status: SiteIssueStatus.OPEN, taskId: { not: null } },
      select: { id: true, code: true, type: true, description: true, estimatedDelayDays: true, taskId: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const today = todayUtc();
  const todayOffset = daysBetween(project.startDate, today);
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const forecastById = new Map(forecast.tasks.map((task) => [task.id, task]));
  const wanted = onlyTaskIds ? new Set(onlyTaskIds) : null;

  // Planned progress by today: the approved baseline when it exists
  // (like the S-curve), otherwise the current CPM plan.
  const plannedPercentFor = (task: (typeof tasks)[number]) =>
    task.baselineStart && task.baselineEnd
      ? plannedPercentByDay(
          daysBetween(project.startDate, task.baselineStart),
          daysBetween(project.startDate, task.baselineEnd) + 1,
          todayOffset
        )
      : plannedPercentByDay(task.earlyStart, task.earlyFinish, todayOffset);

  const rows: TaskReadinessRow[] = [];

  for (const task of tasks) {
    if (task.status === TaskStatus.COMPLETED || (wanted && !wanted.has(task.id))) {
      continue;
    }

    const input: ReadinessInput = {
      task: {
        id: task.id,
        name: task.name,
        status: task.status,
        plannedStart: task.earlyStart,
        isCritical: task.isCritical,
        supervisorName: task.supervisor ? `${task.supervisor.firstName} ${task.supervisor.lastName}` : null,
        activeWorkerCount: task._count.assignments,
        drawingReference: task.drawingReference,
        lastInspection: task.inspections[0] ?? null,
      },
      predecessors: dependencies
        .filter((dependency) => dependency.successorId === task.id)
        .map((dependency) => byId.get(dependency.predecessorId))
        .filter((item) => item !== undefined)
        .map((predecessor) => ({
          id: predecessor.id,
          name: predecessor.name,
          status: predecessor.status,
          progressPercent: predecessor.progressPercent,
          requiresHoldPoint: predecessor.requiresHoldPoint,
          lastInspectionResult: predecessor.inspections[0]?.result ?? null,
          forecastFinish: forecastById.get(predecessor.id)?.forecastFinish ?? null,
          plannedPercent: plannedPercentFor(predecessor),
        })),
      openIssues: issues.filter((issue) => issue.taskId === task.id),
      todayOffset,
    };

    rows.push({
      taskId: task.id,
      taskName: task.name,
      phaseName: task.phase.name,
      taskStatus: task.status,
      progressPercent: task.progressPercent,
      plannedStart: task.plannedStart?.toISOString() ?? null,
      isCritical: task.isCritical,
      inLookAhead: isInLookAhead(task.status, task.earlyStart, todayOffset),
      readiness: evaluateTaskReadiness(input),
    });
  }

  return { today: today.toISOString(), rows };
}

/* Readiness board (PM, supervisor, admin). */

export async function getProjectReadiness(projectId: string): Promise<ProjectReadiness> {
  await requireProjectAccess(projectId, Permission.READINESS_VIEW);

  const { today, rows } = await computeProjectReadiness(projectId);
  const window = rows.filter((row) => row.inLookAhead);
  const count = (status: string) => window.filter((row) => row.readiness.status === status).length;

  return {
    today,
    rows,
    counts: {
      blocked: count("BLOCKED"),
      atRisk: count("AT_RISK"),
      // READY results split into fully ready and "live checks passed".
      fullyReady: window.filter((row) => row.readiness.fullyReady).length,
      liveChecksPassed: window.filter((row) => row.readiness.status === "READY" && !row.readiness.fullyReady).length,
      inWindow: window.length,
      notEvaluatedChecks: window.reduce((sum, row) => sum + row.readiness.notEvaluatedCount, 0),
    },
  };
}

/* Task Details: readiness of one task (anyone who can see the task). */

export async function getTaskReadiness(projectId: string, taskId: string): Promise<TaskReadinessRow | null> {
  await requireProjectAccess(projectId, Permission.TASK_VIEW);

  const { rows } = await computeProjectReadiness(projectId, [taskId]);

  return rows[0] ?? null;
}

/* Site lists: badges for the current user's own tasks only
   (worker: assigned tasks; supervisor: supervised tasks). */

export async function getMyTaskReadiness(): Promise<Record<string, TaskReadinessRow>> {
  const user = await requireUser();

  if (user.role !== Role.WORKER && user.role !== Role.SITE_SUPERVISOR) {
    return {};
  }

  const tasks = await prisma.task.findMany({
    where:
      user.role === Role.WORKER
        ? { assignments: { some: { workerId: user.id, unassignedAt: null } }, project: { members: { some: { userId: user.id } } } }
        : { supervisorId: user.id, project: { members: { some: { userId: user.id } } } },
    select: { id: true, projectId: true },
  });

  const byProject = new Map<string, string[]>();
  for (const task of tasks) {
    byProject.set(task.projectId, [...(byProject.get(task.projectId) ?? []), task.id]);
  }

  const result: Record<string, TaskReadinessRow> = {};

  for (const [projectId, taskIds] of byProject) {
    const { rows } = await computeProjectReadiness(projectId, taskIds);
    for (const row of rows) {
      result[row.taskId] = row;
    }
  }

  return result;
}

/* Task list badges for everyone who can see the project's tasks. */

export type ReadinessBadgeMap = Record<
  string,
  { status: "READY" | "AT_RISK" | "BLOCKED"; summary: string; label: string; notEvaluatedCount: number }
>;

function toBadges(rows: readonly TaskReadinessRow[]): ReadinessBadgeMap {
  return Object.fromEntries(
    rows.map((row) => [
      row.taskId,
      {
        status: row.readiness.status,
        summary: row.readiness.summary,
        label: row.readiness.label,
        notEvaluatedCount: row.readiness.notEvaluatedCount,
      },
    ])
  );
}

export async function getTaskListReadiness(projectId: string): Promise<ReadinessBadgeMap> {
  await requireProjectAccess(projectId, Permission.TASK_VIEW);

  const { rows } = await computeProjectReadiness(projectId);

  return toBadges(rows);
}

export async function getMyTaskReadinessBadges(): Promise<ReadinessBadgeMap> {
  return toBadges(Object.values(await getMyTaskReadiness()));
}
