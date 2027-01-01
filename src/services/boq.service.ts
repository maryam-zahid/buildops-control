import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { Role } from "@/generated/prisma/enums";

import { Permission } from "@/constants/permissions";
import { DomainError } from "@/lib/action-errors";
import { calculateItemCost, calculateLineCost, isMissingRate, sumCosts } from "@/lib/boq";
import { activationMissing, boqEditError, boqSubmitProblems, clientDecisionError } from "@/lib/boq-workflow";
import { AuthorizationError } from "@/lib/permissions";
import { getEffectivePermissions } from "@/lib/permission-resolver";
import { prisma } from "@/lib/prisma";
import { requireProjectAccess } from "@/lib/project-access";
import { idSchema } from "@/validations/common.schema";
import { boqDecisionSchema, boqItemSchema } from "@/validations/boq.schema";
import { createAuditLog } from "@/services/audit.service";

import type { BoqVersionSummary, LiveBoqItem, ProjectBoq } from "@/types/boq-live.types";

/* ========================================
   BOQ (LIVE)
   Project Manager prepares the draft with rate analysis; the Client
   approves and locks it. Costs are always calculated from the items
   with lib/boq.ts, the same formula as the rest of CostTrace.
======================================== */

type Tx = Prisma.TransactionClient;

export const boqItemSelect = {
  id: true,
  code: true,
  phase: true,
  description: true,
  unit: true,
  quantity: true,
  isLumpSum: true,
  labourRate: true,
  otherRate: true,
  lumpSumMaterial: true,
  lumpSumLabour: true,
  lumpSumOther: true,
  adjustment: true,
  taskId: true,
  sortOrder: true,
  task: { select: { name: true } },
  rateLines: {
    select: {
      id: true,
      materialId: true,
      consumptionPerUnit: true,
      wastagePercent: true,
      rate: true,
      material: { select: { name: true, unit: true } },
    },
    orderBy: { id: "asc" },
  },
} satisfies Prisma.BoqItemSelect;

export type BoqItemRow = Prisma.BoqItemGetPayload<{ select: typeof boqItemSelect }>;

const versionSelect = {
  id: true,
  versionNumber: true,
  status: true,
  total: true,
  createdAt: true,
  submittedAt: true,
  decidedAt: true,
  decisionNote: true,
  submittedBy: { select: { firstName: true, lastName: true } },
  decidedBy: { select: { firstName: true, lastName: true } },
} satisfies Prisma.BoqVersionSelect;

type VersionRow = Prisma.BoqVersionGetPayload<{ select: typeof versionSelect }>;

const personName = (user: { firstName: string; lastName: string } | null) => (user ? `${user.firstName} ${user.lastName}` : null);

export function itemCost(row: Pick<BoqItemRow, "quantity" | "isLumpSum" | "labourRate" | "otherRate" | "lumpSumMaterial" | "lumpSumLabour" | "lumpSumOther" | "adjustment" | "rateLines">) {
  return calculateItemCost({
    quantity: row.quantity,
    isLumpSum: row.isLumpSum,
    rateLines: row.rateLines,
    labourRate: row.labourRate,
    otherRate: row.otherRate,
    lumpSumMaterial: row.lumpSumMaterial,
    lumpSumLabour: row.lumpSumLabour,
    lumpSumOther: row.lumpSumOther,
    budgetAdjustment: row.adjustment,
  });
}

export function toLiveItem(row: BoqItemRow): LiveBoqItem {
  const cost = itemCost(row);

  return {
    id: row.id,
    code: row.code,
    phase: row.phase,
    description: row.description,
    unit: row.unit,
    quantity: row.quantity,
    isLumpSum: row.isLumpSum,
    labourRate: row.labourRate,
    otherRate: row.otherRate,
    lumpSumMaterial: row.lumpSumMaterial,
    lumpSumLabour: row.lumpSumLabour,
    lumpSumOther: row.lumpSumOther,
    adjustment: row.adjustment,
    taskId: row.taskId,
    taskName: row.task?.name ?? null,
    rateLines: row.rateLines.map((line) => ({
      id: line.id,
      materialId: line.materialId,
      materialName: line.material.name,
      materialUnit: line.material.unit,
      consumptionPerUnit: line.consumptionPerUnit,
      wastagePercent: line.wastagePercent,
      rate: line.rate,
      lineCost: calculateLineCost(line),
    })),
    missingRate: isMissingRate(row),
    materialPerUnit: cost.materialPerUnit,
    materialCost: cost.materialCost,
    labourCost: cost.labourCost,
    otherCost: cost.otherCost,
    total: cost.total,
  };
}

export function versionTotal(items: readonly BoqItemRow[]) {
  return sumCosts(items.map(itemCost)).total;
}

function toSummary(row: VersionRow, changeCode: string | null = null): BoqVersionSummary {
  return {
    id: row.id,
    versionNumber: row.versionNumber,
    status: row.status,
    total: row.total,
    createdAt: row.createdAt.toISOString(),
    submittedAt: row.submittedAt?.toISOString() ?? null,
    submittedBy: personName(row.submittedBy),
    decidedAt: row.decidedAt?.toISOString() ?? null,
    decidedBy: personName(row.decidedBy),
    decisionNote: row.decisionNote,
    changeCode,
  };
}

/* View access: project member with COST_VIEW (PM, supervisor, procurement)
   or BOQ_APPROVE (client). */
export async function requireBoqAccess(projectId: string) {
  const user = await requireProjectAccess(projectId, Permission.PROJECT_VIEW);
  const permissions = await getEffectivePermissions(user.role);

  if (!permissions.includes(Permission.COST_VIEW) && !permissions.includes(Permission.BOQ_APPROVE)) {
    throw new AuthorizationError();
  }

  return { user, permissions };
}

/* The first locked version is the client-approved cost baseline. */
export async function findCostBaseline(db: Tx | typeof prisma, projectId: string) {
  return db.boqVersion.findFirst({
    where: { projectId, status: { in: ["LOCKED", "ARCHIVED"] } },
    select: { id: true, versionNumber: true, total: true },
    orderBy: { versionNumber: "asc" },
  });
}

export async function getProjectBoq(projectId: string, versionNumber?: number): Promise<ProjectBoq | null> {
  const { user, permissions } = await requireBoqAccess(projectId);

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      name: true,
      status: true,
      coveredArea: true,
      clientId: true,
      baselineVersion: true,
      client: { select: { firstName: true, lastName: true } },
      boqVersions: { select: versionSelect, orderBy: { versionNumber: "desc" } },
    },
  });

  if (!project) {
    return null;
  }

  const isClient = user.role === Role.CLIENT;
  // Clients see the BOQ once it is submitted, not while it is being prepared.
  const visible = project.boqVersions.filter((version) => !(isClient && version.status === "DRAFT"));
  const open = visible.find((version) => version.status === "DRAFT" || version.status === "SUBMITTED");
  const locked = visible.find((version) => version.status === "LOCKED");
  const chosen =
    versionNumber !== undefined ? visible.find((version) => version.versionNumber === versionNumber) : (open ?? locked ?? null);

  const items = chosen
    ? await prisma.boqItem.findMany({ where: { versionId: chosen.id }, select: boqItemSelect, orderBy: [{ sortOrder: "asc" }, { code: "asc" }] })
    : [];
  const liveItems = items.map(toLiveItem);
  const baseline = await findCostBaseline(prisma, projectId);
  const changeCodes = await changeCodesByVersion(projectId);

  return {
    project: {
      id: project.id,
      name: project.name,
      status: project.status,
      coveredArea: project.coveredArea,
      clientName: personName(project.client),
      scheduleApproved: project.baselineVersion > 0,
    },
    versions: visible.map((version) => toSummary(version, changeCodes.get(version.id) ?? null)),
    current: chosen
      ? {
          ...toSummary(chosen, changeCodes.get(chosen.id) ?? null),
          // Drafts show the live total; submitted and locked versions show the saved one (same value).
          total: chosen.status === "DRAFT" ? sumCosts(items.map(itemCost)).total : chosen.total,
          items: liveItems,
          totals: sumCosts(items.map(itemCost)),
        }
      : null,
    baselineTotal: baseline?.total ?? null,
    costLocked: Boolean(baseline),
    canEdit:
      permissions.includes(Permission.BOQ_MANAGE) &&
      !boqEditError(open?.status ?? (locked ? "LOCKED" : null), project.status) &&
      (!chosen || chosen.status === "DRAFT"),
    canDecide: permissions.includes(Permission.BOQ_APPROVE) && project.clientId === user.id && chosen?.status === "SUBMITTED",
    isClient,
  };
}

/* Versions created by approved budget change requests. */
async function changeCodesByVersion(projectId: string): Promise<Map<string, string>> {
  const rows = await prisma.budgetChangeRequest.findMany({
    where: { projectId, resultVersionId: { not: null } },
    select: { code: true, resultVersionId: true },
  });

  return new Map(rows.map((row) => [row.resultVersionId as string, row.code]));
}

export async function getBoqFormOptions(projectId: string) {
  await requireProjectAccess(projectId, Permission.BOQ_MANAGE);

  return prisma.task.findMany({ where: { projectId }, select: { id: true, name: true }, orderBy: { name: "asc" } });
}

/* ---------- Draft editing (Project Manager) ---------- */

async function openDraft(tx: Tx, projectId: string, userId: string) {
  const project = await tx.project.findUnique({ where: { id: projectId }, select: { status: true } });

  if (!project) {
    throw new DomainError("Project not found.");
  }

  const latest = await tx.boqVersion.findFirst({
    where: { projectId },
    select: { id: true, status: true, versionNumber: true },
    orderBy: { versionNumber: "desc" },
  });

  const error = boqEditError(latest?.status ?? null, project.status);

  if (error) {
    throw new DomainError(error);
  }

  if (latest) {
    return latest;
  }

  return tx.boqVersion.create({
    data: { projectId, versionNumber: 1, createdById: userId },
    select: { id: true, status: true, versionNumber: true },
  });
}

function duplicateCode(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    throw new DomainError("This item code is already used in the BOQ.", "code");
  }

  throw error;
}

export async function saveBoqItem(projectId: string, itemId: string | null, input: unknown) {
  const user = await requireProjectAccess(projectId, Permission.BOQ_MANAGE);
  const data = boqItemSchema.parse(input);

  try {
    return await prisma.$transaction(
      async (tx) => {
        const version = await openDraft(tx, projectId, user.id);

        if (data.taskId) {
          const task = await tx.task.findFirst({ where: { id: data.taskId, projectId }, select: { id: true } });

          if (!task) {
            throw new DomainError("Choose a task of this project.", "taskId");
          }
        }

        const materialIds = [...new Set(data.rateLines.map((line) => line.materialId))];
        const materials = await tx.material.findMany({ where: { id: { in: materialIds } }, select: { id: true, isActive: true, name: true } });

        if (materials.length !== materialIds.length) {
          throw new DomainError("A material on the rate lines no longer exists.", "rateLines");
        }

        const fields = {
          code: data.code,
          phase: data.phase,
          description: data.description,
          unit: data.unit,
          quantity: data.quantity,
          isLumpSum: data.isLumpSum,
          labourRate: data.labourRate,
          otherRate: data.otherRate,
          lumpSumMaterial: data.lumpSumMaterial,
          lumpSumLabour: data.lumpSumLabour,
          lumpSumOther: data.lumpSumOther,
          taskId: data.taskId,
        };
        const lines = data.rateLines.map((line) => ({
          materialId: line.materialId,
          consumptionPerUnit: line.consumptionPerUnit,
          wastagePercent: line.wastagePercent,
          rate: line.rate,
        }));

        let saved: { id: string; code: string };

        if (itemId) {
          const existing = await tx.boqItem.findFirst({
            where: { id: itemId, versionId: version.id },
            select: { id: true, rateLines: { select: { materialId: true } } },
          });

          if (!existing) {
            throw new DomainError("This BOQ item no longer exists.");
          }

          const kept = new Set(existing.rateLines.map((line) => line.materialId));
          const inactive = materials.find((material) => !material.isActive && !kept.has(material.id));

          if (inactive) {
            throw new DomainError(`${inactive.name} is inactive and cannot be added.`, "rateLines");
          }

          saved = await tx.boqItem.update({
            where: { id: itemId },
            data: { ...fields, rateLines: { deleteMany: {}, create: lines } },
            select: { id: true, code: true },
          });
        } else {
          const inactive = materials.find((material) => !material.isActive);

          if (inactive) {
            throw new DomainError(`${inactive.name} is inactive and cannot be added.`, "rateLines");
          }

          const count = await tx.boqItem.count({ where: { versionId: version.id } });

          saved = await tx.boqItem.create({
            data: { ...fields, versionId: version.id, sortOrder: count + 1, rateLines: { create: lines } },
            select: { id: true, code: true },
          });
        }

        await createAuditLog(
          {
            actorId: user.id,
            action: itemId ? "BOQ_ITEM_UPDATED" : "BOQ_ITEM_ADDED",
            entityType: "BoqItem",
            entityId: saved.id,
            description: `${itemId ? "Updated" : "Added"} BOQ item ${saved.code} in draft v${version.versionNumber}.`,
            metadata: { projectId, versionId: version.id },
          },
          tx
        );

        return saved;
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    duplicateCode(error);
  }
}

export async function deleteBoqItem(projectId: string, itemId: string) {
  const user = await requireProjectAccess(projectId, Permission.BOQ_MANAGE);
  const id = idSchema.parse(itemId);

  return prisma.$transaction(async (tx) => {
    const version = await openDraft(tx, projectId, user.id);
    const item = await tx.boqItem.findFirst({ where: { id, versionId: version.id }, select: { id: true, code: true } });

    if (!item) {
      throw new DomainError("This BOQ item no longer exists.");
    }

    await tx.boqItem.delete({ where: { id } });

    await createAuditLog(
      {
        actorId: user.id,
        action: "BOQ_ITEM_DELETED",
        entityType: "BoqItem",
        entityId: id,
        description: `Removed BOQ item ${item.code} from draft v${version.versionNumber}.`,
        metadata: { projectId, versionId: version.id },
      },
      tx
    );

    return item;
  });
}

/* ---------- Submit (PM) and Approve & Lock (Client) ---------- */

export async function submitBoq(projectId: string) {
  const user = await requireProjectAccess(projectId, Permission.BOQ_MANAGE);

  return prisma.$transaction(
    async (tx) => {
      const project = await tx.project.findUniqueOrThrow({ where: { id: projectId }, select: { name: true, status: true, clientId: true } });
      const version = await tx.boqVersion.findFirst({
        where: { projectId },
        select: { id: true, status: true, versionNumber: true },
        orderBy: { versionNumber: "desc" },
      });

      if (!version || version.status !== "DRAFT") {
        throw new DomainError(boqEditError(version?.status ?? null, project.status) ?? "Add BOQ items before submitting.");
      }

      const editError = boqEditError("DRAFT", project.status);

      if (editError) {
        throw new DomainError(editError);
      }

      if (!project.clientId) {
        throw new DomainError("This project has no client yet. Ask the Administrator to link the client before submitting the BOQ.");
      }

      const items = await tx.boqItem.findMany({ where: { versionId: version.id }, select: boqItemSelect });
      const problems = boqSubmitProblems(items.map((item) => ({ ...item, total: itemCost(item).total })));

      if (problems.length > 0) {
        throw new DomainError(problems.join(" "));
      }

      const total = versionTotal(items);

      await tx.boqVersion.update({
        where: { id: version.id },
        data: { status: "SUBMITTED", total, submittedAt: new Date(), submittedById: user.id },
      });

      await createAuditLog(
        {
          actorId: user.id,
          action: "BOQ_SUBMITTED",
          entityType: "BoqVersion",
          entityId: version.id,
          description: `Submitted BOQ v${version.versionNumber} of ${project.name} (PKR ${total}) for Client approval.`,
          metadata: { projectId, total, itemCount: items.length },
        },
        tx
      );

      return { versionNumber: version.versionNumber, total };
    },
    { isolationLevel: "Serializable" }
  );
}

export async function decideBoq(projectId: string, input: unknown) {
  const user = await requireProjectAccess(projectId, Permission.BOQ_APPROVE);
  const data = boqDecisionSchema.parse(input);

  if (data.decision === "REQUEST_CHANGES" && (!data.note || data.note.length < 5)) {
    throw new DomainError("Say what should change (at least 5 characters).", "note");
  }

  return prisma.$transaction(
    async (tx) => {
      const project = await tx.project.findUniqueOrThrow({
        where: { id: projectId },
        select: { name: true, status: true, clientId: true, baselineVersion: true },
      });

      if (project.clientId !== user.id) {
        throw new DomainError("Only this project's client can approve its BOQ.");
      }

      const version = await tx.boqVersion.findFirst({
        where: { projectId },
        select: { id: true, status: true, versionNumber: true },
        orderBy: { versionNumber: "desc" },
      });
      const error = clientDecisionError(version?.status ?? null);

      if (error || !version) {
        throw new DomainError(error ?? "There is no BOQ waiting for approval.");
      }

      if (data.decision === "REQUEST_CHANGES") {
        await tx.boqVersion.update({
          where: { id: version.id },
          data: { status: "DRAFT", decidedAt: new Date(), decidedById: user.id, decisionNote: data.note },
        });

        await createAuditLog(
          {
            actorId: user.id,
            action: "BOQ_CHANGES_REQUESTED",
            entityType: "BoqVersion",
            entityId: version.id,
            description: `Client asked for changes to BOQ v${version.versionNumber} of ${project.name}.`,
            metadata: { projectId, note: data.note },
          },
          tx
        );

        return { locked: false, activated: false, versionNumber: version.versionNumber, missing: [] as string[] };
      }

      const items = await tx.boqItem.findMany({ where: { versionId: version.id }, select: boqItemSelect });
      const total = versionTotal(items);

      await tx.boqVersion.update({
        where: { id: version.id },
        data: { status: "LOCKED", total, decidedAt: new Date(), decidedById: user.id, decisionNote: data.note },
      });

      await createAuditLog(
        {
          actorId: user.id,
          action: "BOQ_APPROVED_LOCKED",
          entityType: "BoqVersion",
          entityId: version.id,
          description: `Client approved and locked BOQ v${version.versionNumber} of ${project.name} (PKR ${total}); cost baseline set.`,
          metadata: { projectId, total },
        },
        tx
      );

      const missing = activationMissing({ scheduleApproved: project.baselineVersion > 0, costLocked: true });
      const activated = project.status === "PLANNING" && missing.length === 0;

      if (activated) {
        await tx.project.update({ where: { id: projectId }, data: { status: "ACTIVE" } });

        await createAuditLog(
          {
            actorId: user.id,
            action: "PROJECT_ACTIVATED",
            entityType: "Project",
            entityId: projectId,
            description: `${project.name} is now active: schedule baseline and cost baseline are both approved.`,
            metadata: { previousStatus: project.status, newStatus: "ACTIVE" },
          },
          tx
        );
      }

      return { locked: true, activated, versionNumber: version.versionNumber, missing };
    },
    { isolationLevel: "Serializable" }
  );
}

/* Project overview: banner for active projects that started before the
   cost baseline rule, and what is still needed to activate a project. */
export async function getBaselineStatus(projectId: string) {
  await requireProjectAccess(projectId, Permission.PROJECT_VIEW);

  const [project, baseline, open] = await Promise.all([
    prisma.project.findUnique({ where: { id: projectId }, select: { status: true, baselineVersion: true } }),
    findCostBaseline(prisma, projectId),
    prisma.boqVersion.findFirst({ where: { projectId, status: { in: ["DRAFT", "SUBMITTED"] } }, select: { status: true } }),
  ]);

  return {
    costLocked: Boolean(baseline),
    scheduleApproved: (project?.baselineVersion ?? 0) > 0,
    boqStatus: open?.status ?? (baseline ? "LOCKED" : null),
    legacyWithoutCostBaseline: Boolean(project && project.status !== "PLANNING" && !baseline),
  };
}
