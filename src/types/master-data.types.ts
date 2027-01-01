/* Module 4 master data returned by the services (LIVE). */

export type MaterialItem = {
  id: string;
  code: string;
  name: string;
  unit: string;
  category: string;
  isActive: boolean;
  createdAt: string;
};

export type SupplierItem = {
  id: string;
  code: string;
  name: string;
  category: string;
  city: string;
  contactName: string | null;
  phone: string;
  isActive: boolean;
  materials: { id: string; code: string; name: string; unit: string }[];
};

export type MaterialOption = { id: string; code: string; name: string; unit: string };

export type EquipmentStatusValue = "AVAILABLE" | "IN_USE" | "UNDER_REPAIR";

export type EquipmentItem = {
  id: string;
  code: string;
  name: string;
  ownership: "OWNED" | "RENTED";
  dailyRent: number | null;
  status: EquipmentStatusValue;
  isActive: boolean;
};

export type EquipmentHistoryEntry = {
  id: string;
  type: "BREAKDOWN" | "REPAIRED";
  note: string;
  recordedBy: string;
  createdAt: string;
};

export type EquipmentDetail = EquipmentItem & {
  events: EquipmentHistoryEntry[];
};
