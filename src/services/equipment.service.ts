import "server-only";

import { Prisma } from "@/generated/prisma/client";

import { Permission } from "@/constants/permissions";
import { DomainError } from "@/lib/action-errors";
import { equipmentActionError, equipmentStatusFor, rentError } from "@/lib/equipment";
import { requirePermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/purchasing";
import { idSchema } from "@/validations/common.schema";
import { equipmentNoteSchema, equipmentSchema } from "@/validations/equipment.schema";
import { createAuditLog } from "@/services/audit.service";

import type { EquipmentDetail, EquipmentItem } from "@/types/master-data.types";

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

export async function getEquipmentList(): Promise<EquipmentItem[]> {
  await requirePermission(Permission.PROCUREMENT_VIEW);

  return prisma.equipment.findMany({
    select: equipmentSelect,
    orderBy: [{ isActive: "desc" }, { code: "asc" }],
  });
}

export async function getEquipmentDetail(equipmentId: string): Promise<EquipmentDetail | null> {
  await requirePermission(Permission.PROCUREMENT_VIEW);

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
        },
        orderBy: { createdAt: "desc" },
      },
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
    })),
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

      return { code: equipment.code, name: equipment.name };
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

      const status = equipmentStatusFor(false, 0);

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

      return { code: equipment.code, name: equipment.name, status };
    },
    { isolationLevel: "Serializable" }
  );
}
