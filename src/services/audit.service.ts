import "server-only";
import { requirePermission } from "@/lib/permissions";

import { Permission } from "@/constants/permissions";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

type CreateAuditLogInput = {
  actorId: string;
  action: string;
  entityType: string;
  entityId?: string;
  description: string;
  metadata?: Prisma.InputJsonValue;
};

export async function createAuditLog(
  input: CreateAuditLogInput,
  db: Prisma.TransactionClient = prisma
) {
  return db.auditLog.create({
    data: {
      actorId: input.actorId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      description: input.description,
      metadata: input.metadata,
    },
  });
}
export async function getAuditLogs() {
await requirePermission(Permission.AUDIT_VIEW);
  return prisma.auditLog.findMany({
    select: {
      id: true,
      action: true,
      entityType: true,
      entityId: true,
      description: true,
      metadata: true,
      createdAt: true,

      actor: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
        },
      },
    },

    orderBy: [
      {
        createdAt: "desc",
      },
      {
        id: "desc",
      },
    ],

    take: 500,
  });
}
export async function getAuditStatistics() {
await requirePermission(Permission.AUDIT_VIEW);
  // Start of the current day in Pakistan

  const pakistanOffset = 5 * 60 * 60 * 1000;

  const pakistanNow = new Date(
    Date.now() + pakistanOffset
  );

  const startOfToday = new Date(
    Date.UTC(
      pakistanNow.getUTCFullYear(),
      pakistanNow.getUTCMonth(),
      pakistanNow.getUTCDate()
    ) - pakistanOffset
  );

  const [
    totalActivities,
    todayActivities,
    activityTypes,
  ] = await Promise.all([
    prisma.auditLog.count(),

    prisma.auditLog.count({
      where: {
        createdAt: {
          gte: startOfToday,
        },
      },
    }),

    prisma.auditLog.groupBy({
      by: ["action"],
    }),
  ]);

  return {
    totalActivities,
    todayActivities,
    activityTypes: activityTypes.length,
  };
}