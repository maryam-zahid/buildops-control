import "server-only";

import {
  InspectionPurpose,
  InspectionResult,
  Role,
  TaskStatus,
} from "@/generated/prisma/enums";

import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/action-errors";
import { hasEffectivePermission } from "@/lib/permission-resolver";
import { requireProjectAccess } from "@/lib/project-access";
import { siteActivityError } from "@/lib/project-status-rules";
import { inspectionError, statusAfterInspection } from "@/lib/hold-point";

import { Permission } from "@/constants/permissions";

import { createAuditLog } from "@/services/audit.service";
import { holdPointInspectionSchema } from "@/validations/inspection.schema";

import type { HoldPointPanelData } from "@/types/inspection.types";

/* ========================================
   HOLD-POINT INSPECTIONS (G5)
   Recorded by the task's Site Supervisor (a member of the project with
   INSPECTION_RECORD). Each attempt is a new row, never edited or deleted,
   so the table keeps the full re-inspection history. Inspections never
   change verified quantities; they only decide COMPLETED vs IN_PROGRESS
   for a task that is already 100% verified.
======================================== */

function todayUtc() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export async function getHoldPointPanel(
  projectId: string,
  taskId: string
): Promise<HoldPointPanelData | null> {
  const user = await requireProjectAccess(projectId, Permission.TASK_VIEW);

  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId },
    select: {
      requiresHoldPoint: true,
      status: true,
      progressPercent: true,
      supervisorId: true,
      project: { select: { status: true } },
      inspections: {
        where: { purpose: InspectionPurpose.HOLD_POINT },
        select: {
          id: true,
          code: true,
          attempt: true,
          result: true,
          notes: true,
          failureReason: true,
          inspectedAt: true,
          progressPercentAtInspection: true,
          inspector: { select: { firstName: true, lastName: true } },
        },
        orderBy: { attempt: "desc" },
      },
    },
  });

  if (!task || !task.requiresHoldPoint) {
    return null;
  }

  const isInspector =
    user.role === Role.SITE_SUPERVISOR &&
    task.supervisorId === user.id &&
    (await hasEffectivePermission(user.role, Permission.INSPECTION_RECORD));

  const blockedReason =
    inspectionError(task) ??
    siteActivityError(task.project.status, "RECORD_INSPECTION");

  return {
    taskStatus: task.status,
    progressPercent: task.progressPercent,
    canRecord: isInspector && blockedReason === null,
    blockedReason,
    history: task.inspections.map((inspection) => ({
      id: inspection.id,
      code: inspection.code,
      attempt: inspection.attempt,
      result: inspection.result,
      notes: inspection.notes,
      failureReason: inspection.failureReason,
      inspectedAt: inspection.inspectedAt.toISOString(),
      inspectorName: `${inspection.inspector.firstName} ${inspection.inspector.lastName}`,
      progressPercentAtInspection: inspection.progressPercentAtInspection,
    })),
  };
}

export async function recordHoldPointInspection(
  projectId: string,
  input: unknown
) {
  const user = await requireProjectAccess(projectId, Permission.INSPECTION_RECORD);

  if (user.role !== Role.SITE_SUPERVISOR) {
    throw new DomainError("Only the task's site supervisor records hold-point inspections.");
  }

  const data = holdPointInspectionSchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
      const task = await tx.task.findFirst({
        where: { id: data.taskId, projectId },
        select: {
          id: true,
          name: true,
          supervisorId: true,
          requiresHoldPoint: true,
          status: true,
          progressPercent: true,
          verifiedQuantity: true,
          project: { select: { status: true } },
        },
      });

      if (!task || task.supervisorId !== user.id) {
        throw new DomainError("Only the task's site supervisor can record this inspection.");
      }

      const statusError = siteActivityError(task.project.status, "RECORD_INSPECTION");
      if (statusError) {
        throw new DomainError(statusError);
      }

      // Checked inside the transaction, so two supervisors (or two clicks)
      // cannot both pass or fail the same attempt.
      const notInspectable = inspectionError(task);
      if (notInspectable) {
        throw new DomainError(notInspectable);
      }

      const [attempts, projectCount] = await Promise.all([
        tx.inspection.count({
          where: { taskId: task.id, purpose: InspectionPurpose.HOLD_POINT },
        }),
        tx.inspection.count({ where: { projectId } }),
      ]);

      const attempt = attempts + 1;
      const code = `INS-${String(projectCount + 1).padStart(4, "0")}`;
      const result = data.result === "PASS" ? InspectionResult.PASS : InspectionResult.FAIL;
      const newStatus =
        statusAfterInspection(data.result) === "COMPLETED"
          ? TaskStatus.COMPLETED
          : TaskStatus.IN_PROGRESS;

      const inspection = await tx.inspection.create({
        data: {
          projectId,
          taskId: task.id,
          code,
          purpose: InspectionPurpose.HOLD_POINT,
          attempt,
          result,
          notes: data.notes,
          failureReason: data.failureReason,
          inspectorId: user.id,
          verifiedQuantityAtInspection: task.verifiedQuantity,
          progressPercentAtInspection: task.progressPercent,
        },
        select: { id: true },
      });

      // Progress stays exactly as verified; only the status changes.
      await tx.task.update({
        where: { id: task.id },
        data: {
          status: newStatus,
          actualFinish: newStatus === TaskStatus.COMPLETED ? todayUtc() : null,
        },
      });

      await createAuditLog(
        {
          actorId: user.id,
          action: result === InspectionResult.PASS ? "INSPECTION_PASSED" : "INSPECTION_FAILED",
          entityType: "Inspection",
          entityId: inspection.id,
          description:
            result === InspectionResult.PASS
              ? `${code}: hold-point inspection ${attempt > 1 ? `(re-inspection ${attempt}) ` : ""}passed for ${task.name}; task completed.`
              : `${code}: hold-point inspection ${attempt > 1 ? `(re-inspection ${attempt}) ` : ""}failed for ${task.name}.`,
          metadata: {
            projectId,
            taskId: task.id,
            attempt,
            result,
            failureReason: data.failureReason,
            notes: data.notes,
            previousTaskStatus: task.status,
            newTaskStatus: newStatus,
          },
        },
        tx
      );

      return { code, result, attempt };
    },
    { isolationLevel: "Serializable" }
  );
}
