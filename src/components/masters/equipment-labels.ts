import type { EquipmentStatusValue } from "@/types/master-data.types";

export const equipmentStatusLabels: Record<EquipmentStatusValue, string> = {
  AVAILABLE: "Available",
  IN_USE: "In use",
  UNDER_REPAIR: "Under repair",
};

export const equipmentStatusColors: Record<EquipmentStatusValue, string> = {
  AVAILABLE: "text-success",
  IN_USE: "text-info",
  UNDER_REPAIR: "text-danger",
};
