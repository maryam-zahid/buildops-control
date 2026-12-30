import "server-only";

import {
  ProgressReportStatus,
  Role,
  TaskStatus,
} from "@/generated/prisma/enums";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { calculateWeightedPercent } from "@/lib/progress";
import { countedReportStatuses } from "@/constants/project";

/* ========================================
   ROLE DASHBOARD SUMMARIES
   Read-only counts for the role dashboards. Every query is limited
   to the signed-in user's own projects, tasks or reports.
======================================== */

function todayUtc() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

const memberOf = (userId: string) => ({
  members: { some: { userId } },
});

export async function getProjectManagerSummary() {
  const user = await requireUser();

  const projectFilter = user.role === Role.SYSTEM_ADMIN ? {} : memberOf(user.id);

  const [projects, overdueCritical, pendingVerifications] = await Promise.all([
    prisma.project.findMany({
      where: projectFilter,
      select: {
        id: true,
        tasks: {
          select: {
            status: true,
            plannedEffort: true,
            plannedQuantity: true,
            verifiedQuantity: true,
          },
        },
      },
    }),

    prisma.task.findMany({
      where: {
        project: projectFilter,
        isCritical: true,
        status: { not: TaskStatus.COMPLETED },
        plannedEnd: { lt: todayUtc() },
      },
      select: {
        id: true,
        name: true,
        projectId: true,
        plannedEnd: true,
        project: { select: { name: true } },
      },
      orderBy: { plannedEnd: "asc" },
      take: 5,
    }),

    prisma.progressReport.count({
      where: {
        status: ProgressReportStatus.SUBMITTED,
        task: { project: projectFilter },
      },
    }),
  ]);

  const tasks = projects.flatMap((project) => project.tasks);

  return {
    projectCount: projects.length,
    activeTasks: tasks.filter((task) => task.status === TaskStatus.IN_PROGRESS).length,
    averageProgress: projects.length
      ? Math.round(
          (projects.reduce(
            (sum, project) => sum + calculateWeightedPercent(project.tasks),
            0
          ) /
            projects.length) *
            10
        ) / 10
      : 0,
    pendingVerifications,
    overdueCritical: overdueCritical.map((task) => ({
      id: task.id,
      name: task.name,
      projectId: task.projectId,
      projectName: task.project.name,
      plannedEnd: task.plannedEnd?.toISOString() ?? null,
    })),
  };
}

export async function getSupervisorSummary() {
  const user = await requireUser();

  const [supervisedTasks, pendingVerifications, activeWorkers, todayReports] =
    await Promise.all([
      prisma.task.count({
        where: {
          supervisorId: user.id,
          status: { not: TaskStatus.COMPLETED },
        },
      }),

      prisma.progressReport.count({
        where: {
          status: ProgressReportStatus.SUBMITTED,
          task: { supervisorId: user.id },
        },
      }),

      prisma.taskAssignment.count({
        where: { unassignedAt: null, task: { supervisorId: user.id } },
      }),

      prisma.dailySiteReport.count({
        where: { supervisorId: user.id, reportDate: todayUtc() },
      }),
    ]);

  return {
    supervisedTasks,
    pendingVerifications,
    activeWorkers,
    dailyReportSubmittedToday: todayReports > 0,
  };
}

export async function getWorkerSummary() {
  const user = await requireUser();

  const [assignedTasks, waitingReview, evidenceRequested, verifiedReports] =
    await Promise.all([
      prisma.task.count({
        where: {
          assignments: { some: { workerId: user.id, unassignedAt: null } },
          status: { not: TaskStatus.COMPLETED },
        },
      }),

      prisma.progressReport.count({
        where: { workerId: user.id, status: ProgressReportStatus.SUBMITTED },
      }),

      prisma.progressReport.count({
        where: {
          workerId: user.id,
          status: ProgressReportStatus.EVIDENCE_REQUESTED,
        },
      }),

      prisma.progressReport.count({
        where: { workerId: user.id, status: { in: countedReportStatuses } },
      }),
    ]);

  return { assignedTasks, waitingReview, evidenceRequested, verifiedReports };
}

export async function getClientSummary() {
  const user = await requireUser();

  const projects = await prisma.project.findMany({
    where: { clientId: user.id, ...memberOf(user.id) },
    select: {
      id: true,
      name: true,
      status: true,
      tasks: {
        select: {
          plannedEffort: true,
          plannedQuantity: true,
          verifiedQuantity: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return projects.map((project) => ({
    id: project.id,
    name: project.name,
    status: project.status,
    progressPercent: calculateWeightedPercent(project.tasks),
  }));
}
