import { boqTotal, diffVersions, itemTotal } from "@/demo/boq";

import type { BoqItem, BudgetChangeItem, CostDemoState } from "@/types/boq.types";

/* ========================================
   DEMO STATE TRANSITIONS: CostTrace
   Pure functions used by the shared demo provider. They mirror
   the D1 rules: edit only while DRAFT; locking creates the first
   baseline; an approved budget change creates the next version.
======================================== */

export function saveBoqItem(state: CostDemoState, item: BoqItem): CostDemoState {
  if (state.stage !== "DRAFT") {
    return state;
  }

  const exists = state.items.some((current) => current.id === item.id);

  return {
    ...state,
    items: exists
      ? state.items.map((current) => (current.id === item.id ? item : current))
      : [...state.items, item],
  };
}

export function lockBoq(state: CostDemoState, approvedByName: string, date: string): CostDemoState {
  if (state.stage !== "DRAFT") {
    return state;
  }

  return {
    ...state,
    stage: "LOCKED",
    versions: [
      {
        version: state.version,
        status: "LOCKED",
        total: boqTotal(state.items),
        changeFromPrevious: null,
        reason: "First approved baseline",
        approvedByName,
        date,
        changes: [],
      },
      ...state.versions,
    ],
  };
}

export function addBudgetChange(state: CostDemoState, change: BudgetChangeItem): CostDemoState {
  if (state.stage !== "LOCKED") {
    return state;
  }

  return { ...state, budgetChanges: [change, ...state.budgetChanges] };
}

export function nextBudgetChangeCode(state: CostDemoState) {
  const highest = state.budgetChanges.reduce((max, change) => {
    const number = Number(change.code.replace("BCR-", ""));
    return Number.isFinite(number) ? Math.max(max, number) : max;
  }, 0);

  return `BCR-${String(highest + 1).padStart(3, "0")}`;
}

export function decideBudgetChange(
  state: CostDemoState,
  changeId: string,
  status: "APPROVED" | "REJECTED",
  note: string | null,
  deciderName: string,
  date: string
): CostDemoState {
  const change = state.budgetChanges.find((candidate) => candidate.id === changeId);

  if (!change || change.status !== "PENDING") {
    return state;
  }

  const budgetChanges = state.budgetChanges.map((candidate) =>
    candidate.id === changeId ? { ...candidate, status, decisionNote: note } : candidate
  );

  if (status === "REJECTED") {
    return { ...state, budgetChanges };
  }

  // Approval: the amount is added to the item and a new version is locked.
  const items = state.items.map((item) =>
    item.code === change.boqItemCode
      ? { ...item, budgetAdjustment: (item.budgetAdjustment ?? 0) + change.amount }
      : item
  );
  const previousTotal = boqTotal(state.items);
  const total = boqTotal(items);
  const version = state.version + 1;

  return {
    ...state,
    version,
    items,
    budgetChanges,
    versions: [
      {
        version,
        status: "LOCKED",
        total,
        changeFromPrevious: total - previousTotal,
        reason: `${change.code} ${change.reason}`,
        approvedByName: deciderName,
        date,
        changes: diffVersions(state.items, items, { [change.boqItemCode]: change.code }),
      },
      ...state.versions.map((entry) =>
        entry.status === "LOCKED" ? { ...entry, status: "SUPERSEDED" as const } : entry
      ),
    ],
  };
}

export function currentBaselineTotal(state: CostDemoState) {
  return boqTotal(state.items);
}

export { itemTotal };
