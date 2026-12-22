import type { StockMovementType } from "@/lib/stock";

/* Data contracts for Procurement screens (D1: Material, StockMovement,
   MaterialRequest, MRItem). Demo data until the M4 models exist. */

export type StockMovementItem = {
  id: string;
  materialId: string;
  type: StockMovementType;
  quantity: number;
  date: string;
  taskName: string | null;
  reference: string | null;
  note: string | null;
  byName: string;
};

export type MaterialRequestStatus = "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "ORDERED";

export type MaterialRequestLineItem = {
  materialId: string;
  quantity: number;
  availableAtRequest: number;
};

export type MaterialRequestItem = {
  id: string;
  code: string;
  date: string;
  neededBy: string;
  reason: string | null;
  status: MaterialRequestStatus;
  requestedByName: string;
  decidedByName: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  poCode: string | null;
  lines: MaterialRequestLineItem[];
};

/* D1: Supplier */
export type SupplierItem = {
  id: string;
  name: string;
  category: string;
  city: string;
  contactName: string;
  phone: string;
  materialIds: string[];
  isActive: boolean;
};

/* D1: RateLog */
export type RateLogEntry = {
  id: string;
  materialId: string;
  rate: number;
  date: string;
  supplierId: string | null;
  source: string;
  note: string | null;
  recordedByName: string;
};

/* D1: PurchaseOrder, POItem */
export type PurchaseOrderStatus = "DRAFT" | "ISSUED" | "PARTIALLY_RECEIVED" | "RECEIVED" | "CANCELLED";

export type PurchaseOrderLine = {
  materialId: string;
  quantity: number;
  rate: number;
};

export type PurchaseOrderItem = {
  id: string;
  code: string;
  supplierId: string;
  mrCode: string | null;
  orderDate: string;
  expectedOn: string;
  status: PurchaseOrderStatus;
  lines: PurchaseOrderLine[];
  note: string | null;
  createdByName: string;
  issuedOn: string | null;
  cancelledOn: string | null;
  cancelReason: string | null;
};

/* D1: GoodsReceipt, GRNItem */
export type GoodsReceiptLine = {
  materialId: string;
  accepted: number;
  rejected: number;
  rejectReason: string | null;
};

export type GoodsReceiptItem = {
  id: string;
  code: string;
  poCode: string;
  date: string;
  receivedByName: string;
  vehicleNo: string | null;
  lines: GoodsReceiptLine[];
};

/* D1: Equipment, EquipmentAllocation */
export type EquipmentStatus = "AVAILABLE" | "IN_USE" | "UNDER_REPAIR";

export type EquipmentAllocationItem = {
  taskName: string;
  from: string;
  to: string;
  releasedOn: string | null;
};

export type EquipmentItem = {
  id: string;
  code: string;
  name: string;
  ownership: "OWNED" | "RENTED";
  dailyRent: number | null;
  status: EquipmentStatus;
  allocations: EquipmentAllocationItem[];
  repairNote: string | null;
  history: { date: string; text: string }[];
};

/* D1: SupplierInvoice, InvoiceItem */
export type SupplierInvoiceStatus = "RECORDED" | "APPROVED" | "REJECTED" | "VOID";

export type SupplierInvoiceLine = {
  materialId: string;
  quantity: number;
  rate: number;
};

export type SupplierInvoiceItem = {
  id: string;
  code: string;
  supplierInvoiceNo: string;
  poCode: string;
  date: string;
  dueOn: string;
  status: SupplierInvoiceStatus;
  lines: SupplierInvoiceLine[];
  recordedByName: string;
  decidedByName: string | null;
  decisionNote: string | null;
  voidReason: string | null;
};

/* D1: Payment (a record of a payment made outside the system) */
export type PaymentMethod = "BANK_TRANSFER" | "CHEQUE" | "CASH";

export type PaymentItem = {
  id: string;
  code: string;
  invoiceCode: string;
  amount: number;
  date: string;
  method: PaymentMethod;
  reference: string;
  recordedByName: string;
};

export type ProcurementDemoState = {
  movements: StockMovementItem[];
  requests: MaterialRequestItem[];
  suppliers: SupplierItem[];
  rates: RateLogEntry[];
  purchaseOrders: PurchaseOrderItem[];
  receipts: GoodsReceiptItem[];
  equipment: EquipmentItem[];
  invoices: SupplierInvoiceItem[];
  payments: PaymentItem[];
};
