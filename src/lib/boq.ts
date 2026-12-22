/* ========================================
   BOQ AND COST CALCULATIONS (M5 CostTrace)
   Pure functions with no framework imports, so they run in
   node:test and can be reused by the future Prisma services.

   Material cost per unit = Σ consumption × (1 + wastage%) × rate
   Item cost = (material + labour + other) per unit × quantity
   Lump-sum items carry fixed material, labour and other amounts.
======================================== */

export type RateLineInput = {
  consumptionPerUnit: number;
  wastagePercent: number;
  rate: number;
};

export type BoqItemInput = {
  quantity: number;
  isLumpSum: boolean;
  rateLines: readonly RateLineInput[];
  labourRate: number;
  otherRate: number;
  lumpSumMaterial: number;
  lumpSumLabour: number;
  lumpSumOther: number;
  // Sum of approved budget changes on this item after the first baseline.
  budgetAdjustment?: number;
};

export type BoqItemCost = {
  materialPerUnit: number;
  materialCost: number;
  labourCost: number;
  otherCost: number;
  adjustment: number;
  total: number;
};

/* Round to 2 decimals for unit rates. */
export function roundRate(value: number) {
  return Math.round(value * 100) / 100;
}

/* Round to whole rupees for amounts. */
export function roundAmount(value: number) {
  return Math.round(value);
}

export function calculateLineCost(line: RateLineInput) {
  return roundRate(line.consumptionPerUnit * (1 + line.wastagePercent / 100) * line.rate);
}

export function calculateMaterialPerUnit(lines: readonly RateLineInput[]) {
  return roundRate(lines.reduce((sum, line) => sum + calculateLineCost(line), 0));
}

export function calculateItemCost(item: BoqItemInput): BoqItemCost {
  const adjustment = roundAmount(item.budgetAdjustment ?? 0);

  if (item.isLumpSum) {
    const total = item.lumpSumMaterial + item.lumpSumLabour + item.lumpSumOther;

    return {
      materialPerUnit: 0,
      materialCost: roundAmount(item.lumpSumMaterial),
      labourCost: roundAmount(item.lumpSumLabour),
      otherCost: roundAmount(item.lumpSumOther),
      adjustment,
      total: roundAmount(total) + adjustment,
    };
  }

  const materialPerUnit = calculateMaterialPerUnit(item.rateLines);
  const materialCost = roundAmount(materialPerUnit * item.quantity);
  const labourCost = roundAmount(item.labourRate * item.quantity);
  const otherCost = roundAmount(item.otherRate * item.quantity);

  return {
    materialPerUnit,
    materialCost,
    labourCost,
    otherCost,
    adjustment,
    total: materialCost + labourCost + otherCost + adjustment,
  };
}

/* A rate-analysis item with no material lines and no labour or other
   rate has no cost basis yet. Labour-only items (excavation) are valid. */
export function isMissingRate(
  item: Pick<BoqItemInput, "isLumpSum" | "rateLines" | "labourRate" | "otherRate">
) {
  return (
    !item.isLumpSum &&
    item.rateLines.length === 0 &&
    item.labourRate <= 0 &&
    item.otherRate <= 0
  );
}

/* Lump-sum shares must add up to the lump-sum amount. Returns the difference. */
export function lumpSumDifference(
  amount: number,
  material: number,
  labour: number,
  other: number
) {
  return roundAmount(amount - (material + labour + other));
}

export type CostTotals = {
  material: number;
  labour: number;
  other: number;
  adjustment: number;
  total: number;
};

export function sumCosts(costs: readonly BoqItemCost[]): CostTotals {
  return costs.reduce<CostTotals>(
    (totals, cost) => ({
      material: totals.material + cost.materialCost,
      labour: totals.labour + cost.labourCost,
      other: totals.other + cost.otherCost,
      adjustment: totals.adjustment + cost.adjustment,
      total: totals.total + cost.total,
    }),
    { material: 0, labour: 0, other: 0, adjustment: 0, total: 0 }
  );
}

/* Estimated cost per square foot of covered area. */
export function costPerArea(total: number, coveredArea: number) {
  if (coveredArea <= 0) {
    return 0;
  }

  return roundAmount(total / coveredArea);
}

/* Share of a part in a whole, as a percentage with one decimal. */
export function sharePercent(part: number, whole: number) {
  if (whole <= 0) {
    return 0;
  }

  return Math.round((part / whole) * 1000) / 10;
}

/* Rate variance = (actual rate − budget rate) × actual quantity */
export function rateVariance(budgetRate: number, actualRate: number, actualQuantity: number) {
  return roundAmount((actualRate - budgetRate) * actualQuantity);
}

/* Quantity variance = (actual quantity − budget quantity) × budget rate */
export function quantityVariance(budgetQuantity: number, actualQuantity: number, budgetRate: number) {
  return roundAmount((actualQuantity - budgetQuantity) * budgetRate);
}
