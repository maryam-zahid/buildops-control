import { rateChangePercent, summarizeStock, totalsFor } from "@/lib/stock";
import {
  canPurchaseOrder,
  linesTotal,
  matchInvoice,
  nextCode,
  paidAmount,
  paymentStatus,
  statusAfterReceipts,
  type MatchResult,
} from "@/lib/purchasing";
import { demoMaterials, getDemoMaterial } from "@/demo/materials";

import type {
  EquipmentItem,
  EquipmentStatus,
  GoodsReceiptItem,
  MaterialRequestItem,
  MaterialRequestStatus,
  PaymentItem,
  PaymentMethod,
  ProcurementDemoState,
  PurchaseOrderItem,
  PurchaseOrderStatus,
  RateLogEntry,
  StockMovementItem,
  SupplierInvoiceItem,
  SupplierInvoiceStatus,
  SupplierItem,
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
    // Steel 12 mm: 1,000 + 6,500 + 1,000 − 6,300 + 50 − 100 = 2,150 kg
    mv("steel-12", "OPENING", 1000, "2026-12-01"),
    mv("steel-12", "RECEIVED", 6500, "2026-12-12", { reference: "GRN-0010 · PO-0010" }),
    mv("steel-12", "ISSUED", 6300, "2026-12-17", { taskName: "Slab casting – 2nd floor" }),
    mv("steel-12", "RETURNED", 50, "2026-12-18", { taskName: "Slab casting – 2nd floor", note: "Offcuts returned" }),
    mv("steel-12", "WASTED", 100, "2026-12-18", { note: "Rusted bars rejected on site" }),
    mv("steel-12", "RECEIVED", 1000, "2026-12-21", { reference: "GRN-0013 · PO-0016" }),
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

/* ---------- Labels ---------- */

export const purchaseOrderStatusLabels: Record<PurchaseOrderStatus, string> = {
  DRAFT: "Draft",
  ISSUED: "Issued",
  PARTIALLY_RECEIVED: "Partially received",
  RECEIVED: "Received",
  CANCELLED: "Cancelled",
};

export const purchaseOrderStatusColors: Record<PurchaseOrderStatus, string> = {
  DRAFT: "text-muted",
  ISSUED: "text-info",
  PARTIALLY_RECEIVED: "text-warning",
  RECEIVED: "text-success",
  CANCELLED: "text-danger",
};

export const equipmentStatusLabels: Record<EquipmentStatus, string> = {
  AVAILABLE: "Available",
  IN_USE: "In use",
  UNDER_REPAIR: "Under repair",
};

export const equipmentStatusColors: Record<EquipmentStatus, string> = {
  AVAILABLE: "text-success",
  IN_USE: "text-info",
  UNDER_REPAIR: "text-danger",
};

export const supplierInvoiceStatusLabels: Record<SupplierInvoiceStatus, string> = {
  RECORDED: "Recorded",
  APPROVED: "Approved for payment",
  REJECTED: "Rejected",
  VOID: "Void",
};

export const matchResultLabels: Record<MatchResult, string> = {
  MATCHED: "Matched",
  QUANTITY_MISMATCH: "Quantity mismatch",
  RATE_MISMATCH: "Rate mismatch",
  NOT_ON_PO: "Not on PO",
};

export const matchResultColors: Record<MatchResult, string> = {
  MATCHED: "text-success",
  QUANTITY_MISMATCH: "text-danger",
  RATE_MISMATCH: "text-danger",
  NOT_ON_PO: "text-danger",
};

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  BANK_TRANSFER: "Bank transfer",
  CHEQUE: "Cheque",
  CASH: "Cash",
};

/* ---------- Fixtures ---------- */

function initialSuppliers(): SupplierItem[] {
  return [
    { id: "sup-alnoor", name: "Al-Noor Cement Traders", category: "Cement", city: "Rawalpindi", contactName: "Tariq Mehmood", phone: "0300-5551201", materialIds: ["cement"], isActive: true },
    { id: "sup-bismillah", name: "Bismillah Steel Mills", category: "Steel", city: "Islamabad (I-9)", contactName: "Naveed Akhtar", phone: "0321-5552210", materialIds: ["steel-12", "steel-16"], isActive: true },
    { id: "sup-rawal", name: "Rawal Bricks Co.", category: "Bricks", city: "Rawat", contactName: "Shahid Iqbal", phone: "0333-5553304", materialIds: ["bricks"], isActive: true },
    { id: "sup-potohar", name: "Potohar Aggregates", category: "Aggregates", city: "Taxila", contactName: "Zafar Hussain", phone: "0345-5554412", materialIds: ["sand", "crush"], isActive: true },
    { id: "sup-capital", name: "Capital Waterproofing", category: "Waterproofing", city: "Islamabad (G-11)", contactName: "Imran Butt", phone: "0312-5555520", materialIds: ["bitumen"], isActive: true },
    { id: "sup-margalla", name: "Margalla Building Store", category: "General", city: "Islamabad (F-8)", contactName: "Kamran Ali", phone: "0301-5556631", materialIds: ["cement", "sand"], isActive: false },
  ];
}

/* Rate history; the latest entry of each material equals the catalogue rate. */
function initialRates(): RateLogEntry[] {
  const rows: [string, number, string, string | null][] = [
    ["cement", 1380, "2026-10-20", "sup-alnoor"], ["cement", 1400, "2026-11-10", "sup-alnoor"], ["cement", 1420, "2026-12-01", "sup-alnoor"],
    ["sand", 92, "2026-10-20", "sup-potohar"], ["sand", 95, "2026-11-15", "sup-potohar"], ["sand", 95, "2026-12-01", "sup-potohar"],
    ["crush", 135, "2026-10-20", "sup-potohar"], ["crush", 138, "2026-11-15", "sup-potohar"], ["crush", 140, "2026-12-01", "sup-potohar"],
    ["steel-12", 260, "2026-10-20", "sup-bismillah"], ["steel-12", 268, "2026-11-12", "sup-bismillah"], ["steel-12", 275, "2026-12-01", "sup-bismillah"],
    ["steel-16", 258, "2026-10-20", "sup-bismillah"], ["steel-16", 266, "2026-11-12", "sup-bismillah"], ["steel-16", 272, "2026-12-01", "sup-bismillah"],
    ["bricks", 14, "2026-10-20", "sup-rawal"], ["bricks", 15, "2026-11-05", "sup-rawal"], ["bricks", 16, "2026-12-08", "sup-rawal"],
    ["bitumen", 250, "2026-10-20", "sup-capital"], ["bitumen", 255, "2026-11-18", "sup-capital"], ["bitumen", 260, "2026-12-01", "sup-capital"],
  ];

  return rows.map(([materialId, rate, date, supplierId], index) => ({
    id: `rate-${index + 1}`,
    materialId,
    rate,
    date,
    supplierId,
    source: "Supplier quotation",
    note: null,
    recordedByName: officer,
  }));
}

function initialPurchaseOrders(): PurchaseOrderItem[] {
  const po = (
    code: string,
    supplierId: string,
    orderDate: string,
    expectedOn: string,
    status: PurchaseOrderStatus,
    lines: PurchaseOrderItem["lines"],
    extra: Partial<PurchaseOrderItem> = {}
  ): PurchaseOrderItem => ({
    id: code.toLowerCase(),
    code,
    supplierId,
    mrCode: null,
    orderDate,
    expectedOn,
    status,
    lines,
    note: null,
    createdByName: officer,
    issuedOn: status === "DRAFT" ? null : orderDate,
    cancelledOn: null,
    cancelReason: null,
    ...extra,
  });

  return [
    po("PO-0018", "sup-potohar", "2026-12-21", "2026-12-29", "ISSUED", [{ materialId: "crush", quantity: 1500, rate: 140 }, { materialId: "sand", quantity: 1000, rate: 95 }]),
    po("PO-0017", "sup-rawal", "2026-12-20", "2026-12-27", "ISSUED", [{ materialId: "bricks", quantity: 20000, rate: 16 }]),
    po("PO-0016", "sup-bismillah", "2026-12-13", "2026-12-21", "PARTIALLY_RECEIVED", [{ materialId: "steel-12", quantity: 3000, rate: 275 }, { materialId: "steel-16", quantity: 1000, rate: 272 }], { mrCode: "MR-0030" }),
    po("PO-0015", "sup-rawal", "2026-12-10", "2026-12-15", "CANCELLED", [{ materialId: "bricks", quantity: 10000, rate: 16 }], { cancelledOn: "2026-12-12", cancelReason: "Supplier could not deliver before 15 Dec; reordered on PO-0017." }),
    po("PO-0014", "sup-alnoor", "2026-12-14", "2026-12-20", "ISSUED", [{ materialId: "cement", quantity: 500, rate: 1420 }]),
    po("PO-0012", "sup-alnoor", "2026-12-12", "2026-12-18", "RECEIVED", [{ materialId: "cement", quantity: 400, rate: 1420 }]),
    po("PO-0011", "sup-capital", "2026-12-03", "2026-12-11", "RECEIVED", [{ materialId: "bitumen", quantity: 400, rate: 260 }]),
    po("PO-0010", "sup-bismillah", "2026-11-29", "2026-12-12", "RECEIVED", [{ materialId: "steel-12", quantity: 6500, rate: 268 }, { materialId: "steel-16", quantity: 4000, rate: 266 }]),
    po("PO-0009", "sup-alnoor", "2026-11-28", "2026-12-10", "RECEIVED", [{ materialId: "cement", quantity: 800, rate: 1400 }]),
    po("PO-0008", "sup-potohar", "2026-12-02", "2026-12-09", "RECEIVED", [{ materialId: "sand", quantity: 2400, rate: 95 }, { materialId: "crush", quantity: 1800, rate: 140 }]),
    po("PO-0007", "sup-rawal", "2026-11-30", "2026-12-05", "RECEIVED", [{ materialId: "bricks", quantity: 40000, rate: 15 }]),
  ];
}

/* Receipts; every accepted quantity is also a RECEIVED stock movement. */
function initialReceipts(): GoodsReceiptItem[] {
  const grn = (code: string, poCode: string, date: string, lines: GoodsReceiptItem["lines"], vehicleNo: string | null = null): GoodsReceiptItem => ({
    id: code.toLowerCase(),
    code,
    poCode,
    date,
    receivedByName: officer,
    vehicleNo,
    lines,
  });
  const ok = (materialId: string, accepted: number) => ({ materialId, accepted, rejected: 0, rejectReason: null });

  return [
    grn("GRN-0013", "PO-0016", "2026-12-21", [ok("steel-12", 1000)], "RIK-4471"),
    grn("GRN-0012", "PO-0011", "2026-12-11", [ok("bitumen", 400)]),
    grn("GRN-0011", "PO-0012", "2026-12-18", [ok("cement", 400)], "LES-2290"),
    grn("GRN-0010", "PO-0010", "2026-12-12", [ok("steel-12", 6500), ok("steel-16", 4000)], "RIK-4410"),
    grn("GRN-0009", "PO-0009", "2026-12-10", [ok("cement", 800)], "LES-2214"),
    grn("GRN-0008", "PO-0008", "2026-12-09", [ok("sand", 2400), ok("crush", 1800)]),
    grn("GRN-0007", "PO-0007", "2026-12-05", [ok("bricks", 40000)]),
  ];
}

function initialEquipment(): EquipmentItem[] {
  const eq = (id: string, code: string, name: string, ownership: EquipmentItem["ownership"], status: EquipmentStatus, extra: Partial<EquipmentItem> = {}): EquipmentItem => ({
    id,
    code,
    name,
    ownership,
    dailyRent: ownership === "RENTED" ? 3500 : null,
    status,
    allocations: [],
    repairNote: null,
    history: [{ date: "2026-12-01", text: "Added to the register" }],
    ...extra,
  });

  return [
    eq("eq-cm01", "CM-01", "Concrete mixer 10/7", "OWNED", "IN_USE", { allocations: [{ taskName: "Slab casting – 2nd floor", from: "2026-12-20", to: "2026-12-26", releasedOn: null }] }),
    eq("eq-cm02", "CM-02", "Concrete mixer 10/7", "OWNED", "UNDER_REPAIR", { repairNote: "Gearbox failure reported by Usman Tariq on 20 Dec.", history: [{ date: "2026-12-20", text: "Breakdown: gearbox failure (site issue)" }, { date: "2026-12-01", text: "Added to the register" }] }),
    eq("eq-vb03", "VB-03", "Needle vibrator", "OWNED", "IN_USE", { allocations: [{ taskName: "Slab casting – 2nd floor", from: "2026-12-20", to: "2026-12-26", releasedOn: null }] }),
    eq("eq-dw01", "DW-01", "Dewatering pump 3\"", "OWNED", "AVAILABLE", { allocations: [{ taskName: "Excavation – basement", from: "2026-12-12", to: "2026-12-14", releasedOn: "2026-12-14" }] }),
    eq("eq-bh01", "BH-01", "Bar bending machine", "OWNED", "AVAILABLE"),
    eq("eq-th01", "TH-01", "Tower hoist 1 ton", "RENTED", "IN_USE", { dailyRent: 6000, allocations: [{ taskName: "Column casting – 3rd floor", from: "2026-12-22", to: "2027-01-05", releasedOn: null }] }),
    eq("eq-sca", "SC-A", "Steel scaffolding set (200 sqm)", "RENTED", "IN_USE", { dailyRent: 2500, allocations: [{ taskName: "Brick masonry – 1st floor", from: "2026-12-15", to: "2026-12-30", releasedOn: null }] }),
  ];
}

function initialInvoices(): SupplierInvoiceItem[] {
  const si = (code: string, no: string, poCode: string, date: string, dueOn: string, status: SupplierInvoiceStatus, lines: SupplierInvoiceItem["lines"], extra: Partial<SupplierInvoiceItem> = {}): SupplierInvoiceItem => ({
    id: code.toLowerCase(),
    code,
    supplierInvoiceNo: no,
    poCode,
    date,
    dueOn,
    status,
    lines,
    recordedByName: officer,
    decidedByName: status === "APPROVED" || status === "REJECTED" ? "Bilal Ahmed" : null,
    decisionNote: null,
    voidReason: null,
    ...extra,
  });

  return [
    si("SI-0008", "INV-0931", "PO-0011", "2026-12-19", "2027-01-03", "RECORDED", [{ materialId: "bitumen", quantity: 400, rate: 260 }]),
    si("SI-0007", "INV-5521", "PO-0016", "2026-12-21", "2027-01-05", "RECORDED", [{ materialId: "steel-12", quantity: 1200, rate: 275 }]),
    si("SI-0006", "INV-5502", "PO-0012", "2026-12-19", "2027-01-02", "RECORDED", [{ materialId: "cement", quantity: 400, rate: 1420 }]),
    si("SI-0005", "INV-5499", "PO-0010", "2026-12-14", "2026-12-28", "VOID", [{ materialId: "steel-12", quantity: 6500, rate: 268 }], { voidReason: "Duplicate of INV-5480 sent again by email." }),
    si("SI-0004", "INV-5480", "PO-0010", "2026-12-13", "2026-12-28", "APPROVED", [{ materialId: "steel-12", quantity: 6500, rate: 268 }, { materialId: "steel-16", quantity: 4000, rate: 266 }]),
    si("SI-0003", "INV-5390", "PO-0009", "2026-12-11", "2026-12-26", "APPROVED", [{ materialId: "cement", quantity: 800, rate: 1400 }]),
    si("SI-0002", "INV-4502", "PO-0008", "2026-12-10", "2026-12-25", "APPROVED", [{ materialId: "sand", quantity: 2400, rate: 95 }, { materialId: "crush", quantity: 1800, rate: 140 }]),
    si("SI-0001", "INV-4410", "PO-0007", "2026-12-06", "2026-12-21", "APPROVED", [{ materialId: "bricks", quantity: 40000, rate: 15 }]),
  ];
}

function initialPayments(): PaymentItem[] {
  return [
    { id: "pay-3", code: "PAY-0003", invoiceCode: "SI-0003", amount: 700000, date: "2026-12-18", method: "BANK_TRANSFER", reference: "HBL-IBFT-77410", recordedByName: officer },
    { id: "pay-2", code: "PAY-0002", invoiceCode: "SI-0002", amount: 480000, date: "2026-12-15", method: "BANK_TRANSFER", reference: "HBL-IBFT-77102", recordedByName: officer },
    { id: "pay-1", code: "PAY-0001", invoiceCode: "SI-0001", amount: 600000, date: "2026-12-10", method: "CHEQUE", reference: "Cheque 004512", recordedByName: officer },
  ];
}

export function createProcurementState(): ProcurementDemoState {
  return {
    movements: initialMovements(),
    requests: initialRequests(),
    suppliers: initialSuppliers(),
    rates: initialRates(),
    purchaseOrders: initialPurchaseOrders(),
    receipts: initialReceipts(),
    equipment: initialEquipment(),
    invoices: initialInvoices(),
    payments: initialPayments(),
  };
}

/* ---------- Selectors ---------- */

export function getSupplier(state: ProcurementDemoState, id: string) {
  return state.suppliers.find((supplier) => supplier.id === id);
}

export function getPurchaseOrder(state: ProcurementDemoState, code: string) {
  return state.purchaseOrders.find((order) => order.code === code || order.id === code);
}

export function receiptsFor(state: ProcurementDemoState, poCode: string) {
  return state.receipts.filter((receipt) => receipt.poCode === poCode);
}

export function purchaseOrderTotal(order: PurchaseOrderItem) {
  return linesTotal(order.lines);
}

/* Open orders still waiting for goods (issued or partly received). */
export function openPurchaseOrders(state: ProcurementDemoState) {
  return state.purchaseOrders.filter((order) => order.status === "ISSUED" || order.status === "PARTIALLY_RECEIVED");
}

/* Committed = every order that is not a draft and not cancelled. */
export function committedOrders(state: ProcurementDemoState) {
  return state.purchaseOrders.filter((order) => order.status !== "DRAFT" && order.status !== "CANCELLED");
}

/* Rate entries of one material, oldest first. */
export function rateHistory(state: ProcurementDemoState, materialId: string) {
  return state.rates
    .filter((entry) => entry.materialId === materialId)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

export function latestRate(state: ProcurementDemoState, materialId: string) {
  const history = rateHistory(state, materialId);

  return history[history.length - 1]?.rate ?? getDemoMaterial(materialId)?.rate ?? 0;
}

/* Latest and previous rate of every material, for rate alerts. */
export function rateAlerts(state: ProcurementDemoState) {
  return demoMaterials.map((material) => {
    const history = rateHistory(state, material.id);
    const latest = history[history.length - 1];
    const previous = history[history.length - 2];

    return {
      material,
      latest: latest?.rate ?? material.rate,
      previous: previous?.rate ?? latest?.rate ?? material.rate,
      date: latest?.date ?? null,
      change: rateChangePercent(previous?.rate ?? 0, latest?.rate ?? 0),
    };
  });
}

/* Invoice with its total, match result, payments and balance. */
export function invoiceSummary(state: ProcurementDemoState, invoice: SupplierInvoiceItem) {
  const order = getPurchaseOrder(state, invoice.poCode);
  const earlier = state.invoices.filter(
    (other) =>
      other.poCode === invoice.poCode &&
      other.id !== invoice.id &&
      other.status !== "VOID" &&
      other.status !== "REJECTED" &&
      other.date <= invoice.date &&
      other.code < invoice.code
  );
  const match = matchInvoice(order?.lines ?? [], receiptsFor(state, invoice.poCode), invoice.lines, earlier);
  const total = linesTotal(invoice.lines);
  const paid = paidAmount(state.payments, invoice.code);

  return {
    invoice,
    order,
    supplier: order ? getSupplier(state, order.supplierId) : undefined,
    match,
    total,
    paid,
    balance: Math.max(0, total - paid),
    payment: paymentStatus(total, paid),
  };
}

export function invoiceSummaries(state: ProcurementDemoState) {
  return state.invoices.map((invoice) => invoiceSummary(state, invoice));
}

/* ---------- Transitions for R4–R8, K3, K4 (demo only) ---------- */

export function createPurchaseOrder(
  state: ProcurementDemoState,
  order: Omit<PurchaseOrderItem, "id" | "code" | "status" | "issuedOn" | "cancelledOn" | "cancelReason">
): { state: ProcurementDemoState; code: string } {
  const code = nextCode("PO", state.purchaseOrders.map((item) => item.code));
  const created: PurchaseOrderItem = { ...order, id: code.toLowerCase(), code, status: "DRAFT", issuedOn: null, cancelledOn: null, cancelReason: null };

  return {
    code,
    state: {
      ...state,
      purchaseOrders: [created, ...state.purchaseOrders],
      requests: state.requests.map((request) =>
        request.code === order.mrCode ? { ...request, status: "ORDERED", poCode: code } : request
      ),
    },
  };
}

export function issuePurchaseOrder(state: ProcurementDemoState, code: string, date: string): ProcurementDemoState {
  return {
    ...state,
    purchaseOrders: state.purchaseOrders.map((order) =>
      order.code === code && canPurchaseOrder(order.status, "ISSUE") ? { ...order, status: "ISSUED", issuedOn: date } : order
    ),
  };
}

/* Cancelling a PO made from a request puts the request back to Approved. */
export function cancelPurchaseOrder(state: ProcurementDemoState, code: string, reason: string, date: string): ProcurementDemoState {
  const order = getPurchaseOrder(state, code);

  if (!order || !canPurchaseOrder(order.status, "CANCEL")) {
    return state;
  }

  return {
    ...state,
    purchaseOrders: state.purchaseOrders.map((item) =>
      item.code === code ? { ...item, status: "CANCELLED", cancelledOn: date, cancelReason: reason } : item
    ),
    requests: state.requests.map((request) =>
      request.poCode === code ? { ...request, status: "APPROVED", poCode: null } : request
    ),
  };
}

/* A receipt updates the PO status and adds RECEIVED movements to the stock ledger. */
export function recordGoodsReceipt(
  state: ProcurementDemoState,
  receipt: Omit<GoodsReceiptItem, "id" | "code">
): { state: ProcurementDemoState; code: string } {
  const code = nextCode("GRN", state.receipts.map((item) => item.code));
  const created: GoodsReceiptItem = { ...receipt, id: code.toLowerCase(), code };
  const receipts = [created, ...state.receipts];
  const order = getPurchaseOrder(state, receipt.poCode);
  const movements = receipt.lines
    .filter((line) => line.accepted > 0)
    .map((line, index) => ({
      id: `mv-${code}-${index}`,
      materialId: line.materialId,
      type: "RECEIVED" as const,
      quantity: line.accepted,
      date: receipt.date,
      taskName: null,
      reference: `${code} · ${receipt.poCode}`,
      note: line.rejected > 0 ? `${line.rejected} rejected: ${line.rejectReason}` : null,
      byName: receipt.receivedByName,
    }));

  return {
    code,
    state: {
      ...state,
      receipts,
      movements: [...state.movements, ...movements],
      purchaseOrders: state.purchaseOrders.map((item) =>
        item.code === receipt.poCode && order
          ? { ...item, status: statusAfterReceipts(item.lines, receipts.filter((r) => r.poCode === item.code)) }
          : item
      ),
    },
  };
}

export function saveSupplier(state: ProcurementDemoState, supplier: SupplierItem): ProcurementDemoState {
  const exists = state.suppliers.some((item) => item.id === supplier.id);

  return {
    ...state,
    suppliers: exists ? state.suppliers.map((item) => (item.id === supplier.id ? supplier : item)) : [...state.suppliers, supplier],
  };
}

export function addRate(state: ProcurementDemoState, entry: Omit<RateLogEntry, "id">): ProcurementDemoState {
  return { ...state, rates: [...state.rates, { ...entry, id: `rate-new-${state.rates.length + 1}` }] };
}

export function updateEquipment(state: ProcurementDemoState, id: string, change: (item: EquipmentItem) => EquipmentItem): ProcurementDemoState {
  return { ...state, equipment: state.equipment.map((item) => (item.id === id ? change(item) : item)) };
}

export function addEquipment(state: ProcurementDemoState, item: EquipmentItem): ProcurementDemoState {
  return { ...state, equipment: [...state.equipment, item] };
}

export function recordSupplierInvoice(
  state: ProcurementDemoState,
  invoice: Omit<SupplierInvoiceItem, "id" | "code">
): { state: ProcurementDemoState; code: string } {
  const code = nextCode("SI", state.invoices.map((item) => item.code));

  return { code, state: { ...state, invoices: [{ ...invoice, id: code.toLowerCase(), code }, ...state.invoices] } };
}

export function updateInvoice(state: ProcurementDemoState, code: string, change: Partial<SupplierInvoiceItem>): ProcurementDemoState {
  return { ...state, invoices: state.invoices.map((item) => (item.code === code ? { ...item, ...change } : item)) };
}

export function recordPayment(state: ProcurementDemoState, payment: Omit<PaymentItem, "id" | "code">): { state: ProcurementDemoState; code: string } {
  const code = nextCode("PAY", state.payments.map((item) => item.code));

  return { code, state: { ...state, payments: [{ ...payment, id: code.toLowerCase(), code }, ...state.payments] } };
}

/* Material request decision from Approvals (P9). */
export function decideMaterialRequest(
  state: ProcurementDemoState,
  id: string,
  status: "APPROVED" | "REJECTED",
  note: string,
  decider: string,
  date: string
): ProcurementDemoState {
  return {
    ...state,
    requests: state.requests.map((request) =>
      request.id === id && request.status === "PENDING_APPROVAL"
        ? { ...request, status, decidedByName: decider, decidedAt: date, decisionNote: note || null }
        : request
    ),
  };
}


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
