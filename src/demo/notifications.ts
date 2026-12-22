import { Role } from "@/generated/prisma/enums";

import type {
  NotificationItem,
  NotificationType,
} from "@/types/notification.types";

/* ========================================
   DEMO DATA: NOTIFICATIONS
   Not stored anywhere. Replace getDemoNotifications with a
   Prisma-backed service when the Notification model is approved.
======================================== */

export const notificationTypeLabels: Record<NotificationType, string> = {
  TASK_ALERT: "Task alert",
  APPROVAL: "Approval",
  COST_ALERT: "Cost alert",
  WORKFLOW: "Workflow",
};

const managers = [Role.SYSTEM_ADMIN, Role.PROJECT_MANAGER] as const;

const demoNotifications: NotificationItem[] = [
  {
    id: "demo-n-1",
    type: "WORKFLOW",
    title: "Report waiting for verification",
    body: "Asif Mehmood submitted 18 m³ on Slab casting – 2nd floor.",
    href: "/dashboard/site/verification",
    createdAt: "2026-12-22T05:42:00.000Z",
    read: false,
    audience: [Role.SITE_SUPERVISOR],
  },
  {
    id: "demo-n-2",
    type: "TASK_ALERT",
    title: "Task blocked",
    body: "Plaster – 1st floor is BLOCKED: hold-point inspection failed.",
    href: "/dashboard/projects",
    createdAt: "2026-12-22T04:15:00.000Z",
    read: false,
    audience: [...managers, Role.SITE_SUPERVISOR],
  },
  {
    id: "demo-n-3",
    type: "TASK_ALERT",
    title: "Material shortage",
    body: "OPC Cement available 140 bags; the next 7 days need 420 bags.",
    href: "/dashboard/projects",
    createdAt: "2026-12-22T03:30:00.000Z",
    read: false,
    audience: [...managers, Role.PROCUREMENT_OFFICER],
  },
  {
    id: "demo-n-4",
    type: "APPROVAL",
    title: "Budget change waiting for approval",
    body: "BCR-004: +PKR 312,000 on RCC-02 RCC slab, requested by Usman Tariq.",
    href: "/dashboard/projects",
    createdAt: "2026-12-21T11:05:00.000Z",
    read: false,
    audience: [...managers],
  },
  {
    id: "demo-n-5",
    type: "WORKFLOW",
    title: "Evidence requested",
    body: "Your supervisor asked for more photos on Brick masonry – 1st floor.",
    href: "/dashboard/site/submissions",
    createdAt: "2026-12-21T09:20:00.000Z",
    read: false,
    audience: [Role.WORKER],
  },
  {
    id: "demo-n-6",
    type: "WORKFLOW",
    title: "Report verified",
    body: "Usman Tariq verified 1,200 bricks on Brick masonry – 1st floor.",
    href: "/dashboard/site/submissions",
    createdAt: "2026-12-20T13:00:00.000Z",
    read: true,
    audience: [Role.WORKER],
  },
  {
    id: "demo-n-7",
    type: "APPROVAL",
    title: "Drawing changes requested",
    body: "The client requested changes on A-103 Ground Floor Plan v3.",
    href: "/dashboard/projects",
    createdAt: "2026-12-21T07:45:00.000Z",
    read: true,
    audience: [...managers, Role.ARCHITECT],
  },
  {
    id: "demo-n-8",
    type: "COST_ALERT",
    title: "Rate increase above 10%",
    body: "Steel Bars 12 mm: PKR 268/kg → PKR 298/kg (+11.2%).",
    href: "/dashboard/projects",
    createdAt: "2026-12-20T10:10:00.000Z",
    read: true,
    audience: [...managers, Role.PROCUREMENT_OFFICER],
  },
  {
    id: "demo-n-9",
    type: "APPROVAL",
    title: "Drawing waiting for your approval",
    body: "A-103 Ground Floor Plan version 4 is ready for your review.",
    href: "/dashboard/projects",
    createdAt: "2026-12-22T02:00:00.000Z",
    read: false,
    audience: [Role.CLIENT],
  },
  {
    id: "demo-n-10",
    type: "COST_ALERT",
    title: "Client invoice overdue",
    body: "1st floor slab milestone invoice (PKR 6,000,000) passed its due date.",
    href: "/dashboard/projects",
    createdAt: "2026-12-16T05:00:00.000Z",
    read: true,
    audience: [...managers, Role.CLIENT],
  },
];

export function getDemoNotifications(role: Role): NotificationItem[] {
  return demoNotifications
    .filter((item) => item.audience.includes(role))
    .map((item) => ({ ...item }));
}
