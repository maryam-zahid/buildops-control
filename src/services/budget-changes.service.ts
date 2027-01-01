import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { Role } from "@/generated/prisma/enums";

import { Permission } from "@/constants/permissions";
import { DomainError } from "@/lib/action-errors";
import { sumCosts } from "@/lib/boq";
import {
  budgetAmountError,
  budgetLimitAmount,
  decisionStageError,
  exceedsBudgetLimit,
  percentOver,
} from "@/lib/budget-change";
import { prisma } from "@/lib/prisma";
import { requireProjectAccess } from "@/lib/project-access";
import { idSchema } from "@/validations/common.schema";
import { budgetChangeDecisionSchema, budgetChangeRequestSchema } from "@/validations/budget-change.schema";
import { createAuditLog } from "@/services/audit.service";
import { boqItemSelect, findCostBaseline, itemCost, requireBoqAccess } from "@/services/boq.service";

import type { BudgetChangeItem, ProjectBudgetChanges } from "@/types/budget-change.types";

/* ========================================
   BUDGET CHANGE REQUESTS (LIVE)
   After the Client locks the BOQ: Site Supervisor or PM raises a change
   on a BOQ item -> PM approves or rejects. If the new total is more than
   the project's limit (default 10%) above the Client-approved v1, the
   request goes to the Client. Approval creates a new locked BOQ version
   and archives the old one. The Client sees approved changes in the
   Budget Change Summary; rejected requests are not shown to the Client.
======================================== */

type Tx = Prisma.TransactionClient;

const requestSelect = {
  id: true,
  code: true,
  itemCode: true,
  itemDescription: true,
  amount: true,
  reason: true,
  status: true,
  createdAt: true,
  pmDecidedAt: true,
  pmNote: true,
  clientDecidedAt: true,
  clientNote: true,
  totalBefore: true,
  totalAfter: true,
  requestedBy: { select: { firstName: true, lastName: true } },
  pmDecidedBy: { select: { firstName: true, lastName: true } },
  clientDecidedBy: { select: { firstName: true, lastName: true } },
  resultVersion: { select: { versionNumber: true } },
} satisfies Prisma.BudgetChangeRequestSelect;

type RequestRow = Prisma.BudgetChangeRequestGetPayload<{ select: typeof requestSelect }>;

const personName = (user: { firstName: string; lastName: string } | null) => (user ? `${user.firstName} ${user.lastName}` : null);

async function currentLocked(db: Tx | typeof prisma, projectId: string) {
  const version = await db.boqVersion.findFirst({
    where: { projectId, status: "LOCKED" },
    select: { id: true, versionNumber: true, total: true },
    orderBy: { versionNumber: "desc" },
  });

  if (!version) {
    return null;
  }

  const items = await db.boqItem.findMany({ where: { versionId: version.id }, select: boqItemSelect, orderBy: [{ sortOrder: "asc" }, { code: "asc" }] });

  return { ...version, items, total: sumCosts(items.map(itemCost)).total };
}

function toItem(row: RequestRow, projectedTotal: number, overLimit: boolean): BudgetChangeItem {
  return {
    id: row.id,
    code: row.code,
    itemCode: row.itemCode,
    itemDescription: row.itemDescription,
    amount: row.amount,
    reason: row.reason,
    status: row.status,
    requestedBy: personName(row.requestedBy) ?? "",
    requestedAt: row.createdAt.toISOString(),
    pmDecidedBy: personName(row.pmDecidedBy),
    pmDecidedAt: row.pmDecidedAt?.toISOString() ?? null,
    pmNote: row.pmNote,
    clientDecidedBy: personName(row.clientDecidedBy),
    clientDecidedAt: row.clientDecidedAt?.toISOString() ?? null,
    clientNote: row.clientNote,
    totalBefore: row.totalBefore,
    totalAfter: row.totalAfter,
    resultVersion: row.resultVersion?.versionNumber ?? null,
    projectedTotal,
    overLimit,
  };
}

export async function getProjectBudgetChanges(projectId: string): Promise<ProjectBudgetChanges | null> {
  const { user, permissions } = await requireBoqAccess(projectId);

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { name: true, status: true, clientId: true, budgetChangeLimitPercent: true },
  });

  if (!project) {
    return null;
  }

  const isClient = user.role === Role.CLIENT;
  const [baseline, locked, rows] = await Promise.all([
    findCostBaseline(prisma, projectId),
    currentLocked(prisma, projectId),
    prisma.budgetChangeRequest.findMany({
      // Rejected and PM-pending requests are internal: the Client sees only
      // what needs their decision and what was approved.
      where: { projectId, ...(isClient ? { status: { in: ["PENDING_CLIENT", "APPROVED"] } } : {}) },
      select: requestSelect,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const baselineTotal = baseline?.total ?? 0;
  const currentTotal = locked?.total ?? 0;
  const requests = rows.map((row) => {
    const projected = row.status === "APPROVED" ? (row.totalAfter ?? currentTotal) : currentTotal + row.amount;

    return toItem(row, projected, exceedsBudgetLimit(baselineTotal, projected, project.budgetChangeLimitPercent));
  });
  const approved = requests.filter((request) => request.status === "APPROVED").reverse();

  return {
    projectName: project.name,
    costLocked: Boolean(baseline),
    items: (locked?.items ?? []).map((item) => ({ code: item.code, description: item.description, total: itemCost(item).total })),
    requests,
    summary: baseline
      ? {
          baselineTotal,
          currentTotal,
          difference: currentTotal - baselineTotal,
          percentOver: percentOver(baselineTotal, currentTotal),
          limitPercent: project.budgetChangeLimitPercent,
          limitAmount: budgetLimitAmount(baselineTotal, project.budgetChangeLimitPercent),
          approved,
        }
      : null,
    canRequest: permissions.includes(Permission.BUDGET_CHANGE_REQUEST) && Boolean(baseline) && project.status !== "COMPLETED",
    canDecidePm: permissions.includes(Permission.BUDGET_CHANGE_DECIDE),
    canDecideClient: permissions.includes(Permission.BOQ_APPROVE) && project.clientId === user.id,
    isClient,
  };
}

export async function requestBudgetChange(projectId: string, input: unknown) {
  const user = await requireProjectAccess(projectId, Permission.BUDGET_CHANGE_REQUEST);
  const data = budgetChangeRequestSchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
      const project = await tx.project.findUniqueOrThrow({ where: { id: projectId }, select: { name: true, status: true } });

      if (project.status === "COMPLETED") {
        throw new DomainError("This project is completed, so its budget can no longer change.");
      }

      const locked = await currentLocked(tx, projectId);

      if (!locked) {
        throw new DomainError("Budget changes start after the Client approves and locks the BOQ.");
      }

      const item = locked.items.find((candidate) => candidate.code === data.itemCode);

      if (!item) {
        throw new DomainError("Choose an item of the locked BOQ.", "itemCode");
      }

      const amountError = budgetAmountError(itemCost(item).total, data.amount);

      if (amountError) {
        throw new DomainError(amountError, "amount");
      }

      const count = await tx.budgetChangeRequest.count({ where: { projectId } });
      const request = await tx.budgetChangeRequest.create({
        data: {
          projectId,
          code: `BCR-${String(count + 1).padStart(4, "0")}`,
          itemCode: item.code,
          itemDescription: item.description,
          amount: data.amount,
          reason: data.reason,
          requestedById: user.id,
        },
        select: { id: true, code: true },
      });

      await createAuditLog(
        {
          actorId: user.id,
          action: "BUDGET_CHANGE_REQUESTED",
          entityType: "BudgetChangeRequest",
          entityId: request.id,
          description: `Raised ${request.code}: ${data.amount > 0 ? "+" : ""}${data.amount} on ${item.code} (${project.name}).`,
          metadata: { projectId, itemCode: item.code, amount: data.amount, reason: data.reason },
        },
        tx
      );

      return request;
    },
    { isolationLevel: "Serializable" }
  );
}

/* Copy the current locked version into a new locked version with the
   change added to the item, and archive the old version. */
async function applyChange(tx: Tx, projectId: string, request: { id: string; code: string; itemCode: string; amount: number }, userId: string) {
  const locked = await currentLocked(tx, projectId);

  if (!locked) {
    throw new DomainError("The locked BOQ was not found.");
  }

  const item = locked.items.find((candidate) => candidate.code === request.itemCode);

  if (!item) {
    throw new DomainError(`Item ${request.itemCode} is no longer in the locked BOQ.`);
  }

  const amountError = budgetAmountError(itemCost(item).total, request.amount);

  if (amountError) {
    throw new DomainError(amountError);
  }

  const totalAfter = locked.total + request.amount;
  const latest = await tx.boqVersion.findFirstOrThrow({ where: { projectId }, select: { versionNumber: true }, orderBy: { versionNumber: "desc" } });

  await tx.boqVersion.update({ where: { id: locked.id }, data: { status: "ARCHIVED" } });

  const version = await tx.boqVersion.create({
    data: {
      projectId,
      versionNumber: latest.versionNumber + 1,
      status: "LOCKED",
      total: totalAfter,
      createdById: userId,
      decidedAt: new Date(),
      decidedById: userId,
      items: {
        create: locked.items.map((source) => ({
          code: source.code,
          phase: source.phase,
          description: source.description,
          unit: source.unit,
          quantity: source.quantity,
          isLumpSum: source.isLumpSum,
          labourRate: source.labourRate,
          otherRate: source.otherRate,
          lumpSumMaterial: source.lumpSumMaterial,
          lumpSumLabour: source.lumpSumLabour,
          lumpSumOther: source.lumpSumOther,
          adjustment: source.adjustment + (source.code === request.itemCode ? request.amount : 0),
          taskId: source.taskId,
          sortOrder: source.sortOrder,
          rateLines: {
            create: source.rateLines.map((line) => ({
              materialId: line.materialId,
              consumptionPerUnit: line.consumptionPerUnit,
              wastagePercent: line.wastagePercent,
              rate: line.rate,
            })),
          },
        })),
      },
    },
    select: { id: true, versionNumber: true },
  });

  await tx.budgetChangeRequest.update({
    where: { id: request.id },
    data: { status: "APPROVED", totalBefore: locked.total, totalAfter, resultVersionId: version.id },
  });

  await createAuditLog(
    {
      actorId: userId,
      action: "BOQ_VERSION_CREATED",
      entityType: "BoqVersion",
      entityId: version.id,
      description: `BOQ v${version.versionNumber} locked from ${request.code}; v${locked.versionNumber} archived (PKR ${locked.total} → ${totalAfter}).`,
      metadata: { projectId, requestId: request.id },
    },
    tx
  );

  return { versionNumber: version.versionNumber, totalAfter };
}

export async function decideBudgetChangeAsPm(projectId: string, requestId: string, input: unknown) {
  const user = await requireProjectAccess(projectId, Permission.BUDGET_CHANGE_DECIDE);
  const id = idSchema.parse(requestId);
  const data = budgetChangeDecisionSchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
      const request = await tx.budgetChangeRequest.findFirst({
        where: { id, projectId },
        select: { id: true, code: true, itemCode: true, amount: true, status: true, project: { select: { budgetChangeLimitPercent: true } } },
      });

      if (!request) {
        throw new DomainError("Budget change request not found.");
      }

      const stageError = decisionStageError(request.status, "PM");

      if (stageError) {
        throw new DomainError(stageError);
      }

      const decided = { pmDecidedById: user.id, pmDecidedAt: new Date(), pmNote: data.note };

      if (data.decision === "REJECT") {
        await tx.budgetChangeRequest.update({ where: { id }, data: { ...decided, status: "REJECTED" } });
        await createAuditLog(
          {
            actorId: user.id,
            action: "BUDGET_CHANGE_REJECTED",
            entityType: "BudgetChangeRequest",
            entityId: id,
            description: `Rejected ${request.code}.`,
            metadata: { projectId, note: data.note },
          },
          tx
        );

        return { outcome: "REJECTED" as const, code: request.code };
      }

      const [baseline, locked] = await Promise.all([findCostBaseline(tx, projectId), currentLocked(tx, projectId)]);
      const projected = (locked?.total ?? 0) + request.amount;

      if (baseline && exceedsBudgetLimit(baseline.total, projected, request.project.budgetChangeLimitPercent)) {
        await tx.budgetChangeRequest.update({ where: { id }, data: { ...decided, status: "PENDING_CLIENT" } });
        await createAuditLog(
          {
            actorId: user.id,
            action: "BUDGET_CHANGE_SENT_TO_CLIENT",
            entityType: "BudgetChangeRequest",
            entityId: id,
            description: `${request.code} approved by the PM and sent to the Client: the total (PKR ${projected}) would be more than ${request.project.budgetChangeLimitPercent}% above the approved PKR ${baseline.total}.`,
            metadata: { projectId, projected, baselineTotal: baseline.total },
          },
          tx
        );

        return { outcome: "PENDING_CLIENT" as const, code: request.code, projected };
      }

      await tx.budgetChangeRequest.update({ where: { id }, data: decided });
      const applied = await applyChange(tx, projectId, request, user.id);
      await createAuditLog(
        {
          actorId: user.id,
          action: "BUDGET_CHANGE_APPROVED",
          entityType: "BudgetChangeRequest",
          entityId: id,
          description: `Approved ${request.code}; BOQ v${applied.versionNumber} is now the current budget.`,
          metadata: { projectId, totalAfter: applied.totalAfter },
        },
        tx
      );

      return { outcome: "APPROVED" as const, code: request.code, ...applied };
    },
    { isolationLevel: "Serializable" }
  );
}

export async function decideBudgetChangeAsClient(projectId: string, requestId: string, input: unknown) {
  const user = await requireProjectAccess(projectId, Permission.BOQ_APPROVE);
  const id = idSchema.parse(requestId);
  const data = budgetChangeDecisionSchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
      const request = await tx.budgetChangeRequest.findFirst({
        where: { id, projectId },
        select: { id: true, code: true, itemCode: true, amount: true, status: true, project: { select: { clientId: true } } },
      });

      if (!request) {
        throw new DomainError("Budget change request not found.");
      }

      if (request.project.clientId !== user.id) {
        throw new DomainError("Only this project's client can decide this request.");
      }

      const stageError = decisionStageError(request.status, "CLIENT");

      if (stageError) {
        throw new DomainError(stageError);
      }

      const decided = { clientDecidedById: user.id, clientDecidedAt: new Date(), clientNote: data.note };

      if (data.decision === "REJECT") {
        await tx.budgetChangeRequest.update({ where: { id }, data: { ...decided, status: "REJECTED" } });
        await createAuditLog(
          { actorId: user.id, action: "BUDGET_CHANGE_REJECTED", entityType: "BudgetChangeRequest", entityId: id, description: `Client rejected ${request.code}.`, metadata: { projectId, note: data.note } },
          tx
        );

        return { outcome: "REJECTED" as const, code: request.code };
      }

      await tx.budgetChangeRequest.update({ where: { id }, data: decided });
      const applied = await applyChange(tx, projectId, request, user.id);
      await createAuditLog(
        {
          actorId: user.id,
          action: "BUDGET_CHANGE_APPROVED",
          entityType: "BudgetChangeRequest",
          entityId: id,
          description: `Client approved ${request.code}; BOQ v${applied.versionNumber} is now the current budget.`,
          metadata: { projectId, totalAfter: applied.totalAfter },
        },
        tx
      );

      return { outcome: "APPROVED" as const, code: request.code, ...applied };
    },
    { isolationLevel: "Serializable" }
  );
}
