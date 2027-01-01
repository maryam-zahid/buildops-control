import "server-only";

import { Permission } from "@/constants/permissions";
import { DomainError } from "@/lib/action-errors";
import { toDateInput } from "@/lib/dates";
import { requirePermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { isLargeRateChange, RATE_ALERT_PERCENT } from "@/lib/purchasing";
import { materialRateSchema } from "@/validations/rate.schema";
import { createAuditLog } from "@/services/audit.service";

import type { MaterialLatestRate, MaterialRateEntry } from "@/types/master-data.types";

/* ========================================
   RATE LOG (LIVE)
   The Procurement Officer records material rates by date. The latest
   rate is suggested in BOQ rate analysis. A locked BOQ keeps its own
   rates: a new rate never changes an approved budget.
======================================== */

const personName = (user: { firstName: string; lastName: string }) => `${user.firstName} ${user.lastName}`;

export async function getRateLog(): Promise<{ materials: MaterialLatestRate[]; entries: MaterialRateEntry[] }> {
  await requirePermission(Permission.PROCUREMENT_VIEW);

  const [materials, rows] = await Promise.all([
    prisma.material.findMany({ select: { id: true, code: true, name: true, unit: true, isActive: true }, orderBy: { name: "asc" } }),
    prisma.materialRate.findMany({
      select: {
        id: true,
        materialId: true,
        rate: true,
        effectiveDate: true,
        note: true,
        supplier: { select: { name: true } },
        recordedBy: { select: { firstName: true, lastName: true } },
      },
      orderBy: [{ effectiveDate: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  const previous = new Map<string, number>();
  const entries: MaterialRateEntry[] = rows.map((row) => {
    const before = previous.get(row.materialId);
    previous.set(row.materialId, row.rate);

    return {
      id: row.id,
      materialId: row.materialId,
      rate: row.rate,
      effectiveDate: toDateInput(row.effectiveDate),
      supplierName: row.supplier?.name ?? null,
      note: row.note,
      recordedBy: personName(row.recordedBy),
      changePercent: before ? Math.round(((row.rate - before) / before) * 1000) / 10 : null,
    };
  });

  const latest = new Map<string, MaterialRateEntry>();
  for (const entry of entries) latest.set(entry.materialId, entry);

  return {
    materials: materials
      .filter((material) => material.isActive || latest.has(material.id))
      .map((material) => ({
        id: material.id,
        code: material.code,
        name: material.name,
        unit: material.unit,
        latestRate: latest.get(material.id)?.rate ?? null,
        rateDate: latest.get(material.id)?.effectiveDate ?? null,
      })),
    entries: entries.reverse(),
  };
}

/* Latest rate per active material, for BOQ rate analysis. */
export async function getLatestMaterialRates(): Promise<MaterialLatestRate[]> {
  const materials = await prisma.material.findMany({
    where: { isActive: true },
    select: {
      id: true,
      code: true,
      name: true,
      unit: true,
      rates: { select: { rate: true, effectiveDate: true }, orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }], take: 1 },
    },
    orderBy: { name: "asc" },
  });

  return materials.map((material) => ({
    id: material.id,
    code: material.code,
    name: material.name,
    unit: material.unit,
    latestRate: material.rates[0]?.rate ?? null,
    rateDate: material.rates[0] ? toDateInput(material.rates[0].effectiveDate) : null,
  }));
}

export async function recordMaterialRate(input: unknown) {
  const user = await requirePermission(Permission.RATE_MANAGE);
  const data = materialRateSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const material = await tx.material.findUnique({ where: { id: data.materialId }, select: { id: true, name: true, unit: true, isActive: true } });

    if (!material || !material.isActive) {
      throw new DomainError("Choose an active material.", "materialId");
    }

    if (data.supplierId) {
      const supplier = await tx.supplier.findUnique({ where: { id: data.supplierId }, select: { isActive: true } });

      if (!supplier?.isActive) {
        throw new DomainError("Choose an active supplier or leave it empty.", "supplierId");
      }
    }

    const last = await tx.materialRate.findFirst({
      where: { materialId: material.id },
      select: { rate: true },
      orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }],
    });

    if (last && isLargeRateChange(last.rate, data.rate) && !data.note) {
      throw new DomainError(`The rate changed by more than ${RATE_ALERT_PERCENT}% from ${last.rate}. Add a note saying why.`, "note");
    }

    const entry = await tx.materialRate.create({
      data: {
        materialId: material.id,
        rate: data.rate,
        effectiveDate: new Date(`${data.effectiveDate}T00:00:00.000Z`),
        supplierId: data.supplierId,
        note: data.note,
        recordedById: user.id,
      },
      select: { id: true },
    });

    await createAuditLog(
      {
        actorId: user.id,
        action: "MATERIAL_RATE_RECORDED",
        entityType: "MaterialRate",
        entityId: entry.id,
        description: `Recorded rate PKR ${data.rate} per ${material.unit} for ${material.name} on ${data.effectiveDate}.`,
        metadata: { materialId: material.id, previousRate: last?.rate ?? null, note: data.note },
      },
      tx
    );

    return { name: material.name, unit: material.unit, rate: data.rate };
  });
}
