/* Live budget change requests (Module 5). */

export type BudgetChangeStatus = "PENDING_PM" | "PENDING_CLIENT" | "APPROVED" | "REJECTED";

export type BudgetChangeItem = {
  id: string;
  code: string;
  itemCode: string;
  itemDescription: string;
  amount: number;
  reason: string;
  status: BudgetChangeStatus;
  requestedBy: string;
  requestedAt: string;
  pmDecidedBy: string | null;
  pmDecidedAt: string | null;
  pmNote: string | null;
  clientDecidedBy: string | null;
  clientDecidedAt: string | null;
  clientNote: string | null;
  totalBefore: number | null;
  totalAfter: number | null;
  resultVersion: number | null;
  // What the total would be if approved now, and whether it passes the limit.
  projectedTotal: number;
  overLimit: boolean;
};

export type BudgetChangeSummary = {
  baselineTotal: number;
  currentTotal: number;
  difference: number;
  percentOver: number;
  limitPercent: number;
  limitAmount: number;
  approved: BudgetChangeItem[];
};

export type ProjectBudgetChanges = {
  projectName: string;
  costLocked: boolean;
  items: { code: string; description: string; total: number }[];
  requests: BudgetChangeItem[];
  summary: BudgetChangeSummary | null;
  canRequest: boolean;
  canDecidePm: boolean;
  canDecideClient: boolean;
  isClient: boolean;
};
