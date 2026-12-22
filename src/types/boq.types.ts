/* Data contracts for CostTrace BOQ screens (D1: BOQ, BOQItem,
   RateAnalysisLine, BudgetChange). Screens use demo data until the
   CostTrace models exist; Prisma-backed services can return these shapes. */

export const boqPhases = [
  "Excavation & Earthwork",
  "Foundation",
  "Grey Structure",
  "Finishing",
  "External Works",
] as const;

export type BoqPhase = (typeof boqPhases)[number];

export const boqUnits = ["cft", "sft", "rft", "cum", "kg", "nos", "LS"] as const;

export type BoqUnit = (typeof boqUnits)[number];

export type BoqVersionStatus = "DRAFT" | "PENDING" | "LOCKED" | "SUPERSEDED";

export type RateAnalysisLineItem = {
  id: string;
  materialName: string;
  materialUnit: string;
  consumptionPerUnit: number;
  wastagePercent: number;
  rate: number;
};

export type BoqItem = {
  id: string;
  code: string;
  phase: BoqPhase;
  description: string;
  unit: BoqUnit;
  quantity: number;
  isLumpSum: boolean;
  rateLines: RateAnalysisLineItem[];
  labourRate: number;
  otherRate: number;
  lumpSumMaterial: number;
  lumpSumLabour: number;
  lumpSumOther: number;
  // Approved budget changes on this item after the first baseline (PKR).
  budgetAdjustment?: number;
};

export type BoqVersionItem = {
  version: number;
  status: BoqVersionStatus;
  total: number;
  changeFromPrevious: number | null;
  reason: string;
  approvedByName: string | null;
  date: string;
  // Item totals that changed from the previous version.
  changes: BoqVersionChange[];
};

export type BoqVersionChange = {
  itemLabel: string;
  previousTotal: number;
  newTotal: number;
  budgetChangeCode: string;
};

/* Demo state of one project's CostTrace screens (shared across pages). */
export type CostDemoState = {
  stage: "DRAFT" | "LOCKED";
  version: number;
  items: BoqItem[];
  versions: BoqVersionItem[];
  budgetChanges: BudgetChangeItem[];
};

export type BudgetChangeStatus = "PENDING" | "APPROVED" | "REJECTED";

export type BudgetChangeItem = {
  id: string;
  code: string;
  boqItemCode: string;
  boqItemLabel: string;
  amount: number;
  reason: string;
  linkedRecord: string | null;
  requestedByName: string;
  requestedByRole: string;
  date: string;
  status: BudgetChangeStatus;
  decisionNote: string | null;
};

/* Main material catalogue used in rate analysis (demo). */
export type MaterialRateOption = {
  name: string;
  unit: string;
  latestRate: number;
  rateDate: string;
};
