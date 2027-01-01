import type { BoqStatus } from "@/types/boq-live.types";

export const boqStatusLabels: Record<BoqStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Waiting for Client approval",
  LOCKED: "Locked (current budget)",
  ARCHIVED: "Archived",
};

export const boqStatusColors: Record<BoqStatus, string> = {
  DRAFT: "text-warning",
  SUBMITTED: "text-info",
  LOCKED: "text-success",
  ARCHIVED: "text-muted",
};
