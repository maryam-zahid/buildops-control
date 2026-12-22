/* Data contract for site issue and delay reports (D1: SiteIssue, DelayReport).
   Screens use demo data until the SiteIssue model exists; a Prisma-backed
   service can later return the same shape. */

export const siteIssueTypes = [
  "DELAY",
  "EQUIPMENT_BREAKDOWN",
  "SHORTAGE",
  "OTHER",
] as const;

export type SiteIssueType = (typeof siteIssueTypes)[number];

export type SiteIssueStatus = "OPEN" | "RESOLVED";

export type SiteIssueItem = {
  id: string;
  type: SiteIssueType;
  taskId: string | null;
  taskName: string;
  equipmentName: string | null;
  description: string;
  delayDays: number | null;
  reportedByName: string;
  reportedAt: string;
  status: SiteIssueStatus;
};

/* A task the current user may report an issue against. */
export type IssueTaskOption = {
  id: string;
  name: string;
  projectName: string;
};
