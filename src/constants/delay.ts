import type { DelayStatusValue } from "@/lib/delay-rules";

/* Labels and colours for Module 9 delay reports. */

export const delayStatusLabels: Record<DelayStatusValue, string> = {
  REPORTED: "Reported",
  CONFIRMED: "Confirmed",
  DISMISSED: "Dismissed",
  RESOLVED: "Resolved",
};

export const delayStatusColors: Record<DelayStatusValue, string> = {
  REPORTED: "text-warning",
  CONFIRMED: "text-danger",
  DISMISSED: "text-muted",
  RESOLVED: "text-success",
};
