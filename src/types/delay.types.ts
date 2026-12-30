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
  /* Project-finish change recorded when the PM confirmed the delay. */
  confirmedImpactDays: number | null;
};

/* Readiness → Delay suggestion for the Project Manager. */
export type DelayReportSuggestion = {
  taskId: string;
  taskName: string;
  plannedStart: string;
  /* Readiness summary: the record that blocks the task. */
  summary: string;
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
  /* Photos attached by the reporter; served by /api/files/delay-photos/[id]. */
  photos: { id: string; fileName: string }[];
  links: DelayLinkView[];
  canManage: boolean;
  /* Site supervisor (as a suggestion) or Project Manager (confirmed). */
  canLink: boolean;
  linkableRecords: LinkableRecord[];
};

/* Schedule impact of one delay (CPM with the task extended by the delay). */
export type DelayImpactView = {
  delayDays: number;
  taskFloat: number;
  taskWasCritical: boolean;
  absorbedByFloat: number;
  projectImpactDays: number;
  baseProjectDuration: number;
  newProjectDuration: number;
  affected: {
    id: string;
    name: string;
    startShiftDays: number;
    floatBefore: number;
    floatAfter: number;
    becomesCritical: boolean;
  }[];
  /* Recorded when the PM confirmed the delay (null before confirmation). */
  confirmed: { taskFloat: number | null; impactDays: number | null; affectedCount: number | null } | null;
};

/* Client / progress page: confirmed delays only, without internal links or owners. */
export type ConfirmedDelaySummaryItem = {
  id: string;
  code: string;
  taskName: string;
  causeLabel: string;
  estimatedDays: number;
  projectImpactDays: number | null;
  status: "CONFIRMED" | "RESOLVED";
  confirmedAt: string | null;
  resolvedAt: string | null;
};
