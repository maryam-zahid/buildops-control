import { summarizeStock, totalsFor } from "@/lib/stock";
import { demoMaterials } from "@/demo/materials";

import type {
  DemoInvoiceMismatch,
  DemoPurchaseOrderSummary,
  MaterialRequestItem,
  MaterialRequestStatus,
  ProcurementDemoState,
  StockMovementItem,
} from "@/types/procurement.types";
import type { StockMovementType } from "@/lib/stock";

/* ========================================
   DEMO DATA: PROCUREMENT (R1–R3)
   Stock ledger and material requests for one project. Available
   stock is always calculated from the ledger with lib/stock.ts,
   so the dashboard, Stock and Material Requests agree.
======================================== */

export const stockMovementLabels: Record<StockMovementType, string> = {
  OPENING: "Opening",
  RECEIVED: "Received",
  ISSUED: "Issued",
  RETURNED: "Returned",
  WASTED: "Wasted",
};

export const stockMovementColors: Record<StockMovementType, string> = {
  OPENING: "text-muted",
  RECEIVED: "text-success",
  ISSUED: "text-info",
  RETURNED: "text-success",
  WASTED: "text-danger",
};

export const materialRequestStatusLabels: Record<MaterialRequestStatus, string> = {
  PENDING_APPROVAL: "Pending approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  ORDERED: "Ordered",
};

export const materialRequestStatusColors: Record<MaterialRequestStatus, string> = {
  PENDING_APPROVAL: "text-warning",
  APPROVED: "text-success",
  REJECTED: "text-danger",
  ORDERED: "text-info",
};

/* What upcoming tasks need in the next 7 days (demo for TaskMaterial). */
export const demoSevenDayNeed: Record<string, number> = {
  cement: 420,
  sand: 600,
  crush: 1200,
  "steel-12": 3600,
  "steel-16": 900,
  bricks: 12000,
  bitumen: 0,
};

/* Sample tasks for the Issue and Return dialogs. */
export const demoStockTasks = [
  "Slab casting – 2nd floor",
  "Column casting – 3rd floor",
  "Brick masonry – 1st floor",
  "Plaster – 1st floor",
  "Damp proof course – roof",
] as const;

const officer = "Hamza Javed";

let counter = 0;
const mv = (
  materialId: string,
  type: StockMovementType,
  quantity: number,
  date: string,
  extra: Partial<Pick<StockMovementItem, "taskName" | "reference" | "note">> = {}
): StockMovementItem => ({
  id: `mv-${++counter}`,
  materialId,
  type,
  quantity,
  date,
  taskName: extra.taskName ?? null,
  reference: extra.reference ?? null,
  note: extra.note ?? null,
  byName: officer,
});

function initialMovements(): StockMovementItem[] {
  counter = 0;

  return [
    // OPC Cement: 200 + 1,200 − 1,240 − 20 = 140 bags
    mv("cement", "OPENING", 200, "2026-12-01", { note: "Stock on site before go-live" }),
    mv("cement", "RECEIVED", 800, "2026-12-10", { reference: "GRN-0009 · PO-0009" }),
    mv("cement", "ISSUED", 260, "2026-12-16", { taskName: "Column casting – 2nd floor" }),
    mv("cement", "RECEIVED", 400, "2026-12-18", { reference: "GRN-0011 · PO-0012" }),
    mv("cement", "ISSUED", 800, "2026-12-19", { taskName: "Brick masonry – 1st floor" }),
    mv("cement", "WASTED", 20, "2026-12-20", { note: "Bags torn in rain" }),
    mv("cement", "ISSUED", 180, "2026-12-22", { taskName: "Slab casting – 2nd floor" }),
    // Steel 12 mm: 1,000 + 6,500 − 5,300 + 50 − 100 = 2,150 kg
    mv("steel-12", "OPENING", 1000, "2026-12-01"),
    mv("steel-12", "RECEIVED", 6500, "2026-12-12", { reference: "GRN-0010 · PO-0010" }),
    mv("steel-12", "ISSUED", 5300, "2026-12-17", { taskName: "Slab casting – 2nd floor" }),
    mv("steel-12", "RETURNED", 50, "2026-12-18", { taskName: "Slab casting – 2nd floor", note: "Offcuts returned" }),
    mv("steel-12", "WASTED", 100, "2026-12-18", { note: "Rusted bars rejected on site" }),
    // Steel 16 mm: 500 + 4,000 − 3,100 − 60 = 1,340 kg
    mv("steel-16", "OPENING", 500, "2026-12-01"),
    mv("steel-16", "RECEIVED", 4000, "2026-12-12", { reference: "GRN-0010 · PO-0010" }),
    mv("steel-16", "ISSUED", 3100, "2026-12-16", { taskName: "Column casting – 2nd floor" }),
    mv("steel-16", "WASTED", 60, "2026-12-16", { note: "Cutting wastage" }),
    // Bricks: 5,000 + 40,000 − 35,500 − 500 = 9,000
    mv("bricks", "OPENING", 5000, "2026-12-01"),
    mv("bricks", "RECEIVED", 40000, "2026-12-05", { reference: "GRN-0007 · PO-0007" }),
    mv("bricks", "ISSUED", 35500, "2026-12-15", { taskName: "Brick masonry – 1st floor" }),
    mv("bricks", "WASTED", 500, "2026-12-15", { note: "Broken in unloading" }),
    // Sand: 300 + 2,400 − 2,050 − 40 = 610 cft
    mv("sand", "OPENING", 300, "2026-12-01"),
    mv("sand", "RECEIVED", 2400, "2026-12-09", { reference: "GRN-0008 · PO-0008" }),
    mv("sand", "ISSUED", 2050, "2026-12-19", { taskName: "Brick masonry – 1st floor" }),
    mv("sand", "WASTED", 40, "2026-12-20", { note: "Washed away in rain" }),
    // Crush: 200 + 1,800 − 1,520 − 30 = 450 cft
    mv("crush", "OPENING", 200, "2026-12-01"),
    mv("crush", "RECEIVED", 1800, "2026-12-09", { reference: "GRN-0008 · PO-0008" }),
    mv("crush", "ISSUED", 1520, "2026-12-19", { taskName: "Slab casting – 2nd floor" }),
    mv("crush", "WASTED", 30, "2026-12-19", { note: "Spillage" }),
    // Bitumen: 400 − 260 − 5 = 135 kg (no opening stock yet)
    mv("bitumen", "RECEIVED", 400, "2026-12-11", { reference: "GRN-0012 · PO-0011" }),
    mv("bitumen", "ISSUED", 260, "2026-12-14", { taskName: "Damp proof course – roof" }),
    mv("bitumen", "WASTED", 5, "2026-12-14", { note: "Spilled while heating" }),
  ];
}

function initialRequests(): MaterialRequestItem[] {
  const base = { requestedByName: officer, decidedByName: null, decidedAt: null, decisionNote: null, poCode: null };

  return [
    { ...base, id: "mr-34", code: "MR-0034", date: "2026-12-22", neededBy: "2027-01-04", reason: "3rd floor columns", status: "PENDING_APPROVAL", lines: [{ materialId: "steel-16", quantity: 1200, availableAtRequest: 1340 }, { materialId: "crush", quantity: 800, availableAtRequest: 450 }] },
    { ...base, id: "mr-33", code: "MR-0033", date: "2026-12-21", neededBy: "2026-12-30", reason: "2nd floor slab and plaster", status: "PENDING_APPROVAL", lines: [{ materialId: "cement", quantity: 450, availableAtRequest: 320 }, { materialId: "sand", quantity: 900, availableAtRequest: 650 }, { materialId: "bricks", quantity: 6000, availableAtRequest: 9000 }] },
    { ...base, id: "mr-32", code: "MR-0032", date: "2026-12-20", neededBy: "2027-01-02", reason: "3rd floor slab steel", status: "APPROVED", decidedByName: "Bilal Ahmed", decidedAt: "2026-12-20", decisionNote: "Approved for ordering.", lines: [{ materialId: "steel-12", quantity: 3000, availableAtRequest: 2150 }] },
    { ...base, id: "mr-31", code: "MR-0031", date: "2026-12-18", neededBy: "2026-12-28", reason: "2nd floor slab casting", status: "APPROVED", decidedByName: "Bilal Ahmed", decidedAt: "2026-12-19", decisionNote: "Order from Al-Noor; site needs cement by 28 Dec.", lines: [{ materialId: "cement", quantity: 400, availableAtRequest: 340 }, { materialId: "sand", quantity: 900, availableAtRequest: 690 }] },
    { ...base, id: "mr-30", code: "MR-0030", date: "2026-12-12", neededBy: "2026-12-18", reason: "Column steel", status: "ORDERED", decidedByName: "Bilal Ahmed", decidedAt: "2026-12-12", decisionNote: null, poCode: "PO-0016", lines: [{ materialId: "steel-12", quantity: 3000, availableAtRequest: 1000 }, { materialId: "steel-16", quantity: 1000, availableAtRequest: 500 }] },
    { ...base, id: "mr-29", code: "MR-0029", date: "2026-12-10", neededBy: "2026-12-15", reason: "Roof waterproofing", status: "REJECTED", decidedByName: "Bilal Ahmed", decidedAt: "2026-12-11", decisionNote: "Bitumen is not needed until roof waterproofing in February. Request again in January.", lines: [{ materialId: "bitumen", quantity: 600, availableAtRequest: 135 }] },
  ];
}

export function createProcurementState(): ProcurementDemoState {
  return { movements: initialMovements(), requests: initialRequests() };
}

export const demoIssuedPurchaseOrders: DemoPurchaseOrderSummary[] = [
  { code: "PO-0014", supplier: "Al-Noor Cement Traders", expectedOn: "2026-12-20", status: "ISSUED" },
  { code: "PO-0016", supplier: "Bismillah Steel Mills", expectedOn: "2026-12-21", status: "PARTIALLY_RECEIVED" },
  { code: "PO-0017", supplier: "Rawal Bricks Co.", expectedOn: "2026-12-27", status: "ISSUED" },
  { code: "PO-0018", supplier: "Potohar Aggregates", expectedOn: "2026-12-29", status: "ISSUED" },
];

export const demoInvoiceMismatches: DemoInvoiceMismatch[] = [
  { code: "INV-5521", supplier: "Bismillah Steel Mills", result: "Quantity mismatch" },
];

/* Stock rows for every catalogue material, from the ledger. */
export function stockRows(state: ProcurementDemoState) {
  const totals = summarizeStock(state.movements);

  return demoMaterials.map((material) => {
    const stock = totalsFor(totals, material.id);
    const need = demoSevenDayNeed[material.id] ?? 0;

    return { material, ...stock, need, shortBy: Math.max(0, need - stock.available) };
  });
}

/* ---------- State transitions (demo only) ---------- */

export function addMovement(state: ProcurementDemoState, movement: Omit<StockMovementItem, "id">): ProcurementDemoState {
  return {
    ...state,
    movements: [...state.movements, { ...movement, id: `mv-new-${state.movements.length + 1}` }],
  };
}

export function nextRequestCode(state: ProcurementDemoState) {
  const highest = state.requests.reduce((max, request) => Math.max(max, Number(request.code.replace("MR-", "")) || 0), 0);

  return `MR-${String(highest + 1).padStart(4, "0")}`;
}

export function addMaterialRequest(
  state: ProcurementDemoState,
  request: Omit<MaterialRequestItem, "id" | "code">
): { state: ProcurementDemoState; id: string } {
  const code = nextRequestCode(state);
  const id = `mr-new-${code}`;

  return { state: { ...state, requests: [{ ...request, id, code }, ...state.requests] }, id };
}
