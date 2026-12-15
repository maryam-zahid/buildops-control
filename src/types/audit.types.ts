import type { Role } from "@/generated/prisma/enums";

export type AuditLogItem = {
  id: string;

  action: string;

  entityType: string;

  entityId: string | null;

  description: string;

  metadata: unknown;

  createdAt: string;

  actor: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    role: Role;
  };
};

export type AuditStatistics = {
  totalActivities: number;
  todayActivities: number;
  activityTypes: number;
};