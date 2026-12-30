import type {
  ProgressReportStatus,
  TaskPriority,
  TaskStatus,
} from "@/generated/prisma/enums";

export type TaskListItem = {
  id: string;
  phaseId: string;
  phaseName: string;
  name: string;
  floor: string | null;
  zone: string | null;
  priority: TaskPriority;
  durationDays: number;
  plannedEffort: number;
  plannedQuantity: number | null;
  unit: string | null;
  earlyStart: number | null;
  earlyFinish: number | null;
  totalFloat: number | null;
  isCritical: boolean;
  plannedStart: string | null;
  plannedEnd: string | null;
  baselineStart: string | null;
  baselineEnd: string | null;
  actualStart: string | null;
  actualFinish: string | null;
  status: TaskStatus;
  verifiedQuantity: number;
  progressPercent: number;
  supervisorName: string | null;
};

export type PhaseWithTasks = {
  id: string;
  name: string;
  sortOrder: number;
  tasks: TaskListItem[];
};

export type TaskDependencyItem = {
  dependencyId: string;
  taskId: string;
  name: string;
  status: TaskStatus;
};

export type TaskAssignmentItem = {
  assignmentId: string;
  workerId: string;
  workerName: string;
  assignedByName: string;
  assignedAt: string;
  unassignedAt: string | null;
};

export type TaskReportItem = {
  id: string;
  workerName: string;
  workDate: string;
  quantity: number;
  verifiedQuantity: number | null;
  status: ProgressReportStatus;
  feedback: string | null;
  photoIds: string[];
};

export type TaskDetails = TaskListItem & {
  projectId: string;
  projectName: string;
  requiresHoldPoint: boolean;
  drawingReference: string | null;
  lateStart: number | null;
  lateFinish: number | null;
  supervisorId: string | null;
  predecessors: TaskDependencyItem[];
  successors: TaskDependencyItem[];
  assignments: TaskAssignmentItem[];
  reports: TaskReportItem[];
};

export type TaskFormValues = {
  phaseId: string;
  name: string;
  floor: string;
  zone: string;
  priority: TaskPriority;
  durationDays: string;
  plannedEffort: string;
  plannedQuantity: string;
  unit: string;
  requiresHoldPoint: boolean;
  drawingReference: string;
};

export type PhaseOption = {
  id: string;
  name: string;
};

/* Schedule page: baseline, forecast and plan approval checks. */

export type ScheduleSummary = {
  status: "PLANNING" | "ACTIVE" | "ON_HOLD" | "COMPLETED";
  baselineVersion: number;
  baselineSetAt: string | null;
  expectedCompletion: string;
  plannedFinish: string | null;
  baselineFinish: string | null;
  forecastFinish: string | null;
  daysLateVsExpected: number;
  daysLateVsBaseline: number;
  approvalProblems: string[];
};
