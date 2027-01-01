import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { Role } from "@/generated/prisma/enums";

import { Permission } from "@/constants/permissions";
import { DomainError } from "@/lib/action-errors";
import { toDateInput } from "@/lib/dates";
import {
  allocationErrors,
  equipmentActionError,
  equipmentStatusFor,
  rentError,
  taskAllocationError,
} from "@/lib/equipment";
import { requirePermission } from "@/lib/permissions";
import { requireProjectAccess } from "@/lib/project-access";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/purchasing";
import { idSchema } from "@/validations/common.schema";
import { equipmentAllocationSchema, equipmentNoteSchema, equipmentSchema } from "@/validations/equipment.schema";
import { createAuditLog } from "@/services/audit.service";
import { siteIssuesForBookedTasks } from "@/services/equipment-breakdown.service";

import type {
  EquipmentBooking,
  EquipmentDetail,
  EquipmentItem,
  TaskEquipmentPanel,
} from "@/types/master-data.types";

/* ========================================
   EQUIPMENT REGISTER (LIVE)
   One list for the whole company, kept by the Procurement Officer.
   Breakdowns and repairs are written to the register history.
   Equipment is never deleted; idle equipment can be retired (inactive).
======================================== */

const equipmentSelect = {
  id: true,
  code: true,
  name: true,
  ownership: true,
  dailyRent: true,
  status: true,
  isActive: true,
} satisfies Prisma.EquipmentSelect;

const personName = (user: { firstName: string; lastName: string }) => `${user.firstName} ${user.lastName}`;

/* The register is company-wide, but a project's task names are shown only
   to people on that project. Admins and the Procurement Officer see all. */
async function visibleProjectIds(user: { id: string; role: Role }): Promise<Set<string> | null> {
  if (user.role === Role.SYSTEM_ADMIN || user.role === Role.PROCUREMENT_OFFICER) {
    return null;
  }

  const memberships = await prisma.projectMember.findMany({ where: { userId: user.id }, select: { projectId: true } });

  return new Set(memberships.map((membership) => membership.projectId));
}

const bookingSelect = {
  id: true,
  fromDate: true,
  toDate: true,
  releasedAt: true,
  allocatedBy: { select: { firstName: true, lastName: true } },
  task: { select: { id: true, name: true, project: { select: { id: true, name: true } } } },
} satisfies Prisma.EquipmentAllocationSelect;

type BookingRow = Prisma.EquipmentAllocationGetPayload<{ select: typeof bookingSelect }>;

function toBooking(row: BookingRow, visible: Set<string> | null): EquipmentBooking {
  const canSee = visible === null || visible.has(row.task.project.id);

  return {
    id: row.id,
    fromDate: toDateInput(row.fromDate),
    toDate: toDateInput(row.toDate),
    releasedAt: row.releasedAt?.toISOString() ?? null,
    visible: canSee,
    projectId: canSee ? row.task.project.id : null,
    projectName: canSee ? row.task.project.name : null,
    taskId: canSee ? row.task.id : null,
    taskName: canSee ? row.task.name : null,
    allocatedBy: canSee ? personName(row.allocatedBy) : null,
  };
}

async function openAllocationCount(tx: Prisma.TransactionClient, equipmentId: string) {
  return tx.equipmentAllocation.count({ where: { equipmentId, releasedAt: null } });
}

export async function getEquipmentList(): Promise<EquipmentItem[]> {
  await requirePermission(Permission.PROCUREMENT_VIEW);

  return prisma.equipment.findMany({
    select: equipmentSelect,
    orderBy: [{ isActive: "desc" }, { code: "asc" }],
  });
}

export async function getEquipmentDetail(equipmentId: string): Promise<EquipmentDetail | null> {
  const user = await requirePermission(Permission.PROCUREMENT_VIEW);
  const visible = await visibleProjectIds(user);

  const row = await prisma.equipment.findUnique({
    where: { id: idSchema.parse(equipmentId) },
    select: {
      ...equipmentSelect,
      events: {
        select: {
          id: true,
          type: true,
          note: true,
          createdAt: true,
          recordedBy: { select: { firstName: true, lastName: true } },
          siteIssue: { select: { code: true } },
        },
        orderBy: { createdAt: "desc" },
      },
      allocations: { select: bookingSelect, orderBy: [{ releasedAt: { sort: "desc", nulls: "first" } }, { fromDate: "desc" }] },
    },
  });

  if (!row) {
    return null;
  }

  return {
    ...row,
    events: row.events.map((event) => ({
      id: event.id,
      type: event.type,
      note: event.note,
      recordedBy: personName(event.recordedBy),
      createdAt: event.createdAt.toISOString(),
      siteIssueCode: event.siteIssue?.code ?? null,
    })),
    bookings: row.allocations.map((allocation) => toBooking(allocation, visible)),
  };
}

function parseEquipment(input: unknown) {
  const data = equipmentSchema.parse(input);
  const error = rentError(data.ownership, data.dailyRent);

  if (error) {
    throw new DomainError(error, "dailyRent");
  }

  return data;
}

export async function createEquipment(input: unknown) {
  const user = await requirePermission(Permission.EQUIPMENT_MANAGE);
  const data = parseEquipment(input);

  return prisma.$transaction(
    async (tx) => {
      const codes = await tx.equipment.findMany({ select: { code: true } });
      const equipment = await tx.equipment.create({
        data: { ...data, code: nextCode("EQ", codes.map((row) => row.code)), createdById: user.id },
        select: equipmentSelect,
      });

      await createAuditLog(
        {
          actorId: user.id,
          action: "EQUIPMENT_CREATED",
          entityType: "Equipment",
          entityId: equipment.id,
          description: `Added equipment ${equipment.code} ${equipment.name} (${equipment.ownership.toLowerCase()}).`,
          metadata: { dailyRent: equipment.dailyRent },
        },
        tx
      );

      return equipment;
    },
    { isolationLevel: "Serializable" }
  );
}

export async function updateEquipment(equipmentId: string, input: unknown) {
  const user = await requirePermission(Permission.EQUIPMENT_MANAGE);
  const id = idSchema.parse(equipmentId);
  const data = parseEquipment(input);

  return prisma.$transaction(async (tx) => {
    const before = await tx.equipment.findUnique({ where: { id }, select: equipmentSelect });

    if (!before) {
      throw new DomainError("This equipment no longer exists.");
    }

    const equipment = await tx.equipment.update({ where: { id }, data, select: equipmentSelect });

    await createAuditLog(
      {
        actorId: user.id,
        action: "EQUIPMENT_UPDATED",
        entityType: "Equipment",
        entityId: id,
        description: `Updated equipment ${equipment.code} ${equipment.name}.`,
        metadata: {
          before: { name: before.name, ownership: before.ownership, dailyRent: before.dailyRent },
          after: data,
        },
      },
      tx
    );

    return equipment;
  });
}

export async function setEquipmentActive(equipmentId: string, isActive: boolean) {
  const user = await requirePermission(Permission.EQUIPMENT_MANAGE);
  const id = idSchema.parse(equipmentId);

  return prisma.$transaction(async (tx) => {
    const before = await tx.equipment.findUnique({ where: { id }, select: equipmentSelect });

    if (!before) {
      throw new DomainError("This equipment no longer exists.");
    }

    if (before.isActive === isActive) {
      throw new DomainError(`${before.code} is already ${isActive ? "active" : "retired"}.`);
    }

    if (!isActive && before.status !== "AVAILABLE") {
      throw new DomainError(`${before.code} can be retired only when it is available (not in use or under repair).`);
    }

    const equipment = await tx.equipment.update({ where: { id }, data: { isActive }, select: equipmentSelect });

    await createAuditLog(
      {
        actorId: user.id,
        action: isActive ? "EQUIPMENT_ACTIVATED" : "EQUIPMENT_RETIRED",
        entityType: "Equipment",
        entityId: id,
        description: `${isActive ? "Returned" : "Retired"} equipment ${equipment.code} ${equipment.name}${isActive ? " to service" : ""}.`,
      },
      tx
    );

    return equipment;
  });
}

/* Procurement Officer: a machine in the store (or anywhere) broke down. */
export async function recordEquipmentBreakdown(equipmentId: string, input: unknown) {
  const user = await requirePermission(Permission.EQUIPMENT_MANAGE);
  const id = idSchema.parse(equipmentId);
  const { note } = equipmentNoteSchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
      const equipment = await tx.equipment.findUnique({ where: { id }, select: equipmentSelect });

      if (!equipment) {
        throw new DomainError("This equipment no longer exists.");
      }

      const error = equipmentActionError(equipment.status, "BREAKDOWN");

      if (error) {
        throw new DomainError(error);
      }

      await tx.equipment.update({ where: { id }, data: { status: "UNDER_REPAIR" } });
      await tx.equipmentEvent.create({ data: { equipmentId: id, type: "BREAKDOWN", note, recordedById: user.id } });

      await createAuditLog(
        {
          actorId: user.id,
          action: "EQUIPMENT_BREAKDOWN",
          entityType: "Equipment",
          entityId: id,
          description: `Marked ${equipment.code} ${equipment.name} as broken down.`,
          metadata: { note, previousStatus: equipment.status },
        },
        tx
      );

      const siteIssues = await siteIssuesForBookedTasks(tx, { equipment, note, userId: user.id });

      return { code: equipment.code, name: equipment.name, siteIssues };
    },
    { isolationLevel: "Serializable" }
  );
}

/* Procurement Officer: repaired, or the breakdown was a false alarm (say so in the note). */
export async function markEquipmentRepaired(equipmentId: string, input: unknown) {
  const user = await requirePermission(Permission.EQUIPMENT_MANAGE);
  const id = idSchema.parse(equipmentId);
  const { note } = equipmentNoteSchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
      const equipment = await tx.equipment.findUnique({ where: { id }, select: equipmentSelect });

      if (!equipment) {
        throw new DomainError("This equipment no longer exists.");
      }

      const error = equipmentActionError(equipment.status, "REPAIRED");

      if (error) {
        throw new DomainError(error);
      }

      const status = equipmentStatusFor(false, await openAllocationCount(tx, id));

      await tx.equipment.update({ where: { id }, data: { status } });
      await tx.equipmentEvent.create({ data: { equipmentId: id, type: "REPAIRED", note, recordedById: user.id } });

      await createAuditLog(
        {
          actorId: user.id,
          action: "EQUIPMENT_REPAIRED",
          entityType: "Equipment",
          entityId: id,
          description: `Marked ${equipment.code} ${equipment.name} as repaired.`,
          metadata: { note, status },
        },
        tx
      );

      const openIssues = await tx.siteIssue.count({ where: { equipmentId: id, status: "OPEN" } });

      return { code: equipment.code, name: equipment.name, status, openIssues };
    },
    { isolationLevel: "Serializable" }
  );
}

/* ========================================
   TASK ALLOCATION (FR-10)
   The Project Manager books a machine for a task between two dates.
   Bookings may not overlap; equipment under repair cannot be booked.
======================================== */

export async function getTaskEquipment(projectId: string, taskId: string): Promise<TaskEquipmentPanel | null> {
  const user = await requireProjectAccess(projectId, Permission.TASK_VIEW);
  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId },
    select: { plannedStart: true, plannedEnd: true },
  });

  if (!task) {
    return null;
  }

  const visible = await visibleProjectIds(user);
  const [allocations, equipment] = await Promise.all([
    prisma.equipmentAllocation.findMany({
      where: { taskId },
      select: {
        id: true,
        fromDate: true,
        toDate: true,
        releasedAt: true,
        allocatedBy: { select: { firstName: true, lastName: true } },
        releasedBy: { select: { firstName: true, lastName: true } },
        equipment: { select: { id: true, code: true, name: true, status: true } },
      },
      orderBy: [{ releasedAt: { sort: "desc", nulls: "first" } }, { fromDate: "asc" }],
    }),
    prisma.equipment.findMany({
      where: { isActive: true, status: { not: "UNDER_REPAIR" } },
      select: {
        id: true,
        code: true,
        name: true,
        status: true,
        allocations: { where: { releasedAt: null }, select: bookingSelect, orderBy: { fromDate: "asc" } },
      },
      orderBy: { code: "asc" },
    }),
  ]);

  return {
    allocations: allocations.map((allocation) => ({
      id: allocation.id,
      equipmentId: allocation.equipment.id,
      code: allocation.equipment.code,
      name: allocation.equipment.name,
      status: allocation.equipment.status,
      fromDate: toDateInput(allocation.fromDate),
      toDate: toDateInput(allocation.toDate),
      releasedAt: allocation.releasedAt?.toISOString() ?? null,
      allocatedBy: personName(allocation.allocatedBy),
      releasedBy: allocation.releasedBy ? personName(allocation.releasedBy) : null,
    })),
    options: equipment.map((item) => ({
      id: item.id,
      code: item.code,
      name: item.name,
      status: item.status,
      busy: item.allocations.map((row) => {
        const booking = toBooking(row, visible);

        return {
          fromDate: booking.fromDate,
          toDate: booking.toDate,
          label: booking.visible ? `${booking.taskName} (${booking.projectName})` : "Another project",
        };
      }),
    })),
    defaultFrom: task.plannedStart ? toDateInput(task.plannedStart) : null,
    defaultTo: task.plannedEnd ? toDateInput(task.plannedEnd) : null,
  };
}

export async function allocateEquipment(projectId: string, taskId: string, input: unknown) {
  const user = await requireProjectAccess(projectId, Permission.EQUIPMENT_ALLOCATE);
  const data = equipmentAllocationSchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
      const task = await tx.task.findFirst({
        where: { id: taskId, projectId },
        select: { id: true, name: true, status: true, project: { select: { status: true } } },
      });

      if (!task) {
        throw new DomainError("Task not found.");
      }

      const statusError = taskAllocationError(task.project.status, task.status);

      if (statusError) {
        throw new DomainError(statusError);
      }

      const equipment = await tx.equipment.findUnique({
        where: { id: data.equipmentId },
        select: {
          ...equipmentSelect,
          allocations: { where: { releasedAt: null }, select: { fromDate: true, toDate: true, task: { select: { name: true } } } },
        },
      });

      if (!equipment || !equipment.isActive) {
        throw new DomainError("Choose equipment that is in service.", "equipmentId");
      }

      const errors = allocationErrors({
        status: equipment.status,
        fromDate: data.fromDate,
        toDate: data.toDate,
        openAllocations: equipment.allocations.map((allocation) => ({
          fromDate: toDateInput(allocation.fromDate),
          toDate: toDateInput(allocation.toDate),
          taskName: allocation.task.name,
        })),
      });
      const [field, message] = Object.entries(errors)[0] ?? [];

      if (field && message) {
        throw new DomainError(message, field);
      }

      const allocation = await tx.equipmentAllocation.create({
        data: {
          equipmentId: equipment.id,
          taskId: task.id,
          fromDate: new Date(`${data.fromDate}T00:00:00.000Z`),
          toDate: new Date(`${data.toDate}T00:00:00.000Z`),
          allocatedById: user.id,
        },
        select: { id: true },
      });

      await tx.equipment.update({
        where: { id: equipment.id },
        data: { status: equipmentStatusFor(false, equipment.allocations.length + 1) },
      });

      await createAuditLog(
        {
          actorId: user.id,
          action: "EQUIPMENT_ALLOCATED",
          entityType: "EquipmentAllocation",
          entityId: allocation.id,
          description: `Allocated ${equipment.code} ${equipment.name} to ${task.name} from ${data.fromDate} to ${data.toDate}.`,
          metadata: { projectId, taskId: task.id, equipmentId: equipment.id },
        },
        tx
      );

      return { code: equipment.code, name: equipment.name, taskName: task.name };
    },
    { isolationLevel: "Serializable" }
  );
}

export async function releaseEquipmentAllocation(projectId: string, allocationId: string) {
  const user = await requireProjectAccess(projectId, Permission.EQUIPMENT_ALLOCATE);
  const id = idSchema.parse(allocationId);

  return prisma.$transaction(
    async (tx) => {
      const allocation = await tx.equipmentAllocation.findFirst({
        where: { id, task: { projectId } },
        select: {
          id: true,
          releasedAt: true,
          task: { select: { id: true, name: true } },
          equipment: { select: { id: true, code: true, name: true, status: true } },
        },
      });

      if (!allocation) {
        throw new DomainError("Allocation not found.");
      }

      if (allocation.releasedAt) {
        throw new DomainError(`${allocation.equipment.code} was already released from this task.`);
      }

      await tx.equipmentAllocation.update({ where: { id }, data: { releasedAt: new Date(), releasedById: user.id } });

      const status = equipmentStatusFor(
        allocation.equipment.status === "UNDER_REPAIR",
        await openAllocationCount(tx, allocation.equipment.id)
      );

      await tx.equipment.update({ where: { id: allocation.equipment.id }, data: { status } });

      await createAuditLog(
        {
          actorId: user.id,
          action: "EQUIPMENT_RELEASED",
          entityType: "EquipmentAllocation",
          entityId: id,
          description: `Released ${allocation.equipment.code} ${allocation.equipment.name} from ${allocation.task.name}.`,
          metadata: { projectId, taskId: allocation.task.id, equipmentId: allocation.equipment.id, status },
        },
        tx
      );

      return { code: allocation.equipment.code, taskName: allocation.task.name };
    },
    { isolationLevel: "Serializable" }
  );
}

/* Site issue form: machines allocated to each of the reporter's tasks. */
export async function getAllocatedEquipmentForTasks(taskIds: string[]) {
  await requirePermission(Permission.SITE_ISSUE_REPORT);

  const bookings = await prisma.equipmentAllocation.findMany({
    where: { taskId: { in: taskIds }, releasedAt: null },
    select: { taskId: true, equipment: { select: { id: true, code: true, name: true, status: true } } },
    orderBy: { equipment: { code: "asc" } },
  });

  const byTask = new Map<string, { id: string; label: string }[]>();

  for (const booking of bookings) {
    const list = byTask.get(booking.taskId) ?? [];
    const repair = booking.equipment.status === "UNDER_REPAIR" ? " (already under repair)" : "";

    if (!list.some((item) => item.id === booking.equipment.id)) {
      list.push({ id: booking.equipment.id, label: `${booking.equipment.code} ${booking.equipment.name}${repair}` });
    }

    byTask.set(booking.taskId, list);
  }

  return byTask;
}
