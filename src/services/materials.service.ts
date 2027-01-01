import "server-only";

import { Prisma } from "@/generated/prisma/client";

import { Permission } from "@/constants/permissions";
import { DomainError } from "@/lib/action-errors";
import { requirePermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/purchasing";
import { materialSchema } from "@/validations/material.schema";
import { idSchema } from "@/validations/common.schema";
import { createAuditLog } from "@/services/audit.service";

import type { MaterialItem } from "@/types/master-data.types";

/* ========================================
   MATERIAL CATALOGUE (LIVE)
   One list for the whole company. Projects pick from it in their BOQ,
   material requests and orders. Materials are never deleted: they are
   marked inactive so old records keep their names.
======================================== */

const materialSelect = {
  id: true,
  code: true,
  name: true,
  unit: true,
  category: true,
  isActive: true,
  createdAt: true,
} satisfies Prisma.MaterialSelect;

type MaterialRow = Prisma.MaterialGetPayload<{ select: typeof materialSelect }>;

function toItem(row: MaterialRow): MaterialItem {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

function duplicateError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    throw new DomainError("A material with this name and unit already exists.", "name");
  }

  throw error;
}

export async function getMaterials(): Promise<MaterialItem[]> {
  await requirePermission(Permission.PROCUREMENT_VIEW);

  const rows = await prisma.material.findMany({
    select: materialSelect,
    orderBy: [{ isActive: "desc" }, { category: "asc" }, { name: "asc" }],
  });

  return rows.map(toItem);
}

export async function createMaterial(input: unknown) {
  const user = await requirePermission(Permission.MATERIAL_MANAGE);
  const data = materialSchema.parse(input);

  try {
    return await prisma.$transaction(
      async (tx) => {
        const codes = await tx.material.findMany({ select: { code: true } });
        const material = await tx.material.create({
          data: { ...data, code: nextCode("MAT", codes.map((row) => row.code)), createdById: user.id },
          select: materialSelect,
        });

        await createAuditLog(
          {
            actorId: user.id,
            action: "MATERIAL_CREATED",
            entityType: "Material",
            entityId: material.id,
            description: `Added material ${material.code} ${material.name} (${material.unit}).`,
            metadata: { category: material.category },
          },
          tx
        );

        return toItem(material);
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    duplicateError(error);
  }
}

export async function updateMaterial(materialId: string, input: unknown) {
  const user = await requirePermission(Permission.MATERIAL_MANAGE);
  const id = idSchema.parse(materialId);
  const data = materialSchema.parse(input);

  try {
    return await prisma.$transaction(async (tx) => {
      const before = await tx.material.findUnique({ where: { id }, select: materialSelect });

      if (!before) {
        throw new DomainError("This material no longer exists.");
      }

      const material = await tx.material.update({ where: { id }, data, select: materialSelect });

      await createAuditLog(
        {
          actorId: user.id,
          action: "MATERIAL_UPDATED",
          entityType: "Material",
          entityId: id,
          description: `Updated material ${material.code} ${material.name}.`,
          metadata: {
            before: { name: before.name, unit: before.unit, category: before.category },
            after: data,
          },
        },
        tx
      );

      return toItem(material);
    });
  } catch (error) {
    duplicateError(error);
  }
}

export async function setMaterialActive(materialId: string, isActive: boolean) {
  const user = await requirePermission(Permission.MATERIAL_MANAGE);
  const id = idSchema.parse(materialId);

  return prisma.$transaction(async (tx) => {
    const before = await tx.material.findUnique({ where: { id }, select: materialSelect });

    if (!before) {
      throw new DomainError("This material no longer exists.");
    }

    if (before.isActive === isActive) {
      throw new DomainError(`${before.name} is already ${isActive ? "active" : "inactive"}.`);
    }

    const material = await tx.material.update({ where: { id }, data: { isActive }, select: materialSelect });

    await createAuditLog(
      {
        actorId: user.id,
        action: isActive ? "MATERIAL_ACTIVATED" : "MATERIAL_DEACTIVATED",
        entityType: "Material",
        entityId: id,
        description: `${isActive ? "Activated" : "Deactivated"} material ${material.code} ${material.name}.`,
      },
      tx
    );

    return toItem(material);
  });
}
