/* Hold-point inspection panel on Task Details (G5). */

export type InspectionHistoryItem = {
  id: string;
  code: string;
  attempt: number;
  result: "PASS" | "FAIL";
  notes: string | null;
  failureReason: string | null;
  inspectedAt: string;
  inspectorName: string;
  progressPercentAtInspection: number;
};

export type HoldPointPanelData = {
  taskStatus: "NOT_STARTED" | "IN_PROGRESS" | "AWAITING_INSPECTION" | "COMPLETED";
  progressPercent: number;
  canRecord: boolean;
  /* Why an inspection cannot be recorded now (shown to everyone). */
  blockedReason: string | null;
  history: InspectionHistoryItem[];
};
