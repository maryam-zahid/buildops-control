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
  siteIssueCode: string | null;
};

export type EquipmentDetail = EquipmentItem & {
  events: EquipmentHistoryEntry[];
  bookings: EquipmentBooking[];
};

/* A booking shown on the register. Bookings on projects the viewer
   cannot see show only their dates. */
export type EquipmentBooking = {
  id: string;
  fromDate: string;
  toDate: string;
  releasedAt: string | null;
  visible: boolean;
  projectId: string | null;
  projectName: string | null;
  taskId: string | null;
  taskName: string | null;
  allocatedBy: string | null;
};

export type TaskEquipmentAllocation = {
  id: string;
  equipmentId: string;
  code: string;
  name: string;
  status: EquipmentStatusValue;
  fromDate: string;
  toDate: string;
  releasedAt: string | null;
  allocatedBy: string;
  releasedBy: string | null;
};

export type EquipmentOption = {
  id: string;
  code: string;
  name: string;
  status: EquipmentStatusValue;
  busy: { fromDate: string; toDate: string; label: string }[];
};

export type TaskEquipmentPanel = {
  allocations: TaskEquipmentAllocation[];
  options: EquipmentOption[];
  defaultFrom: string | null;
  defaultTo: string | null;
};

export type MaterialRateEntry = {
  id: string;
  materialId: string;
  rate: number;
  effectiveDate: string;
  supplierName: string | null;
  note: string | null;
  recordedBy: string;
  changePercent: number | null;
};

export type MaterialLatestRate = MaterialOption & {
  latestRate: number | null;
  rateDate: string | null;
};
