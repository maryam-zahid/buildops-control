import "server-only";

import {
  ProgressReportStatus,
  Role,
} from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { DomainError } from "@/lib/action-errors";
import { remainingQuantity } from "@/lib/progress";
import { siteActivityError } from "@/lib/project-status-rules";
import { dependentWorkError, submissionBlockedReason } from "@/lib/hold-point";
import {
  getStorage,
  validatePhotoFiles,
  type StoredFile,
} from "@/lib/file-storage";

import { Permission } from "@/constants/permissions";

import { createAuditLog } from "@/services/audit.service";

import {
  evidenceSchema,
  submitProgressSchema,
} from "@/validations/progress.schema";

import type {
  ProgressReportItem,
  SubmissionTask,
  WorkerTaskItem,
} from "@/types/progress.types";

/* ========================================
   SHARED SELECTS AND MAPPERS
======================================== */

export const workerTaskSelect = {
  id: true,
  name: true,
  projectId: true,
  floor: true,
  zone: true,
  priority: true,
  status: true,
  plannedEnd: true,
  plannedQuantity: true,
  plannedEffort: true,
  verifiedQuantity: true,
  unit: true,
  progressPercent: true,
  project: { select: { name: true } },
  phase: { select: { name: true } },
  reports: {
    where: {
      status: {
        in: [
          ProgressReportStatus.SUBMITTED,
          ProgressReportStatus.EVIDENCE_REQUESTED,
        ],
      },
    },
    select: { id: true },
  },
} satisfies Prisma.TaskSelect;

type WorkerTaskRow = Prisma.TaskGetPayload<{ select: typeof workerTaskSelect }>;

export function toWorkerTaskItem(task: WorkerTaskRow): WorkerTaskItem {
  return {
    id: task.id,
    name: task.name,
    projectId: task.projectId,
    projectName: task.project.name,
    phaseName: task.phase.name,
    floor: task.floor,
    zone: task.zone,
    priority: task.priority,
    status: task.status,
    plannedEnd: task.plannedEnd?.toISOString() ?? null,
    plannedQuantity: task.plannedQuantity,
    verifiedQuantity: task.verifiedQuantity,
    unit: task.unit,
    progressPercent: task.progressPercent,
    pendingReports: task.reports.length,
  };
}

export const reportSelect = {
  id: true,
  taskId: true,
  workDate: true,
  quantity: true,
  note: true,
  delayReason: true,
  status: true,
  verifiedQuantity: true,
  feedback: true,
  createdAt: true,
  task: {
    select: {
      name: true,
      unit: true,
      projectId: true,
      project: { select: { name: true } },
    },
  },
  worker: { select: { firstName: true, lastName: true } },
  verifier: { select: { firstName: true, lastName: true } },
  photos: {
    select: { id: true, fileName: true },
    orderBy: { createdAt: "asc" },
  },
} satisfies Prisma.ProgressReportSelect;

type ReportRow = Prisma.ProgressReportGetPayload<{
  select: typeof reportSelect;
}>;

export function toProgressReportItem(report: ReportRow): ProgressReportItem {
  return {
    id: report.id,
    taskId: report.taskId,
    taskName: report.task.name,
    projectId: report.task.projectId,
    projectName: report.task.project.name,
    workerName: `${report.worker.firstName} ${report.worker.lastName}`,
    workDate: report.workDate.toISOString(),
    quantity: report.quantity,
    unit: report.task.unit,
    note: report.note,
    delayReason: report.delayReason,
    status: report.status,
    verifiedQuantity: report.verifiedQuantity,
    feedback: report.feedback,
    verifierName: report.verifier
      ? `${report.verifier.firstName} ${report.verifier.lastName}`
      : null,
    createdAt: report.createdAt.toISOString(),
    photos: report.photos,
  };
}

/* ========================================
   WORKER: ASSIGNED TASKS
   Business rule: only Workers with an active assignment submit
   progress. Administrators hold every permission key but are not
   assigned to site work, so they can never submit.
======================================== */

async function requireWorker() {
  const user = await requirePermission(Permission.PROGRESS_SUBMIT);

  if (user.role !== Role.WORKER) {
    throw new DomainError(
      "Only assigned workers can submit site progress."
    );
  }

  return user;
}

export async function getMyTasks(): Promise<WorkerTaskItem[]> {
  const user = await requirePermission(Permission.PROGRESS_SUBMIT);

  if (user.role !== Role.WORKER) {
    return [];
  }

  const tasks = await prisma.task.findMany({
    where: {
      assignments: { some: { workerId: user.id, unassignedAt: null } },
      project: { members: { some: { userId: user.id } } },
    },
    select: workerTaskSelect,
    orderBy: [{ plannedEnd: "asc" }, { name: "asc" }],
  });

  return tasks.map(toWorkerTaskItem);
}

export async function getTaskForSubmission(
  taskId: string
): Promise<SubmissionTask | null> {
  const user = await requireWorker();

  const task = await prisma.task.findFirst({
    where: {
      id: taskId,
      assignments: { some: { workerId: user.id, unassignedAt: null } },
      project: { members: { some: { userId: user.id } } },
    },
    select: workerTaskSelect,
  });

  if (!task) {
    return null;
  }

  // Same checks as submitProgress, shown before the form.
  const rules = await prisma.task.findUniqueOrThrow({
    where: { id: task.id },
    select: {
      status: true,
      requiresHoldPoint: true,
      progressPercent: true,
      project: { select: { status: true } },
      predecessors: {
        select: { predecessor: { select: { name: true, requiresHoldPoint: true, status: true } } },
      },
    },
  });

  const blockedReason =
    submissionBlockedReason(rules) ??
    siteActivityError(rules.project.status, "SUBMIT_PROGRESS") ??
    dependentWorkError(rules.predecessors.map((item) => item.predecessor));

  return {
    ...toWorkerTaskItem(task),
    remainingQuantity: remainingQuantity(task),
    blockedReason,
  };
}

export async function getMySubmissions(): Promise<ProgressReportItem[]> {
  const user = await requirePermission(Permission.PROGRESS_SUBMIT);

  const reports = await prisma.progressReport.findMany({
    where: { workerId: user.id },
    select: reportSelect,
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return reports.map(toProgressReportItem);
}

/* ========================================
   WORKER: SUBMIT PROGRESS
======================================== */

async function storePhotos(files: File[], userId: string) {
  const storage = getStorage();
  const stored: StoredFile[] = [];

  try {
    for (const file of files) {
      stored.push(await storage.save(file, `progress/${userId}`));
    }
  } catch (error) {
    await Promise.all(stored.map((file) => storage.remove(file.storageKey)));
    throw error;
  }

  return stored;
}

async function discardPhotos(files: StoredFile[]) {
  const storage = getStorage();
  await Promise.all(files.map((file) => storage.remove(file.storageKey)));
}

export async function submitProgress(input: unknown, files: File[]) {
  const user = await requireWorker();

  const data = submitProgressSchema.parse(input);

  const photoError = validatePhotoFiles(files);

  if (photoError) {
    throw new DomainError(photoError, "photos");
  }

  const task = await prisma.task.findFirst({
    where: {
      id: data.taskId,
      assignments: { some: { workerId: user.id, unassignedAt: null } },
      project: { members: { some: { userId: user.id } } },
    },
    select: {
      id: true,
      name: true,
      projectId: true,
      status: true,
      plannedQuantity: true,
      plannedEffort: true,
      verifiedQuantity: true,
      supervisorId: true,
      requiresHoldPoint: true,
      progressPercent: true,
      project: { select: { status: true } },
      predecessors: {
        select: { predecessor: { select: { name: true, requiresHoldPoint: true, status: true } } },
      },
    },
  });

  if (!task) {
    throw new DomainError("You are not assigned to this task.");
  }

  const statusError = siteActivityError(task.project.status, "SUBMIT_PROGRESS");

  if (statusError) {
    throw new DomainError(statusError);
  }

  // Completed, awaiting inspection, or failed inspection at 100%:
  // no new quantity (prevents duplicate quantities during correction).
  const blockedReason = submissionBlockedReason(task);

  if (blockedReason) {
    throw new DomainError(blockedReason);
  }

  // Dependent work waits for hold-point predecessors to pass.
  const dependentError = dependentWorkError(
    task.predecessors.map((item) => item.predecessor)
  );

  if (dependentError) {
    throw new DomainError(dependentError);
  }

  if (!task.supervisorId) {
    throw new DomainError(
      "This task has no site supervisor yet, so progress cannot be verified. Ask the Project Manager to assign one."
    );
  }

  const remaining = remainingQuantity(task);

  if (remaining !== null && data.quantity > remaining) {
    throw new DomainError(
      `Quantity cannot exceed the remaining planned work (${remaining}).`,
      "quantity"
    );
  }

  // Files are written first; the database record is created only if
  // every file was stored, and files are removed if the record fails.

  const stored = await storePhotos(files, user.id);

  try {
    return await prisma.$transaction(async (tx) => {
      const report = await tx.progressReport.create({
        data: {
          taskId: task.id,
          workerId: user.id,
          workDate: data.workDate,
          quantity: data.quantity,
          note: data.note,
          delayReason: data.delayReason,
          photos: {
            create: stored.map((file) => ({ ...file, uploadedById: user.id })),
          },
        },
      });

      await createAuditLog(
        {
          actorId: user.id,
          action: "PROGRESS_SUBMITTED",
          entityType: "ProgressReport",
          entityId: report.id,
          description: `Submitted ${data.quantity} of progress for ${task.name}.`,
          metadata: {
            projectId: task.projectId,
            taskId: task.id,
            quantity: data.quantity,
            photoCount: stored.length,
          },
        },
        tx
      );

      return report;
    });
  } catch (error) {
    await discardPhotos(stored);
    throw error;
  }
}

/* Worker adds photos after the supervisor requested more evidence. */

export async function addEvidence(input: unknown, files: File[]) {
  const user = await requireWorker();

  const data = evidenceSchema.parse(input);

  const photoError = validatePhotoFiles(files);

  if (photoError) {
    throw new DomainError(photoError, "photos");
  }

  const report = await prisma.progressReport.findFirst({
    where: { id: data.reportId, workerId: user.id },
    select: {
      id: true,
      status: true,
      note: true,
      task: { select: { name: true, projectId: true, project: { select: { status: true } } } },
    },
  });

  if (!report) {
    throw new DomainError("Submission not found.");
  }

  const statusError = siteActivityError(report.task.project.status, "SUBMIT_PROGRESS");

  if (statusError) {
    throw new DomainError(statusError);
  }

  if (report.status !== ProgressReportStatus.EVIDENCE_REQUESTED) {
    throw new DomainError("This submission is not waiting for more evidence.");
  }

  const stored = await storePhotos(files, user.id);

  try {
    return await prisma.$transaction(async (tx) => {
      await tx.progressReport.update({
        where: { id: report.id },
        data: {
          status: ProgressReportStatus.SUBMITTED,
          note: data.note ?? report.note,
          photos: {
            create: stored.map((file) => ({ ...file, uploadedById: user.id })),
          },
        },
      });

      await createAuditLog(
        {
          actorId: user.id,
          action: "PROGRESS_RESUBMITTED",
          entityType: "ProgressReport",
          entityId: report.id,
          description: `Added evidence for ${report.task.name}.`,
          metadata: { projectId: report.task.projectId, photoCount: stored.length },
        },
        tx
      );

      return { changed: true };
    });
  } catch (error) {
    await discardPhotos(stored);
    throw error;
  }
}
