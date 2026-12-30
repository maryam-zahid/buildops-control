import type { CauseSuggestion, DelayCauseTypeValue } from "@/lib/delay-rules";

/* Module 9 delay reports. */

export type { DelayStatusValue } from "@/lib/delay-rules";
import type { DelayStatusValue } from "@/lib/delay-rules";

export type DelayReportTaskOption = {
  id: string;
  name: string;
  projectName: string;
  /* Causes offered from the task's current readiness. */
  suggestions: CauseSuggestion[];
  openIssues: { id: string; code: string; type: string; description: string }[];
};

export type DelayReportOptions = {
  tasks: DelayReportTaskOption[];
};

export type MyDelayReportItem = {
  id: string;
  code: string;
  causeType: DelayCauseTypeValue;
  description: string;
  estimatedDays: number;
  status: DelayStatusValue;
  reportedAt: string;
  taskName: string;
  projectName: string;
  reportedByName: string;
  linkCount: number;
};

export type DelayLinkView = {
  id: string;
  causeType: DelayCauseTypeValue;
  recordType: "TASK" | "SITE_ISSUE" | "INSPECTION" | "ASSIGNMENT";
  recordId: string;
  label: string;
  detail: string;
  ownerLabel: string | null;
  status: "SUGGESTED" | "CONFIRMED" | "REMOVED";
  suggested: boolean;
  addedByName: string;
  addedAt: string;
  reviewedByName: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  /* How the record changed since it was linked. */
  changes: { field: string; before: string; after: string }[];
  /* Link to open the record (null where the viewer has no page for it). */
  href: string | null;
};

export type DelayListItem = MyDelayReportItem & {
  taskId: string;
  confirmedLinkCount: number;
  suggestedLinkCount: number;
};

export type LinkableRecord = {
  key: string;
  label: string;
  group: "Tasks" | "Site issues" | "Inspections" | "Team";
};

export type DelayDetail = DelayListItem & {
  siteIssueCode: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  correctiveAction: string | null;
  actionOwner: string | null;
  actionDueDate: string | null;
  resolvedByName: string | null;
  resolvedAt: string | null;
  resolutionNote: string | null;
  links: DelayLinkView[];
  canManage: boolean;
  linkableRecords: LinkableRecord[];
};
