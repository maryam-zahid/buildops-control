/* ========================================
   STOCK LEDGER CALCULATIONS (M4)
   Pure functions, no framework imports, so they run in node:test
   and can be reused by the future Prisma services.

   Available = opening + received + returned − issued − wasted
   Quantities are always positive; the movement type gives the sign.
======================================== */

export const stockMovementTypes = [
  "OPENING",
  "RECEIVED",
  "ISSUED",
  "RETURNED",
  "WASTED",
] as const;

export type StockMovementType = (typeof stockMovementTypes)[number];

export type StockMovementInput = {
  materialId: string;
  type: StockMovementType;
  quantity: number;
};

export type StockTotals = {
  opening: number;
  received: number;
  issued: number;
  returned: number;
  wasted: number;
  available: number;
};

const emptyTotals = (): StockTotals => ({
  opening: 0,
  received: 0,
  issued: 0,
  returned: 0,
  wasted: 0,
  available: 0,
});

export function movementSign(type: StockMovementType) {
  return type === "ISSUED" || type === "WASTED" ? -1 : 1;
}

/* Totals for every material that appears in the ledger. */
export function summarizeStock(movements: readonly StockMovementInput[]) {
  const totals = new Map<string, StockTotals>();

  for (const movement of movements) {
    const current = totals.get(movement.materialId) ?? emptyTotals();
    const key = {
      OPENING: "opening",
      RECEIVED: "received",
      ISSUED: "issued",
      RETURNED: "returned",
      WASTED: "wasted",
    }[movement.type] as keyof Omit<StockTotals, "available">;

    current[key] += movement.quantity;
    current.available += movementSign(movement.type) * movement.quantity;
    totals.set(movement.materialId, current);
  }

  return totals;
}

export function totalsFor(totals: Map<string, StockTotals>, materialId: string) {
  return totals.get(materialId) ?? emptyTotals();
}

/* How much is missing to cover the upcoming need (0 when covered). */
export function shortageQuantity(available: number, need: number) {
  return Math.max(0, need - available);
}

export type MovementCheck = {
  type: StockMovementType;
  quantity: number;
  available: number;
  hasOpening: boolean;
  note: string;
  taskId: string;
};

/* Returns field errors for a new stock movement (empty when valid). */
export function validateMovement(check: MovementCheck) {
  const errors: Partial<Record<"quantity" | "note" | "taskId" | "type", string>> = {};

  if (!Number.isFinite(check.quantity) || check.quantity <= 0) {
    errors.quantity = "Quantity must be greater than 0.";
  } else if (check.type === "ISSUED" && check.quantity > check.available) {
    errors.quantity = `Quantity cannot be more than the available stock (${check.available}).`;
  } else if (check.type === "WASTED" && check.quantity > check.available) {
    errors.quantity = `Wastage cannot be more than the available stock (${check.available}).`;
  }

  if (check.type === "ISSUED" && !check.taskId) {
    errors.taskId = "Select the task that receives the material.";
  }

  if (check.type === "WASTED" && check.note.trim().length < 5) {
    errors.note = "Enter the reason for the wastage.";
  }

  if (check.type === "OPENING" && check.hasOpening) {
    errors.type = "Opening stock is already recorded for this material.";
  }

  if (check.type === "RECEIVED") {
    errors.type = "Received stock is recorded through goods receipts.";
  }

  return errors;
}

export type MaterialRequestLine = { materialId: string; quantity: number };

/* Field errors for a new material request (keys: neededBy, items, line-<n>). */
export function validateMaterialRequest(
  neededBy: string,
  today: string,
  lines: readonly MaterialRequestLine[]
) {
  const errors: Record<string, string> = {};

  if (!/^\d{4}-\d{2}-\d{2}$/.test(neededBy)) {
    errors.neededBy = "Select the date the material is needed by.";
  } else if (neededBy < today) {
    errors.neededBy = "The needed-by date must be today or later.";
  }

  if (lines.length === 0) {
    errors.items = "Add at least one material.";
  }

  const seen = new Set<string>();

  lines.forEach((line, index) => {
    if (!line.materialId) {
      errors[`line-${index}`] = "Select a material.";
    } else if (seen.has(line.materialId)) {
      errors[`line-${index}`] = "This material is already in the request.";
    } else if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
      errors[`line-${index}`] = "Quantity must be greater than 0.";
    }

    if (line.materialId) {
      seen.add(line.materialId);
    }
  });

  return errors;
}

/* Percentage change between two rates, one decimal. */
export function rateChangePercent(previous: number, latest: number) {
  if (previous <= 0) {
    return 0;
  }

  return Math.round(((latest - previous) / previous) * 1000) / 10;
}
