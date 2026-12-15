import "server-only";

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