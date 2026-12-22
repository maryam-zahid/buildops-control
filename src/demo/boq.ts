import { calculateItemCost, sumCosts } from "@/lib/boq";
import { demoMaterials, getDemoMaterial } from "@/demo/materials";

import type {
  BoqItem,
  BoqVersionChange,
  BoqVersionStatus,
  BudgetChangeItem,
  BudgetChangeStatus,
  CostDemoState,
  MaterialRateOption,
  RateAnalysisLineItem,
} from "@/types/boq.types";

/* ========================================
   DEMO DATA: CostTrace BOQ
   Every total (versions, baseline, budget changes) is calculated
   from the BOQ items with lib/boq.ts, so BOQ, Estimated Cost,
   Versions and Budget Changes always agree. Materials and rates
   come from the shared catalogue in demo/materials.ts.
   Not stored anywhere; replace with Prisma services later.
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

/* Rate-analysis material options: the shared catalogue's latest rates. */
export const demoMaterialRates: MaterialRateOption[] = demoMaterials.map((material) => ({
  name: material.name,
  unit: material.unit,
  latestRate: material.rate,
  rateDate: material.rateDate,
}));

function line(
  id: string,
  materialId: string,
  consumptionPerUnit: number,
  wastagePercent: number,
  rate?: number
): RateAnalysisLineItem {
  const material = getDemoMaterial(materialId)!;

  return {
    id,
    materialName: material.name,
    materialUnit: material.unit,
    consumptionPerUnit,
    wastagePercent,
    rate: rate ?? material.rate,
  };
}

const rateItem = (
  item: Omit<BoqItem, "isLumpSum" | "lumpSumMaterial" | "lumpSumLabour" | "lumpSumOther">
): BoqItem => ({ ...item, isLumpSum: false, lumpSumMaterial: 0, lumpSumLabour: 0, lumpSumOther: 0 });

const lumpItem = (
  id: string,
  code: string,
  phase: BoqItem["phase"],
  description: string,
  material: number,
  labour: number,
  other: number
): BoqItem => ({
  id,
  code,
  phase,
  description,
  unit: "LS",
  quantity: 1,
  isLumpSum: true,
  rateLines: [],
  labourRate: 0,
  otherRate: 0,
  lumpSumMaterial: material,
  lumpSumLabour: labour,
  lumpSumOther: other,
});

const concrete = (prefix: string) => [
  line(`${prefix}-1`, "cement", 0.22, 2),
  line(`${prefix}-2`, "sand", 0.44, 5),
  line(`${prefix}-3`, "crush", 0.88, 5),
];

/* Items of a BOQ version. Version 1 used the old brick rate and the
   imported lobby tiles; version 2 has the approved changes. */
function buildItems(version: 1 | 2, waterproofingRated: boolean): BoqItem[] {
  const brickRate = version === 1 ? getDemoMaterial("bricks")!.previousRate : undefined;

  return [
    rateItem({ id: "ex-01", code: "EX-01", phase: "Excavation & Earthwork", description: "Excavation in ordinary soil", unit: "cft", quantity: 52000, rateLines: [], labourRate: 40, otherRate: 10 }),
    rateItem({ id: "ex-02", code: "EX-02", phase: "Excavation & Earthwork", description: "Backfilling with compaction", unit: "cft", quantity: 18500, rateLines: [], labourRate: 40, otherRate: 10 }),
    rateItem({ id: "fd-01", code: "FD-01", phase: "Foundation", description: "PCC 1:4:8 under footings", unit: "cft", quantity: 2400, rateLines: [line("fd01-1", "cement", 0.1, 2), line("fd01-2", "sand", 0.45, 5), line("fd01-3", "crush", 0.9, 5)], labourRate: 120, otherRate: 30 }),
    rateItem({ id: "fd-02", code: "FD-02", phase: "Foundation", description: "RCC raft foundation 1:1.5:3", unit: "cft", quantity: 6800, rateLines: [...concrete("fd02"), line("fd02-4", "steel-16", 2.4, 3)], labourRate: 300, otherRate: 60 }),
    rateItem({ id: "rcc-01", code: "RCC-01", phase: "Grey Structure", description: "RCC columns 1:1.5:3", unit: "cft", quantity: 1850, rateLines: [...concrete("rcc01"), line("rcc01-4", "steel-16", 3.2, 3)], labourRate: 300, otherRate: 50 }),
    rateItem({ id: "rcc-02", code: "RCC-02", phase: "Grey Structure", description: "RCC slab 6\" thick, 1:1.5:3, per floor", unit: "cft", quantity: 3200, rateLines: [...concrete("rcc02"), line("rcc02-4", "steel-12", 2.1, 3)], labourRate: 280, otherRate: 50 }),
    rateItem({ id: "bw-01", code: "BW-01", phase: "Grey Structure", description: "Brick masonry 9\" in cement mortar 1:5", unit: "cft", quantity: 9400, rateLines: [line("bw01-1", "bricks", 13.5, 5, brickRate), line("bw01-2", "cement", 0.09, 2), line("bw01-3", "sand", 0.3, 5)], labourRate: 120, otherRate: 10 }),
    rateItem({ id: "dp-01", code: "DP-01", phase: "Grey Structure", description: "Damp proof course with bitumen coat", unit: "sft", quantity: 4200, rateLines: [line("dp01-1", "bitumen", 0.25, 5)], labourRate: 25, otherRate: 5 }),
    rateItem({ id: "pl-02", code: "PL-02", phase: "Finishing", description: "Cement plaster 1/2\" internal, 1:4", unit: "sft", quantity: 28000, rateLines: [line("pl02-1", "cement", 0.02, 5), line("pl02-2", "sand", 0.06, 5)], labourRate: 24, otherRate: 2 }),
    rateItem({ id: "wp-01", code: "WP-01", phase: "Finishing", description: "Roof waterproofing with bitumen membrane", unit: "sft", quantity: 6200, rateLines: waterproofingRated ? [line("wp01-1", "bitumen", 0.3, 5)] : [], labourRate: waterproofingRated ? 12 : 0, otherRate: waterproofingRated ? 2 : 0 }),
    version === 1
      ? lumpItem("fn-05", "FN-05", "Finishing", "Porcelain tiles 600×600 in lobbies and corridors", 2010000, 380000, 70000)
      : lumpItem("fn-05", "FN-05", "Finishing", "Porcelain tiles 600×600 in lobbies and corridors", 1950000, 380000, 70000),
    lumpItem("fn-08", "FN-08", "Finishing", "Kitchen and bathroom fittings", 4200000, 600000, 150000),
    rateItem({ id: "fn-11", code: "FN-11", phase: "Finishing", description: "Exterior weather-shield paint", unit: "sft", quantity: 18000, rateLines: [], labourRate: 18, otherRate: 3 }),
    lumpItem("ew-01", "EW-01", "External Works", "Boundary wall, gate and paving", 2800000, 900000, 200000),
  ];
}

export function boqTotal(items: readonly BoqItem[]) {
  return sumCosts(items.map(calculateItemCost)).total;
}

export function itemTotal(item: BoqItem) {
  return calculateItemCost(item).total;
}

export function itemLabel(item: Pick<BoqItem, "code" | "description">) {
  return `${item.code} ${item.description}`;
}

/* Item totals that differ between two versions. */
export function diffVersions(
  previous: readonly BoqItem[],
  next: readonly BoqItem[],
  codes: Record<string, string>
): BoqVersionChange[] {
  return next
    .map((item) => {
      const before = previous.find((candidate) => candidate.id === item.id);
      const previousTotal = before ? itemTotal(before) : 0;

      return {
        itemLabel: itemLabel(item),
        previousTotal,
        newTotal: itemTotal(item),
        budgetChangeCode: codes[item.code] ?? "—",
      };
    })
    .filter((change) => change.previousTotal !== change.newTotal);
}

/* Locked baseline (version 2) with history and one pending change. */
export function createLockedCostState(): CostDemoState {
  const v1 = buildItems(1, true);
  const v2 = buildItems(2, true);
  const v1Total = boqTotal(v1);
  const v2Total = boqTotal(v2);

  const brickChange =
    itemTotal(v2.find((item) => item.code === "BW-01")!) -
    itemTotal(v1.find((item) => item.code === "BW-01")!);
  const tileChange =
    itemTotal(v2.find((item) => item.code === "FN-05")!) -
    itemTotal(v1.find((item) => item.code === "FN-05")!);

  const budgetChanges: BudgetChangeItem[] = [
    { id: "bcr-4", code: "BCR-004", boqItemCode: "RCC-02", boqItemLabel: "RCC-02 RCC slab 6\"", amount: 312000, reason: "Extra top reinforcement over beam B-14 as answered in RFI-012: about 1,050 kg steel and fixing labour.", linkedRecord: "RFI-012", requestedByName: "Usman Tariq", requestedByRole: "Site Supervisor", date: "2026-12-21", status: "PENDING", decisionNote: null },
    { id: "bcr-3", code: "BCR-003", boqItemCode: "FN-05", boqItemLabel: "FN-05 Lobby tiles", amount: tileChange, reason: "Client selected local porcelain tiles instead of imported tiles.", linkedRecord: null, requestedByName: "Bilal Ahmed", requestedByRole: "Project Manager", date: "2026-12-06", status: "APPROVED", decisionNote: "Approved with client confirmation." },
    { id: "bcr-2", code: "BCR-002", boqItemCode: "BW-01", boqItemLabel: "BW-01 Brick masonry", amount: brickChange, reason: "Brick rate increased from PKR 15 to PKR 16 per brick (Rate Log, 08 Dec).", linkedRecord: null, requestedByName: "Bilal Ahmed", requestedByRole: "Project Manager", date: "2026-12-08", status: "APPROVED", decisionNote: "Market rate verified in Rate Log." },
    { id: "bcr-1", code: "BCR-001", boqItemCode: "EX-01", boqItemLabel: "EX-01 Excavation", amount: 90000, reason: "Extra excavation for lift pit.", linkedRecord: null, requestedByName: "Usman Tariq", requestedByRole: "Site Supervisor", date: "2026-11-25", status: "REJECTED", decisionNote: "Already covered in the EX-01 quantity." },
  ];

  return {
    stage: "LOCKED",
    version: 2,
    items: v2,
    versions: [
      {
        version: 2,
        status: "LOCKED",
        total: v2Total,
        changeFromPrevious: v2Total - v1Total,
        reason: "BCR-002 brick rate increase; BCR-003 local lobby tiles",
        approvedByName: "Bilal Ahmed",
        date: "2026-12-08",
        changes: diffVersions(v1, v2, { "BW-01": "BCR-002", "FN-05": "BCR-003" }),
      },
      {
        version: 1,
        status: "SUPERSEDED",
        total: v1Total,
        changeFromPrevious: null,
        reason: "First approved baseline",
        approvedByName: "Bilal Ahmed",
        date: "2026-11-30",
        changes: [],
      },
    ],
    budgetChanges,
  };
}

/* The BOQ before its first approval: version 1 draft, one item without a rate. */
export function createDraftCostState(): CostDemoState {
  return {
    stage: "DRAFT",
    version: 1,
    items: buildItems(1, false),
    versions: [],
    budgetChanges: [],
  };
}
