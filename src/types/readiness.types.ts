import type { ReadinessResult } from "@/lib/readiness-engine";

/* Live readiness of one unfinished task (Module 8). */

export type TaskReadinessRow = {
  taskId: string;
  taskName: string;
  phaseName: string;
  taskStatus: "NOT_STARTED" | "IN_PROGRESS" | "AWAITING_INSPECTION" | "COMPLETED";
  progressPercent: number;
  plannedStart: string | null;
  isCritical: boolean;
  /* Not started and starting within the look-ahead window, or already started. */
  inLookAhead: boolean;
  readiness: ReadinessResult;
};

export type ProjectReadiness = {
  today: string;
  rows: TaskReadinessRow[];
  /* Counts within the look-ahead window. */
  counts: { blocked: number; atRisk: number; ready: number; inWindow: number };
};
