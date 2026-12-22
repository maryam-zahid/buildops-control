import type {
  BoqItem,
  BoqVersionChange,
  BoqVersionItem,
  BudgetChangeItem,
  BudgetChangeStatus,
  BoqVersionStatus,
  MaterialRateOption,
} from "@/types/boq.types";

/* ========================================
   DEMO DATA: CostTrace BOQ
   Not stored anywhere. Replace these readers with Prisma-backed
   services when the CostTrace models are approved.
======================================== */

export const boqVersionStatusLabels: Record<BoqVersionStatus, string> = {
  DRAFT: "Draft",
  PENDING: "Pending approval",
  LOCKED: "Locked",
  SUPERSEDED: "Superseded",
};

export const boqVersionStatusColors: Record<BoqVersionStatus, string> = {
  DRAFT: "text-warning",
  PENDING: "text-warning",
  LOCKED: "text-success",
  SUPERSEDED: "text-muted",
};

export const budgetChangeStatusLabels: Record<BudgetChangeStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

export const budgetChangeStatusColors: Record<BudgetChangeStatus, string> = {
  PENDING: "text-warning",
  APPROVED: "text-success",
  REJECTED: "text-danger",
};

export const demoMaterialRates: MaterialRateOption[] = [
  { name: "OPC Cement", unit: "bags", latestRate: 1420, rateDate: "01 Dec 2026" },
  { name: "Sand", unit: "cft", latestRate: 95, rateDate: "01 Dec 2026" },
  { name: "Crush 3/4\"", unit: "cft", latestRate: 140, rateDate: "01 Dec 2026" },
  { name: "Steel Bars 12 mm", unit: "kg", latestRate: 275, rateDate: "01 Dec 2026" },
  { name: "Bricks", unit: "nos", latestRate: 16, rateDate: "01 Dec 2026" },
  { name: "Cement Mortar 1:5", unit: "cft", latestRate: 410, rateDate: "01 Dec 2026" },
  { name: "Bitumen", unit: "kg", latestRate: 260, rateDate: "01 Dec 2026" },
];

const line = (
  id: string,
  materialName: string,
  materialUnit: string,
  consumptionPerUnit: number,
  wastagePercent: number,
  rate: number
) => ({ id, materialName, materialUnit, consumptionPerUnit, wastagePercent, rate });

const rateItem = (
  item: Omit<BoqItem, "isLumpSum" | "lumpSumMaterial" | "lumpSumLabour" | "lumpSumOther">
): BoqItem => ({ ...item, isLumpSum: false, lumpSumMaterial: 0, lumpSumLabour: 0, lumpSumOther: 0 });

const concrete = (prefix: string) => [
  line(`${prefix}-1`, "OPC Cement", "bags", 0.22, 2, 1420),
  line(`${prefix}-2`, "Sand", "cft", 0.44, 5, 95),
  line(`${prefix}-3`, "Crush 3/4\"", "cft", 0.88, 5, 140),
];

const demoBoqItems: BoqItem[] = [
  rateItem({ id: "ex-01", code: "EX-01", phase: "Excavation & Earthwork", description: "Excavation in ordinary soil", unit: "cft", quantity: 52000, rateLines: [], labourRate: 40, otherRate: 10 }),
  rateItem({ id: "ex-02", code: "EX-02", phase: "Excavation & Earthwork", description: "Backfilling with compaction", unit: "cft", quantity: 18500, rateLines: [], labourRate: 40, otherRate: 10 }),
  rateItem({ id: "fd-01", code: "FD-01", phase: "Foundation", description: "PCC 1:4:8 under footings", unit: "cft", quantity: 2400, rateLines: [line("fd01-1", "OPC Cement", "bags", 0.1, 2, 1420), line("fd01-2", "Sand", "cft", 0.45, 5, 95), line("fd01-3", "Crush 3/4\"", "cft", 0.9, 5, 140)], labourRate: 120, otherRate: 30 }),
  rateItem({ id: "fd-02", code: "FD-02", phase: "Foundation", description: "RCC raft foundation 1:1.5:3", unit: "cft", quantity: 6800, rateLines: [...concrete("fd02"), line("fd02-4", "Steel Bars 12 mm", "kg", 2.4, 3, 275)], labourRate: 300, otherRate: 60 }),
  rateItem({ id: "rcc-01", code: "RCC-01", phase: "Grey Structure", description: "RCC columns 1:1.5:3", unit: "cft", quantity: 1850, rateLines: [...concrete("rcc01"), line("rcc01-4", "Steel Bars 12 mm", "kg", 3.2, 3, 275)], labourRate: 300, otherRate: 50 }),
  rateItem({ id: "rcc-02", code: "RCC-02", phase: "Grey Structure", description: "RCC slab 6\" thick, 1:1.5:3, per floor", unit: "cft", quantity: 3200, rateLines: [...concrete("rcc02"), line("rcc02-4", "Steel Bars 12 mm", "kg", 2.1, 3, 275)], labourRate: 280, otherRate: 50 }),
  rateItem({ id: "bw-01", code: "BW-01", phase: "Grey Structure", description: "Brick masonry 9\" in cement mortar 1:5", unit: "cft", quantity: 9400, rateLines: [line("bw01-1", "Bricks", "nos", 13.5, 5, 16), line("bw01-2", "Cement Mortar 1:5", "cft", 0.3, 5, 410)], labourRate: 120, otherRate: 10 }),
  rateItem({ id: "dp-01", code: "DP-01", phase: "Grey Structure", description: "Damp proof course with bitumen coat", unit: "sft", quantity: 4200, rateLines: [line("dp01-1", "Bitumen", "kg", 0.25, 5, 260)], labourRate: 25, otherRate: 5 }),
  rateItem({ id: "pl-02", code: "PL-02", phase: "Finishing", description: "Cement plaster 1/2\" internal", unit: "sft", quantity: 28000, rateLines: [line("pl02-1", "Cement Mortar 1:5", "cft", 0.05, 10, 410)], labourRate: 24, otherRate: 2 }),
  { id: "fn-05", code: "FN-05", phase: "Finishing", description: "Porcelain tiles 600×600 in lobbies and corridors", unit: "LS", quantity: 1, isLumpSum: true, rateLines: [], labourRate: 0, otherRate: 0, lumpSumMaterial: 1950000, lumpSumLabour: 380000, lumpSumOther: 70000 },
  { id: "fn-08", code: "FN-08", phase: "Finishing", description: "Kitchen and bathroom fittings", unit: "LS", quantity: 1, isLumpSum: true, rateLines: [], labourRate: 0, otherRate: 0, lumpSumMaterial: 4200000, lumpSumLabour: 600000, lumpSumOther: 150000 },
  rateItem({ id: "wp-01", code: "WP-01", phase: "Finishing", description: "Roof waterproofing membrane", unit: "sft", quantity: 6200, rateLines: [], labourRate: 0, otherRate: 0 }),
  rateItem({ id: "fn-11", code: "FN-11", phase: "Finishing", description: "Exterior weather-shield paint", unit: "sft", quantity: 18000, rateLines: [], labourRate: 18, otherRate: 3 }),
  { id: "ew-01", code: "EW-01", phase: "External Works", description: "Boundary wall, gate and paving", unit: "LS", quantity: 1, isLumpSum: true, rateLines: [], labourRate: 0, otherRate: 0, lumpSumMaterial: 2800000, lumpSumLabour: 900000, lumpSumOther: 200000 },
];

export function getDemoBoqItems(): BoqItem[] {
  return demoBoqItems.map((item) => ({
    ...item,
    rateLines: item.rateLines.map((rateLine) => ({ ...rateLine })),
  }));
}

export function getDemoBoqVersions(): BoqVersionItem[] {
  return [
    { version: 3, status: "PENDING", total: 92712000, changeFromPrevious: 312000, reason: "BCR-004 Extra top bars on RCC-02 (RFI-012)", approvedByName: null, date: "2026-12-21" },
    { version: 2, status: "LOCKED", total: 92400000, changeFromPrevious: 85000, reason: "BCR-002 brick rate increase; BCR-003 local lobby tiles", approvedByName: "Bilal Ahmed", date: "2026-12-08" },
    { version: 1, status: "SUPERSEDED", total: 92315000, changeFromPrevious: null, reason: "First approved baseline", approvedByName: "Bilal Ahmed", date: "2026-11-30" },
  ];
}

export function getDemoVersionChanges(): BoqVersionChange[] {
  return [
    { itemLabel: "BW-01 Brick masonry", previousTotal: 3333000, newTotal: 3478000, budgetChangeCode: "BCR-002" },
    { itemLabel: "FN-05 Lobby tiles", previousTotal: 2460000, newTotal: 2400000, budgetChangeCode: "BCR-003" },
  ];
}

export function getDemoBudgetChanges(): BudgetChangeItem[] {
  return [
    { id: "bcr-4", code: "BCR-004", boqItemCode: "RCC-02", boqItemLabel: "RCC-02 RCC slab 6\"", amount: 312000, reason: "Extra top reinforcement over beam B-14 as answered in RFI-012: about 1,050 kg steel and fixing labour.", linkedRecord: "RFI-012", requestedByName: "Usman Tariq", requestedByRole: "Site Supervisor", date: "2026-12-21", status: "PENDING", decisionNote: null },
    { id: "bcr-3", code: "BCR-003", boqItemCode: "FN-05", boqItemLabel: "FN-05 Lobby tiles", amount: -60000, reason: "Client selected local porcelain tiles instead of imported tiles.", linkedRecord: null, requestedByName: "Bilal Ahmed", requestedByRole: "Project Manager", date: "2026-12-02", status: "APPROVED", decisionNote: "Approved with client confirmation." },
    { id: "bcr-2", code: "BCR-002", boqItemCode: "BW-01", boqItemLabel: "BW-01 Brick masonry", amount: 145000, reason: "Brick rate increased from PKR 15 to PKR 16 per brick.", linkedRecord: null, requestedByName: "Bilal Ahmed", requestedByRole: "Project Manager", date: "2026-12-08", status: "APPROVED", decisionNote: "Market rate verified in Rate Log." },
    { id: "bcr-1", code: "BCR-001", boqItemCode: "EX-01", boqItemLabel: "EX-01 Excavation", amount: 90000, reason: "Extra excavation for lift pit.", linkedRecord: null, requestedByName: "Usman Tariq", requestedByRole: "Site Supervisor", date: "2026-11-25", status: "REJECTED", decisionNote: "Already covered in EX-01 quantity." },
  ];
}

/* Baseline total and version shown on the Budget Changes impact preview. */
export const demoBaseline = { version: 2, total: 92400000 } as const;
