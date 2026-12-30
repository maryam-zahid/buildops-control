import {
  ProjectStatus,
  ProjectType,
  TaskPriority,
  TaskStatus,
  ProgressReportStatus,
} from "@/generated/prisma/enums";

/* ========================================
   PROJECT LABELS
======================================== */

export const projectTypeLabels: Record<ProjectType, string> = {
  RESIDENTIAL: "Residential",
  COMMERCIAL: "Commercial",
};

export const projectStatusLabels: Record<ProjectStatus, string> = {
  PLANNING: "Planning",
  ACTIVE: "Active",
  ON_HOLD: "On Hold",
  COMPLETED: "Completed",
};

export const projectStatusColors: Record<ProjectStatus, string> = {
  PLANNING: "text-info",
  ACTIVE: "text-success",
  ON_HOLD: "text-warning",
  COMPLETED: "text-muted",
};

export const projectTypeOptions = Object.values(ProjectType).map(
  (type) => ({
    value: type,
    label: projectTypeLabels[type],
  })
);

export const projectStatusOptions = Object.values(ProjectStatus).map(
  (status) => ({
    value: status,
    label: projectStatusLabels[status],
  })
);

/* ========================================
   TASK LABELS
======================================== */

export const taskPriorityLabels: Record<TaskPriority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
};

export const taskPriorityColors: Record<TaskPriority, string> = {
  LOW: "text-muted",
  MEDIUM: "text-info",
  HIGH: "text-danger",
};

export const taskStatusLabels: Record<TaskStatus, string> = {
  NOT_STARTED: "Not Started",
  IN_PROGRESS: "In Progress",
  AWAITING_INSPECTION: "Awaiting Inspection",
  COMPLETED: "Completed",
};

export const taskStatusColors: Record<TaskStatus, string> = {
  NOT_STARTED: "text-muted",
  IN_PROGRESS: "text-info",
  AWAITING_INSPECTION: "text-warning",
  COMPLETED: "text-success",
};

export const taskPriorityOptions = Object.values(TaskPriority).map(
  (priority) => ({
    value: priority,
    label: taskPriorityLabels[priority],
  })
);

/* ========================================
   PROGRESS REPORT LABELS
======================================== */

export const reportStatusLabels: Record<ProgressReportStatus, string> = {
  SUBMITTED: "Submitted",
  VERIFIED: "Verified",
  CORRECTED: "Corrected",
  REJECTED: "Rejected",
  EVIDENCE_REQUESTED: "Evidence Requested",
};

export const reportStatusColors: Record<ProgressReportStatus, string> = {
  SUBMITTED: "text-info",
  VERIFIED: "text-success",
  CORRECTED: "text-success",
  REJECTED: "text-danger",
  EVIDENCE_REQUESTED: "text-warning",
};

/* Verified and corrected reports both count in official progress. */

export const countedReportStatuses: ProgressReportStatus[] = [
  ProgressReportStatus.VERIFIED,
  ProgressReportStatus.CORRECTED,
];

/* ========================================
   SHARED FORMATTERS
======================================== */

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

// Project and task dates are stored as calendar dates (UTC midnight).

export function formatDate(value: string | null | undefined) {
  if (!value) {
    return "Not scheduled";
  }

  return dateFormatter.format(new Date(value));
}

export function formatQuantity(
  value: number | null | undefined,
  unit?: string | null
) {
  if (value === null || value === undefined) {
    return "Not provided";
  }

  const formatted = Number.isInteger(value)
    ? String(value)
    : value.toFixed(2);

  return unit ? `${formatted} ${unit}` : formatted;
}

/* ========================================
   PERCENT FORMATTING
   Progress values are stored with one decimal place.
   Display: at most one decimal, no trailing ".0".
======================================== */

function roundPercent(value: number) {
  const rounded = Math.round(value * 10) / 10;

  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatPercent(value: number) {
  return `${roundPercent(value)}%`;
}

/* Difference between two percentages, in percentage points. */

export function formatPercentPoints(value: number) {
  const rounded = roundPercent(value);

  if (rounded === 0) {
    return "0 pp";
  }

  return `${rounded > 0 ? "+" : "\u2212"}${Math.abs(rounded)} pp`;
}
