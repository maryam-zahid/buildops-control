import "server-only";

import { Role, TaskStatus } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/action-errors";
import { CpmCycleError, wouldCreateCycle } from "@/lib/cpm";
import { requireProjectAccess } from "@/lib/project-access";
import { planEditError } from "@/lib/project-status-rules";
import { calculateTaskPercent } from "@/lib/progress";
import {
  dependencyRemovalError,
  holdPointLockReason,
  statusAfterVerification,
} from "@/lib/hold-point";

import { Permission } from "@/constants/permissions";

import { createAuditLog } from "@/services/audit.service";
import { recalculateProjectSchedule } from "@/services/schedule.service";

import {
  dependencySchema,
  phaseSchema,
  supervisorSchema,
  taskSchema,
  workerAssignmentSchema,
} from "@/validations/task.schema";

import type {
  PhaseOption,
  PhaseWithTasks,
  TaskDetails,
  TaskListItem,
} from "@/types/task.types";
import type { UserOption } from "@/types/project.types";

/* ========================================
   SHARED SELECTS AND MAPPERS
======================================== */

const taskListSelect = {
  id: true,
  phaseId: true,
  name: true,
  floor: true,
  zone: true,
  priority: true,
  durationDays: true,
  plannedEffort: true,
  plannedQuantity: true,
  unit: true,
  earlyStart: true,
  earlyFinish: true,
  totalFloat: true,
  isCritical: true,
  plannedStart: true,
  plannedEnd: true,
  baselineStart: true,
  baselineEnd: true,
  actualStart: true,
  actualFinish: true,
  status: true,
  verifiedQuantity: true,
  progressPercent: true,
  phase: { select: { name: true } },
  supervisor: { select: { firstName: true, lastName: true } },
} satisfies Prisma.TaskSelect;

type TaskListRow = Prisma.TaskGetPayload<{ select: typeof taskListSelect }>;

function toTaskListItem(task: TaskListRow): TaskListItem {
  return {
    id: task.id,
    phaseId: task.phaseId,
    phaseName: task.phase.name,
    name: task.name,
    floor: task.floor,
    zone: task.zone,
    priority: task.priority,
    durationDays: task.durationDays,
    plannedEffort: task.plannedEffort,
    plannedQuantity: task.plannedQuantity,
    unit: task.unit,
    earlyStart: task.earlyStart,
    earlyFinish: task.earlyFinish,
    totalFloat: task.totalFloat,
    isCritical: task.isCritical,
    plannedStart: task.plannedStart?.toISOString() ?? null,
    plannedEnd: task.plannedEnd?.toISOString() ?? null,
    baselineStart: task.baselineStart?.toISOString() ?? null,
    baselineEnd: task.baselineEnd?.toISOString() ?? null,
    actualStart: task.actualStart?.toISOString() ?? null,
    actualFinish: task.actualFinish?.toISOString() ?? null,
    status: task.status,
    verifiedQuantity: task.verifiedQuantity,
    progressPercent: task.progressPercent,
    supervisorName: task.supervisor
      ? `${task.supervisor.firstName} ${task.supervisor.lastName}`
      : null,
  };
}

/* Planning is locked once the project is completed. */

async function assertPlanEditable(
  tx: Prisma.TransactionClient,
  projectId: string
) {
  const project = await tx.project.findUnique({
    where: { id: projectId },
    select: { status: true },
  });

  const error = project ? planEditError(project.status) : "Project not found.";

  if (error) {
    throw new DomainError(error);
  }
}

/* Convert a CPM loop into a readable form error. */

async function withSchedule<T>(
  tx: Prisma.TransactionClient,
  projectId: string,
  result: T
) {
  try {
    await recalculateProjectSchedule(tx, projectId);
  } catch (error) {
    if (error instanceof CpmCycleError) {
      throw new DomainError(
        "This dependency would create a circular loop in the schedule.",
        "predecessorId"
      );
    }

    throw error;
  }

  return result;
}

/* ========================================
   READ OPERATIONS
======================================== */

export async function getProjectPlan(
  projectId: string
): Promise<PhaseWithTasks[]> {
  await requireProjectAccess(projectId, Permission.TASK_VIEW);

  const phases = await prisma.projectPhase.findMany({
    where: { projectId },
    select: {
      id: true,
      name: true,
      sortOrder: true,
      tasks: {
        select: taskListSelect,
        orderBy: [{ earlyStart: "asc" }, { createdAt: "asc" }],
      },
    },
    orderBy: { sortOrder: "asc" },
  });

  return phases.map((phase) => ({
    id: phase.id,
    name: phase.name,
    sortOrder: phase.sortOrder,
    tasks: phase.tasks.map(toTaskListItem),
  }));
}

export async function getPhaseOptions(
  projectId: string
): Promise<PhaseOption[]> {
  await requireProjectAccess(projectId, Permission.TASK_VIEW);

  return prisma.projectPhase.findMany({
    where: { projectId },
    select: { id: true, name: true },
    orderBy: { sortOrder: "asc" },
  });
}

async function getMemberOptions(projectId: string, role: Role) {
  const members = await prisma.projectMember.findMany({
    where: { projectId, user: { role, isActive: true } },
    select: {
      user: {
        select: { id: true, firstName: true, lastName: true, role: true },
      },
    },
    orderBy: { user: { firstName: "asc" } },
  });

  return members.map(
    (member): UserOption => ({
      id: member.user.id,
      name: `${member.user.firstName} ${member.user.lastName}`,
      role: member.user.role,
    })
  );
}

export async function getTaskDetails(
  projectId: string,
  taskId: string
): Promise<TaskDetails | null> {
  await requireProjectAccess(projectId, Permission.TASK_VIEW);

  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId },
    select: {
      ...taskListSelect,
      projectId: true,
      requiresHoldPoint: true,
      drawingReference: true,
      lateStart: true,
      lateFinish: true,
      supervisorId: true,
      project: { select: { name: true } },
      predecessors: {
        select: {
          id: true,
          predecessor: { select: { id: true, name: true, status: true } },
        },
      },
      successors: {
        select: {
          id: true,
          successor: { select: { id: true, name: true, status: true } },
        },
      },
      assignments: {
        select: {
          id: true,
          workerId: true,
          assignedAt: true,
          unassignedAt: true,
          worker: { select: { firstName: true, lastName: true } },
          assignedBy: { select: { firstName: true, lastName: true } },
        },
        orderBy: { assignedAt: "desc" },
      },
      reports: {
        select: {
          id: true,
          workDate: true,
          quantity: true,
          verifiedQuantity: true,
          status: true,
          feedback: true,
          worker: { select: { firstName: true, lastName: true } },
          photos: { select: { id: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!task) {
    return null;
  }

  return {
    ...toTaskListItem(task),
    projectId: task.projectId,
    projectName: task.project.name,
    requiresHoldPoint: task.requiresHoldPoint,
    drawingReference: task.drawingReference,
    lateStart: task.lateStart,
    lateFinish: task.lateFinish,
    supervisorId: task.supervisorId,
    predecessors: task.predecessors.map((dependency) => ({
      dependencyId: dependency.id,
      taskId: dependency.predecessor.id,
      name: dependency.predecessor.name,
      status: dependency.predecessor.status,
    })),
    successors: task.successors.map((dependency) => ({
      dependencyId: dependency.id,
      taskId: dependency.successor.id,
      name: dependency.successor.name,
      status: dependency.successor.status,
    })),
    assignments: task.assignments.map((assignment) => ({
      assignmentId: assignment.id,
      workerId: assignment.workerId,
      workerName: `${assignment.worker.firstName} ${assignment.worker.lastName}`,
      assignedByName: `${assignment.assignedBy.firstName} ${assignment.assignedBy.lastName}`,
      assignedAt: assignment.assignedAt.toISOString(),
      unassignedAt: assignment.unassignedAt?.toISOString() ?? null,
    })),
    reports: task.reports.map((report) => ({
      id: report.id,
      workerName: `${report.worker.firstName} ${report.worker.lastName}`,
      workDate: report.workDate.toISOString(),
      quantity: report.quantity,
      verifiedQuantity: report.verifiedQuantity,
      status: report.status,
      feedback: report.feedback,
      photoIds: report.photos.map((photo) => photo.id),
    })),
  };
}

/* Options used by the Task Details management panels. */

export async function getTaskManagementOptions(
  projectId: string,
  taskId: string
) {
  await requireProjectAccess(projectId, Permission.TASK_VIEW);

  const [tasks, supervisors, workers] = await Promise.all([
    prisma.task.findMany({
      where: { projectId, id: { not: taskId } },
      select: { id: true, name: true, phase: { select: { name: true } } },
      orderBy: [{ earlyStart: "asc" }, { name: "asc" }],
    }),
    getMemberOptions(projectId, Role.SITE_SUPERVISOR),
    getMemberOptions(projectId, Role.WORKER),
  ]);

  return {
    taskOptions: tasks.map((task) => ({
      id: task.id,
      name: `${task.name} (${task.phase.name})`,
    })),
    supervisors,
    workers,
  };
}

/* ========================================
   PHASES AND TASKS
======================================== */

export async function createPhase(projectId: string, input: unknown) {
  const user = await requireProjectAccess(projectId, Permission.TASK_MANAGE);

  const data = phaseSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    await assertPlanEditable(tx, projectId);

    const last = await tx.projectPhase.findFirst({
      where: { projectId },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });

    const phase = await tx.projectPhase.create({
      data: {
        projectId,
        name: data.name,
        sortOrder: (last?.sortOrder ?? 0) + 1,
      },
    });

    await createAuditLog(
      {
        actorId: user.id,
        action: "PHASE_CREATED",
        entityType: "ProjectPhase",
        entityId: phase.id,
        description: `Added phase ${phase.name}.`,
        metadata: { projectId },
      },
      tx
    );

    return phase;
  });
}

async function assertPhase(
  tx: Prisma.TransactionClient,
  projectId: string,
  phaseId: string
) {
  const phase = await tx.projectPhase.findFirst({
    where: { id: phaseId, projectId },
    select: { id: true },
  });

  if (!phase) {
    throw new DomainError("Select a phase of this project.", "phaseId");
  }
}

export async function createTask(projectId: string, input: unknown) {
  const user = await requireProjectAccess(projectId, Permission.TASK_MANAGE);

  const data = taskSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    await assertPlanEditable(tx, projectId);

    await assertPhase(tx, projectId, data.phaseId);

    const task = await tx.task.create({
      data: { projectId, ...data },
    });

    await createAuditLog(
      {
        actorId: user.id,
        action: "TASK_CREATED",
        entityType: "Task",
        entityId: task.id,
        description: `Created task ${task.name}.`,
        metadata: { projectId, durationDays: task.durationDays },
      },
      tx
    );

    return withSchedule(tx, projectId, task);
  });
}

export async function updateTask(
  projectId: string,
  taskId: string,
  input: unknown
) {
  const user = await requireProjectAccess(projectId, Permission.TASK_MANAGE);

  const data = taskSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    await assertPlanEditable(tx, projectId);

    const existing = await tx.task.findFirst({
      where: { id: taskId, projectId },
    });

    if (!existing) {
      throw new DomainError("Task not found.");
    }

    await assertPhase(tx, projectId, data.phaseId);

    const fields = Object.keys(data) as (keyof typeof data)[];

    const changedFields = fields.filter(
      (field) => existing[field] !== data[field]
    );

    if (changedFields.length === 0) {
      return { changed: false };
    }

    // A lower planned quantity must not fall below verified work.

    if (
      data.plannedQuantity !== null &&
      data.plannedQuantity < existing.verifiedQuantity
    ) {
      throw new DomainError(
        "Planned quantity cannot be less than the quantity already verified.",
        "plannedQuantity"
      );
    }

    // G5: the PM cannot bypass an inspection by editing the plan.

    const holdPointChanged = existing.requiresHoldPoint !== data.requiresHoldPoint;
    const quantityChanged = existing.plannedQuantity !== data.plannedQuantity;

    if (holdPointChanged || quantityChanged) {
      const inspectionCount = await tx.inspection.count({ where: { taskId } });
      const lockReason = holdPointLockReason({ ...existing, inspectionCount });

      if (lockReason) {
        throw new DomainError(lockReason, holdPointChanged ? "requiresHoldPoint" : "plannedQuantity");
      }
    }

    // Keep percent and status consistent with the new plan values
    // (e.g. a lower planned quantity can bring verified work to 100%).

    const progressPercent = calculateTaskPercent({
      plannedEffort: data.plannedEffort,
      plannedQuantity: data.plannedQuantity,
      verifiedQuantity: existing.verifiedQuantity,
    });

    const hasVerifiedWork = existing.verifiedQuantity > 0;
    const isOpen =
      existing.status === TaskStatus.NOT_STARTED || existing.status === TaskStatus.IN_PROGRESS;

    const status =
      isOpen && hasVerifiedWork
        ? (statusAfterVerification(progressPercent, data.requiresHoldPoint) as TaskStatus)
        : existing.status;

    const now = new Date();
    const actualFinish =
      status === TaskStatus.COMPLETED && existing.status !== TaskStatus.COMPLETED
        ? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
        : existing.actualFinish;

    await tx.task.update({
      where: { id: taskId },
      data: { ...data, progressPercent, status, actualFinish },
    });

    await createAuditLog(
      {
        actorId: user.id,
        action: "TASK_UPDATED",
        entityType: "Task",
        entityId: taskId,
        description: `Updated task ${data.name}.`,
        metadata: {
          projectId,
          changedFields,
          previousDurationDays: existing.durationDays,
          newDurationDays: data.durationDays,
          previousStatus: existing.status,
          newStatus: status,
        },
      },
      tx
    );

    return withSchedule(tx, projectId, { changed: true });
  });
}

/* ========================================
   DEPENDENCIES (FINISH-TO-START)
======================================== */

export async function addDependency(projectId: string, input: unknown) {
  const user = await requireProjectAccess(projectId, Permission.TASK_MANAGE);

  const data = dependencySchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
    await assertPlanEditable(tx, projectId);

      const tasks = await tx.task.findMany({
        where: { projectId, id: { in: [data.taskId, data.predecessorId] } },
        select: { id: true, name: true },
      });

      if (tasks.length !== 2) {
        throw new DomainError(
          "Select a predecessor from the same project.",
          "predecessorId"
        );
      }

      const existing = await tx.taskDependency.findMany({
        where: { successor: { projectId } },
        select: { predecessorId: true, successorId: true },
      });

      if (
        existing.some(
          (dependency) =>
            dependency.predecessorId === data.predecessorId &&
            dependency.successorId === data.taskId
        )
      ) {
        return { changed: false };
      }

      if (wouldCreateCycle(existing, data.predecessorId, data.taskId)) {
        throw new DomainError(
          "This dependency would create a circular loop in the schedule.",
          "predecessorId"
        );
      }

      await tx.taskDependency.create({
        data: { predecessorId: data.predecessorId, successorId: data.taskId },
      });

      const names = new Map(tasks.map((task) => [task.id, task.name]));

      await createAuditLog(
        {
          actorId: user.id,
          action: "DEPENDENCY_ADDED",
          entityType: "Task",
          entityId: data.taskId,
          description: `${names.get(data.taskId)} now depends on ${names.get(data.predecessorId)}.`,
          metadata: { projectId, predecessorId: data.predecessorId },
        },
        tx
      );

      return withSchedule(tx, projectId, { changed: true });
    },
    { isolationLevel: "Serializable" }
  );
}

export async function removeDependency(
  projectId: string,
  dependencyId: string
) {
  const user = await requireProjectAccess(projectId, Permission.TASK_MANAGE);

  return prisma.$transaction(async (tx) => {
    await assertPlanEditable(tx, projectId);

    const dependency = await tx.taskDependency.findFirst({
      where: { id: dependencyId, successor: { projectId } },
      select: {
        id: true,
        successorId: true,
        predecessorId: true,
        successor: { select: { name: true } },
        predecessor: {
          select: {
            name: true,
            requiresHoldPoint: true,
            status: true,
            progressPercent: true,
            inspections: {
              select: { result: true },
              orderBy: { attempt: "desc" },
              take: 1,
            },
          },
        },
      },
    });

    if (!dependency) {
      return { changed: false };
    }

    // Removing the link must not unblock work behind a due or failed inspection.
    const removalError = dependencyRemovalError({
      ...dependency.predecessor,
      lastResult: dependency.predecessor.inspections[0]?.result ?? null,
    });

    if (removalError) {
      throw new DomainError(removalError);
    }

    await tx.taskDependency.delete({ where: { id: dependency.id } });

    await createAuditLog(
      {
        actorId: user.id,
        action: "DEPENDENCY_REMOVED",
        entityType: "Task",
        entityId: dependency.successorId,
        description: `${dependency.successor.name} no longer depends on ${dependency.predecessor.name}.`,
        metadata: { projectId, predecessorId: dependency.predecessorId },
      },
      tx
    );

    return withSchedule(tx, projectId, { changed: true });
  });
}

/* ========================================
   SUPERVISOR AND WORKER ASSIGNMENT
======================================== */

async function assertActiveMember(
  tx: Prisma.TransactionClient,
  projectId: string,
  userId: string,
  role: Role,
  field: string
) {
  const member = await tx.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
    select: {
      user: {
        select: { firstName: true, lastName: true, role: true, isActive: true },
      },
    },
  });

  if (!member || !member.user.isActive || member.user.role !== role) {
    throw new DomainError(
      "Select an active member of this project with the required role.",
      field
    );
  }

  return member.user;
}

export async function setTaskSupervisor(projectId: string, input: unknown) {
  const user = await requireProjectAccess(projectId, Permission.TASK_MANAGE);

  const data = supervisorSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    await assertPlanEditable(tx, projectId);

    const task = await tx.task.findFirst({
      where: { id: data.taskId, projectId },
      select: { id: true, name: true, supervisorId: true },
    });

    if (!task) {
      throw new DomainError("Task not found.");
    }

    if (task.supervisorId === data.supervisorId) {
      return { changed: false };
    }

    if (data.supervisorId) {
      await assertActiveMember(
        tx,
        projectId,
        data.supervisorId,
        Role.SITE_SUPERVISOR,
        "supervisorId"
      );
    }

    await tx.task.update({
      where: { id: task.id },
      data: { supervisorId: data.supervisorId },
    });

    await createAuditLog(
      {
        actorId: user.id,
        action: "TASK_SUPERVISOR_SET",
        entityType: "Task",
        entityId: task.id,
        description: `Changed the supervisor of ${task.name}.`,
        metadata: {
          projectId,
          previousSupervisorId: task.supervisorId,
          newSupervisorId: data.supervisorId,
        },
      },
      tx
    );

    return { changed: true };
  });
}

/* Project Managers assign on any task; Site Supervisors only on tasks
   they supervise. */

async function assertCanAssign(
  tx: Prisma.TransactionClient,
  actor: { id: string; role: Role },
  projectId: string,
  taskId: string
) {
  const task = await tx.task.findFirst({
    where: { id: taskId, projectId },
    select: { id: true, name: true, supervisorId: true, status: true },
  });

  if (!task) {
    throw new DomainError("Task not found.");
  }

  if (
    actor.role === Role.SITE_SUPERVISOR &&
    task.supervisorId !== actor.id
  ) {
    throw new DomainError(
      "Supervisors can only assign workers to tasks they supervise."
    );
  }

  return task;
}

export async function assignWorker(projectId: string, input: unknown) {
  const user = await requireProjectAccess(projectId, Permission.TASK_ASSIGN);

  const data = workerAssignmentSchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
    await assertPlanEditable(tx, projectId);

      const task = await assertCanAssign(tx, user, projectId, data.taskId);

      const worker = await assertActiveMember(
        tx,
        projectId,
        data.workerId,
        Role.WORKER,
        "workerId"
      );

      const active = await tx.taskAssignment.findFirst({
        where: { taskId: task.id, workerId: data.workerId, unassignedAt: null },
      });

      if (active) {
        return { changed: false };
      }

      const assignment = await tx.taskAssignment.create({
        data: {
          taskId: task.id,
          workerId: data.workerId,
          assignedById: user.id,
        },
      });

      await createAuditLog(
        {
          actorId: user.id,
          action: "TASK_WORKER_ASSIGNED",
          entityType: "Task",
          entityId: task.id,
          description: `Assigned ${worker.firstName} ${worker.lastName} to ${task.name}.`,
          metadata: { projectId, assignmentId: assignment.id, workerId: data.workerId },
        },
        tx
      );

      return { changed: true };
    },
    { isolationLevel: "Serializable" }
  );
}

export async function unassignWorker(
  projectId: string,
  assignmentId: string
) {
  const user = await requireProjectAccess(projectId, Permission.TASK_ASSIGN);

  return prisma.$transaction(async (tx) => {
    await assertPlanEditable(tx, projectId);

    const assignment = await tx.taskAssignment.findFirst({
      where: { id: assignmentId, task: { projectId } },
      select: {
        id: true,
        taskId: true,
        workerId: true,
        unassignedAt: true,
        worker: { select: { firstName: true, lastName: true } },
      },
    });

    if (!assignment || assignment.unassignedAt) {
      return { changed: false };
    }

    const task = await assertCanAssign(tx, user, projectId, assignment.taskId);

    // History is kept: the assignment is closed, never deleted.

    await tx.taskAssignment.update({
      where: { id: assignment.id },
      data: { unassignedAt: new Date() },
    });

    await createAuditLog(
      {
        actorId: user.id,
        action: "TASK_WORKER_UNASSIGNED",
        entityType: "Task",
        entityId: task.id,
        description: `Removed ${assignment.worker.firstName} ${assignment.worker.lastName} from ${task.name}.`,
        metadata: { projectId, assignmentId: assignment.id, workerId: assignment.workerId },
      },
      tx
    );

    return { changed: true };
  });
}
