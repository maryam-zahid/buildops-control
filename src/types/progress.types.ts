import type {
  ProgressReportStatus,
  TaskPriority,
  TaskStatus,
} from "@/generated/prisma/enums";

export type WorkerTaskItem = {
  id: string;
  name: string;
  projectId: string;
  projectName: string;
  phaseName: string;
  floor: string | null;
  zone: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  plannedEnd: string | null;
  plannedQuantity: number | null;
  verifiedQuantity: number;
  unit: string | null;
  progressPercent: number;
  pendingReports: number;
};

export type SubmissionTask = WorkerTaskItem & {
  remainingQuantity: number | null;
  /* Why progress cannot be submitted now (status, inspection, predecessors). */
  blockedReason: string | null;
};

export type ProgressReportItem = {
  id: string;
  taskId: string;
  taskName: string;
  projectId: string;
  projectName: string;
  workerName: string;
  workDate: string;
  quantity: number;
  unit: string | null;
  note: string | null;
  delayReason: string | null;
  status: ProgressReportStatus;
  verifiedQuantity: number | null;
  feedback: string | null;
  verifierName: string | null;
  createdAt: string;
  photos: {
    id: string;
    fileName: string;
  }[];
};

export type ReviewReport = ProgressReportItem & {
  plannedQuantity: number | null;
  taskVerifiedQuantity: number;
  remainingQuantity: number | null;
};

export type SupervisedTaskItem = WorkerTaskItem & {
  activeWorkers: number;
};

export type DailySiteReportItem = {
  id: string;
  projectId: string;
  projectName: string;
  supervisorName?: string;
  reportDate: string;
  manpowerCount: number;
  materialNote: string | null;
  equipmentNote: string | null;
  issues: string | null;
  workPerformed: string | null;
  weather: string | null;
  remarks: string | null;
  updatedAt: string;
};

export type ProjectProgressSummary = {
  isBeforePlannedStart: boolean;
  projectPercent: number;
  plannedPercentToday: number;
  /* Where the S-curve planned line comes from. */
  plannedSource: "BASELINE" | "CURRENT_PLAN";
  taskCounts: {
    total: number;
    notStarted: number;
    inProgress: number;
    awaitingInspection: number;
    completed: number;
    critical: number;
  };
  phases: {
    id: string;
    name: string;
    percent: number;
    taskCount: number;
  }[];
  floors: {
    floor: string;
    percent: number;
    taskCount: number;
  }[];
  sCurve: {
    label: string;
    planned: number;
    verified: number | null;
  }[];
};
