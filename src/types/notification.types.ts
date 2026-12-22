import type { Role } from "@/generated/prisma/enums";

/* Data contract for in-app notifications (D1: Notification).
   Demo data until the Notification model exists. */

export const notificationTypes = [
  "TASK_ALERT",
  "APPROVAL",
  "COST_ALERT",
  "WORKFLOW",
] as const;

export type NotificationType = (typeof notificationTypes)[number];

export type NotificationItem = {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  href: string;
  createdAt: string;
  read: boolean;
  audience: readonly Role[];
};
