import "server-only";

import {
  ProgressReportStatus,
  Role,
  TaskStatus,
} from "@/generated/prisma/enums";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { DomainError } from "@/lib/action-errors";
import { calculateTaskPercent, remainingQuantity } from "@/lib/progress";
import { siteActivityError } from "@/lib/project-status-rules";
import { dependentWorkError, statusAfterVerification } from "@/lib/hold-point";

import { Permission } from "@/constants/permissions";

import { createAuditLog } from "@/services/audit.service";
import {
  reportSelect,
  toProgressReportItem,
  toWorkerTaskItem,
  workerTaskSelect,
} from "@/services/progress-reports.service";

import { reviewProgressSchema } from "@/validations/progress.schema";

import type {
  ProgressReportItem,
  ReviewReport,
  SupervisedTaskItem,
} from "@/types/progress.types";

/* ========================================
   SUPERVISOR VERIFICATION
   Business rules: only the Site Supervisor of the task verifies,
   never the author of the report, and only verified quantity
   changes task progress. Administrators cannot verify.
======================================== */

async function requireSupervisor() {
  const user = await requirePermission(Permission.PROGRESS_VERIFY);

  if (user.role !== Role.SITE_SUPERVISOR) {
    throw new DomainError(
      "Only the task's site supervisor can verify progress."
    );
  }

  return user;
}

export async function getSupervisedTasks(): Promise<SupervisedTaskItem[]> {
  const user = await requirePermission(Permission.PROGRESS_VERIFY);

  if (user.role !== Role.SITE_SUPERVISOR) {
    return [];
  }

  const tasks = await prisma.task.findMany({
    where: {
      supervisorId: user.id,
      project: { members: { some: { userId: user.id } } },
    },
    select: {
      ...workerTaskSelect,
      assignments: { where: { unassignedAt: null }, select: { id: true } },
    },
    orderBy: [{ plannedEnd: "asc" }, { name: "asc" }],
  });

  return tasks.map((task) => ({
    ...toWorkerTaskItem(task),
    activeWorkers: task.assignments.length,
  }));
}

export async function getVerificationQueue(): Promise<ProgressReportItem[]> {
  const user = await requirePermission(Permission.PROGRESS_VERIFY);

  if (user.role !== Role.SITE_SUPERVISOR) {
    return [];
  }

  const reports = await prisma.progressReport.findMany({
    where: {
      status: ProgressReportStatus.SUBMITTED,
      task: {
        supervisorId: user.id,
        project: { members: { some: { userId: user.id } } },
      },
    },
    select: reportSelect,
    orderBy: { createdAt: "asc" },
  });

  return reports.map(toProgressReportItem);
}

export async function getReportForReview(
  reportId: string
): Promise<ReviewReport | null> {
  const user = await requireSupervisor();

  const report = await prisma.progressReport.findFirst({
    where: {
      id: reportId,
      task: {
        supervisorId: user.id,
        project: { members: { some: { userId: user.id } } },
      },
    },
    select: {
      ...reportSelect,
      task: {
        select: {
          ...reportSelect.task.select,
          plannedQuantity: true,
          plannedEffort: true,
          verifiedQuantity: true,
        },
      },
    },
  });

  if (!report) {
    return null;
  }

  return {
    ...toProgressReportItem(report),
    plannedQuantity: report.task.plannedQuantity,
    taskVerifiedQuantity: report.task.verifiedQuantity,
    remainingQuantity: remainingQuantity(report.task),
  };
}

export async function reviewProgressReport(input: unknown) {
  const user = await requireSupervisor();

  const data = reviewProgressSchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
      const report = await tx.progressReport.findUnique({
        where: { id: data.reportId },
        select: {
          id: true,
          workerId: true,
          quantity: true,
          workDate: true,
          status: true,
          task: {
            select: {
              id: true,
              name: true,
              projectId: true,
              supervisorId: true,
              plannedQuantity: true,
              plannedEffort: true,
              verifiedQuantity: true,
              status: true,
              actualStart: true,
              requiresHoldPoint: true,
              project: { select: { status: true } },
            },
          },
        },
      });

      if (!report || report.task.supervisorId !== user.id) {
        throw new DomainError(
          "Only the task's site supervisor can review this report."
        );
      }

      const statusError = siteActivityError(
        report.task.project.status,
        "REVIEW_PROGRESS"
      );

      if (statusError) {
        throw new DomainError(statusError);
      }

      if (report.workerId === user.id) {
        throw new DomainError("You cannot verify your own submission.");
      }

      if (report.status !== ProgressReportStatus.SUBMITTED) {
        throw new DomainError("This report has already been reviewed.");
      }

      const { task } = report;

      // Reject / request evidence: progress does not change.

      if (data.decision === "REJECT" || data.decision === "REQUEST_EVIDENCE") {
        const status =
          data.decision === "REJECT"
            ? ProgressReportStatus.REJECTED
            : ProgressReportStatus.EVIDENCE_REQUESTED;

        await tx.progressReport.update({
          where: { id: report.id },
          data: {
            status,
            feedback: data.feedback,
            verifierId: user.id,
            verifiedAt: data.decision === "REJECT" ? new Date() : null,
          },
        });

        await createAuditLog(
          {
            actorId: user.id,
            action:
              data.decision === "REJECT"
                ? "PROGRESS_REJECTED"
                : "PROGRESS_EVIDENCE_REQUESTED",
            entityType: "ProgressReport",
            entityId: report.id,
            description: `${data.decision === "REJECT" ? "Rejected" : "Requested more evidence for"} progress on ${task.name}.`,
            metadata: { projectId: task.projectId, taskId: task.id, feedback: data.feedback },
          },
          tx
        );

        return { status };
      }

      // Verify / correct: verified quantity moves task progress.

      const remainingBefore = remainingQuantity(task);

      if (remainingBefore === 0) {
        throw new DomainError(
          "All planned work on this task is already verified, so no more quantity can be added. Reject this report instead."
        );
      }

      // Dependent work stays blocked until hold-point predecessors pass.
      const predecessors = await tx.taskDependency.findMany({
        where: { successorId: task.id },
        select: { predecessor: { select: { name: true, requiresHoldPoint: true, status: true } } },
      });

      const blocked = dependentWorkError(predecessors.map((item) => item.predecessor));

      if (blocked) {
        throw new DomainError(blocked);
      }

      const verifiedQuantity =
        data.decision === "CORRECT"
          ? (data.verifiedQuantity as number)
          : report.quantity;

      const remaining = remainingQuantity(task);

      if (remaining !== null && verifiedQuantity > remaining) {
        throw new DomainError(
          `Verified quantity cannot exceed the remaining planned work (${remaining}).`,
          "verifiedQuantity"
        );
      }

      const newVerifiedQuantity = task.verifiedQuantity + verifiedQuantity;

      const progressPercent = calculateTaskPercent({
        plannedEffort: task.plannedEffort,
        plannedQuantity: task.plannedQuantity,
        verifiedQuantity: newVerifiedQuantity,
      });

      // 100% without a hold point completes the task (unchanged);
      // with a hold point it waits for the inspection (G5).
      const taskStatus = statusAfterVerification(progressPercent, task.requiresHoldPoint) as TaskStatus;

      // A corrected report keeps its own status (SRS state diagram).
      const reportStatus =
        data.decision === "CORRECT"
          ? ProgressReportStatus.CORRECTED
          : ProgressReportStatus.VERIFIED;

      // Actual start = earliest verified work date; actual finish =
      // the day the last quantity was verified (or, with a hold point,
      // the day the inspection passes).
      const actualStart =
        task.actualStart && task.actualStart <= report.workDate
          ? task.actualStart
          : report.workDate;
      const now = new Date();
      const actualFinish =
        taskStatus === TaskStatus.COMPLETED
          ? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
          : null;

      await tx.progressReport.update({
        where: { id: report.id },
        data: {
          status: reportStatus,
          verifiedQuantity,
          feedback: data.feedback,
          verifierId: user.id,
          verifiedAt: new Date(),
        },
      });

      await tx.task.update({
        where: { id: task.id },
        data: {
          verifiedQuantity: newVerifiedQuantity,
          progressPercent,
          status: taskStatus,
          actualStart,
          actualFinish,
        },
      });

      await createAuditLog(
        {
          actorId: user.id,
          action:
            data.decision === "CORRECT" ? "PROGRESS_CORRECTED" : "PROGRESS_VERIFIED",
          entityType: "ProgressReport",
          entityId: report.id,
          description: `Verified ${verifiedQuantity} of progress on ${task.name} (${progressPercent}% complete).`,
          metadata: {
            projectId: task.projectId,
            taskId: task.id,
            reportedQuantity: report.quantity,
            verifiedQuantity,
            previousProgress: calculateTaskPercent(task),
            newProgress: progressPercent,
            previousTaskStatus: task.status,
            newTaskStatus: taskStatus,
          },
        },
        tx
      );

      return { status: reportStatus };
    },
    { isolationLevel: "Serializable" }
  );
}
