import type {
  SiteIssueItem,
  SiteIssueStatus,
  SiteIssueType,
} from "@/types/site-issue.types";

/* ========================================
   DEMO DATA: SITE ISSUES
   Not stored anywhere. Replace getDemoSiteIssues with a
   Prisma-backed service when the SiteIssue model is approved.
======================================== */

export const siteIssueTypeLabels: Record<SiteIssueType, string> = {
  DELAY: "Delay",
  EQUIPMENT_BREAKDOWN: "Equipment breakdown",
  SHORTAGE: "Material shortage",
  OTHER: "Other",
};

export const siteIssueStatusLabels: Record<SiteIssueStatus, string> = {
  OPEN: "Open",
  RESOLVED: "Resolved",
};

export const siteIssueStatusColors: Record<SiteIssueStatus, string> = {
  OPEN: "text-warning",
  RESOLVED: "text-success",
};

export const demoEquipment = [
  "CM-01 Concrete mixer 10/7",
  "CM-02 Concrete mixer 10/7",
  "VB-03 Needle vibrator",
  "DW-01 Dewatering pump 3\"",
  "BH-01 Bar bending machine",
] as const;

const demoSiteIssues: SiteIssueItem[] = [
  {
    id: "demo-issue-4",
    type: "DELAY",
    taskId: null,
    taskName: "Slab casting – 2nd floor",
    equipmentName: null,
    description: "Cement delivery from PO-0014 did not arrive; casting moved from 23 Dec to 26 Dec.",
    delayDays: 3,
    reportedByName: "Usman Tariq",
    reportedAt: "2026-12-22T05:10:00.000Z",
    status: "OPEN",
  },
  {
    id: "demo-issue-3",
    type: "EQUIPMENT_BREAKDOWN",
    taskId: null,
    taskName: "Column shuttering – 2nd floor",
    equipmentName: "CM-02 Concrete mixer 10/7",
    description: "Gearbox failure on mixer CM-02; work continued with CM-01 at half speed.",
    delayDays: null,
    reportedByName: "Usman Tariq",
    reportedAt: "2026-12-20T09:40:00.000Z",
    status: "OPEN",
  },
  {
    id: "demo-issue-2",
    type: "SHORTAGE",
    taskId: null,
    taskName: "Brick masonry – 1st floor",
    equipmentName: null,
    description: "Only 600 bricks at the gate; 4,000 more needed to finish the east wall.",
    delayDays: null,
    reportedByName: "Asif Mehmood",
    reportedAt: "2026-12-17T07:15:00.000Z",
    status: "RESOLVED",
  },
  {
    id: "demo-issue-1",
    type: "OTHER",
    taskId: null,
    taskName: "Excavation – basement",
    equipmentName: null,
    description: "Rain water collected in the pit; pumping needed before work could resume.",
    delayDays: null,
    reportedByName: "Usman Tariq",
    reportedAt: "2026-12-12T06:00:00.000Z",
    status: "RESOLVED",
  },
];

export function getDemoSiteIssues(): SiteIssueItem[] {
  return demoSiteIssues.map((issue) => ({ ...issue }));
}
