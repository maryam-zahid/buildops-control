import "server-only";

import { Prisma } from "@/generated/prisma/client";

import { Permission } from "@/constants/permissions";
import { DomainError } from "@/lib/action-errors";
import { requirePermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/purchasing";
import { idSchema } from "@/validations/common.schema";
import { supplierSchema, type SupplierInput } from "@/validations/supplier.schema";
import { createAuditLog } from "@/services/audit.service";

import type { MaterialOption, SupplierItem } from "@/types/master-data.types";

/* ========================================
   SUPPLIER REGISTER (LIVE)
   One list for the whole company. Each supplier lists the catalogue
   materials it supplies. Suppliers are never deleted: an inactive
   supplier cannot receive new orders but keeps its history.
======================================== */

const supplierSelect = {
  id: true,
  code: true,
  name: true,
  category: true,
  city: true,
  contactName: true,
  phone: true,
  isActive: true,
  materials: {
    select: { material: { select: { id: true, code: true, name: true, unit: true } } },
    orderBy: { material: { name: "asc" } },
  },
} satisfies Prisma.SupplierSelect;

type SupplierRow = Prisma.SupplierGetPayload<{ select: typeof supplierSelect }>;

function toItem(row: SupplierRow): SupplierItem {
  return { ...row, materials: row.materials.map((link) => link.material) };
}

function duplicateError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    throw new DomainError("A supplier with this name already exists.", "name");
  }

  throw error;
}

async function checkMaterials(tx: Prisma.TransactionClient, data: SupplierInput, keepIds: string[] = []) {
  const found = await tx.material.findMany({
    where: { id: { in: data.materialIds } },
    select: { id: true, name: true, isActive: true },
  });

  if (found.length !== data.materialIds.length) {
    throw new DomainError("One of the chosen materials no longer exists.", "materialIds");
  }

  // An inactive material may stay on a supplier that already had it, but cannot be added.
  const inactive = found.find((material) => !material.isActive && !keepIds.includes(material.id));

  if (inactive) {
    throw new DomainError(`${inactive.name} is inactive and cannot be added.`, "materialIds");
  }
}

export async function getSuppliers(): Promise<SupplierItem[]> {
  await requirePermission(Permission.PROCUREMENT_VIEW);

  const rows = await prisma.supplier.findMany({
    select: supplierSelect,
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });

  return rows.map(toItem);
}

export async function getSupplier(supplierId: string): Promise<SupplierItem | null> {
  await requirePermission(Permission.PROCUREMENT_VIEW);

  const row = await prisma.supplier.findUnique({ where: { id: idSchema.parse(supplierId) }, select: supplierSelect });

  return row ? toItem(row) : null;
}

export async function getActiveMaterialOptions(): Promise<MaterialOption[]> {
  await requirePermission(Permission.PROCUREMENT_VIEW);

  return prisma.material.findMany({
    where: { isActive: true },
    select: { id: true, code: true, name: true, unit: true },
    orderBy: { name: "asc" },
  });
}

function fieldsOf(data: SupplierInput) {
  return { name: data.name, category: data.category, city: data.city, contactName: data.contactName, phone: data.phone };
}

export async function createSupplier(input: unknown) {
  const user = await requirePermission(Permission.SUPPLIER_MANAGE);
  const data = supplierSchema.parse(input);

  try {
    return await prisma.$transaction(
      async (tx) => {
        await checkMaterials(tx, data);

        const codes = await tx.supplier.findMany({ select: { code: true } });
        const supplier = await tx.supplier.create({
          data: {
            ...fieldsOf(data),
            code: nextCode("SUP", codes.map((row) => row.code)),
            createdById: user.id,
            materials: { create: data.materialIds.map((materialId) => ({ materialId })) },
          },
          select: supplierSelect,
        });

        await createAuditLog(
          {
            actorId: user.id,
            action: "SUPPLIER_CREATED",
            entityType: "Supplier",
            entityId: supplier.id,
            description: `Added supplier ${supplier.code} ${supplier.name} (${supplier.city}).`,
            metadata: { materialIds: data.materialIds },
          },
          tx
        );

        return toItem(supplier);
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    duplicateError(error);
  }
}

export async function updateSupplier(supplierId: string, input: unknown) {
  const user = await requirePermission(Permission.SUPPLIER_MANAGE);
  const id = idSchema.parse(supplierId);
  const data = supplierSchema.parse(input);

  try {
    return await prisma.$transaction(async (tx) => {
      const before = await tx.supplier.findUnique({ where: { id }, select: supplierSelect });

      if (!before) {
        throw new DomainError("This supplier no longer exists.");
      }

      await checkMaterials(tx, data, before.materials.map((link) => link.material.id));

      const supplier = await tx.supplier.update({
        where: { id },
        data: {
          ...fieldsOf(data),
          materials: { deleteMany: {}, create: data.materialIds.map((materialId) => ({ materialId })) },
        },
        select: supplierSelect,
      });

      await createAuditLog(
        {
          actorId: user.id,
          action: "SUPPLIER_UPDATED",
          entityType: "Supplier",
          entityId: id,
          description: `Updated supplier ${supplier.code} ${supplier.name}.`,
          metadata: {
            before: {
              name: before.name,
              category: before.category,
              city: before.city,
              contactName: before.contactName,
              phone: before.phone,
              materialIds: before.materials.map((link) => link.material.id),
            },
            after: data,
          },
        },
        tx
      );

      return toItem(supplier);
    });
  } catch (error) {
    duplicateError(error);
  }
}

export async function setSupplierActive(supplierId: string, isActive: boolean) {
  const user = await requirePermission(Permission.SUPPLIER_MANAGE);
  const id = idSchema.parse(supplierId);

  return prisma.$transaction(async (tx) => {
    const before = await tx.supplier.findUnique({ where: { id }, select: { name: true, isActive: true } });

    if (!before) {
      throw new DomainError("This supplier no longer exists.");
    }

    if (before.isActive === isActive) {
      throw new DomainError(`${before.name} is already ${isActive ? "active" : "inactive"}.`);
    }

    const supplier = await tx.supplier.update({ where: { id }, data: { isActive }, select: supplierSelect });

    await createAuditLog(
      {
        actorId: user.id,
        action: isActive ? "SUPPLIER_ACTIVATED" : "SUPPLIER_DEACTIVATED",
        entityType: "Supplier",
        entityId: id,
        description: `${isActive ? "Activated" : "Deactivated"} supplier ${supplier.code} ${supplier.name}.`,
      },
      tx
    );

    return toItem(supplier);
  });
}
