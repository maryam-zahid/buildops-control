/* Data contract for site issue reports (Module 3, SiteIssue table). */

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
  code?: string;
  projectId?: string;
  projectName?: string;
  type: SiteIssueType;
  taskId: string | null;
  taskName: string;
  equipmentName: string | null;
  description: string;
  delayDays: number | null;
  reportedByName: string;
  reportedAt: string;
  status: SiteIssueStatus;
  resolvedByName?: string | null;
  resolvedAt?: string | null;
  resolutionNote?: string | null;
  /* True when the current user may resolve this issue. */
  canResolve?: boolean;
};

/* A task the current user may report an issue against. */
export type IssueTaskOption = {
  id: string;
  name: string;
  projectName: string;
  /* Register machines currently allocated to the task. */
  equipment?: { id: string; label: string }[];
};
