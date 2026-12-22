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

export type ProcurementDemoState = {
  movements: StockMovementItem[];
  requests: MaterialRequestItem[];
};

/* Read-only demo records shown on the Procurement Dashboard. */
export type DemoPurchaseOrderSummary = {
  code: string;
  supplier: string;
  expectedOn: string;
  status: "ISSUED" | "PARTIALLY_RECEIVED";
};

export type DemoInvoiceMismatch = {
  code: string;
  supplier: string;
  result: string;
};
