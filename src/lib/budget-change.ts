/* ========================================
   BUDGET CHANGE RULES (Module 5, LIVE)
   After the Client locks the BOQ, changes go through a request:
   Site Supervisor or PM raises it -> PM approves or rejects.
   If the new total would be more than the limit (default 10%) above the
   Client-approved v1 total, the Client must approve it too.
======================================== */

export type BudgetChangeStatusValue = "PENDING_PM" | "PENDING_CLIENT" | "APPROVED" | "REJECTED";

export const DEFAULT_BUDGET_LIMIT_PERCENT = 10;

export function budgetLimitAmount(baselineTotal: number, limitPercent: number) {
  return Math.round(baselineTotal * (1 + limitPercent / 100));
}

export function exceedsBudgetLimit(baselineTotal: number, newTotal: number, limitPercent: number) {
  return newTotal > budgetLimitAmount(baselineTotal, limitPercent);
}

export function budgetAmountError(itemTotal: number, amount: number): string | null {
  if (!Number.isInteger(amount) || amount === 0) {
    return "Enter the change in whole rupees (use a minus sign to reduce).";
  }

  if (itemTotal + amount < 0) {
    return `The item total cannot go below zero (it is ${itemTotal}).`;
  }

  return null;
}

export function percentOver(baselineTotal: number, total: number) {
  if (baselineTotal <= 0) return 0;

  return Math.round(((total - baselineTotal) / baselineTotal) * 1000) / 10;
}

export function decisionStageError(status: BudgetChangeStatusValue, stage: "PM" | "CLIENT"): string | null {
  if (stage === "PM" && status !== "PENDING_PM") {
    return "This request is not waiting for the Project Manager.";
  }

  if (stage === "CLIENT" && status !== "PENDING_CLIENT") {
    return "This request is not waiting for the Client.";
  }

  return null;
}
