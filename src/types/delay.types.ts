import type { CauseSuggestion, DelayCauseTypeValue } from "@/lib/delay-rules";

/* Module 9 delay reports. */

export type DelayStatusValue = "REPORTED" | "CONFIRMED" | "DISMISSED" | "RESOLVED";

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
