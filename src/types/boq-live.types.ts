/* Live BOQ data returned by the services (Module 5). */

export type BoqStatus = "DRAFT" | "SUBMITTED" | "LOCKED" | "ARCHIVED";

export type LiveRateLine = {
  id: string;
  materialId: string;
  materialName: string;
  materialUnit: string;
  consumptionPerUnit: number;
  wastagePercent: number;
  rate: number;
  lineCost: number;
};

export type LiveBoqItem = {
  id: string;
  code: string;
  phase: string;
  description: string;
  unit: string;
  quantity: number;
  isLumpSum: boolean;
  labourRate: number;
  otherRate: number;
  lumpSumMaterial: number;
  lumpSumLabour: number;
  lumpSumOther: number;
  adjustment: number;
  taskId: string | null;
  taskName: string | null;
  rateLines: LiveRateLine[];
  missingRate: boolean;
  materialPerUnit: number;
  materialCost: number;
  labourCost: number;
  otherCost: number;
  total: number;
};

export type BoqTotals = { material: number; labour: number; other: number; adjustment: number; total: number };

export type BoqVersionSummary = {
  id: string;
  versionNumber: number;
  status: BoqStatus;
  total: number;
  createdAt: string;
  submittedAt: string | null;
  submittedBy: string | null;
  decidedAt: string | null;
  decidedBy: string | null;
  decisionNote: string | null;
  changeCode: string | null;
};

export type ProjectBoq = {
  project: {
    id: string;
    name: string;
    status: string;
    coveredArea: number;
    clientName: string | null;
    scheduleApproved: boolean;
  };
  versions: BoqVersionSummary[];
  current: (BoqVersionSummary & { items: LiveBoqItem[]; totals: BoqTotals }) | null;
  // Client-approved first version (cost baseline) total, if locked.
  baselineTotal: number | null;
  costLocked: boolean;
  canEdit: boolean;
  canDecide: boolean;
  isClient: boolean;
};
