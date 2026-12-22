/* Currency and number formatting shared by cost and procurement screens. */

const numberFormat = new Intl.NumberFormat("en-PK", {
  maximumFractionDigits: 0,
});

const decimalFormat = new Intl.NumberFormat("en-PK", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatNumber(value: number) {
  return numberFormat.format(value);
}

/* PKR 4,533,536 */
export function formatPKR(value: number) {
  return `PKR ${numberFormat.format(value)}`;
}

/* PKR 1,086.73 (unit rates) */
export function formatPKRRate(value: number) {
  return `PKR ${decimalFormat.format(value)}`;
}

/* PKR 92.4 M */
export function formatPKRMillions(value: number) {
  return `PKR ${(Math.round(value / 100_000) / 10).toFixed(1)} M`;
}

/* +312,000 / −60,000 */
export function formatSignedNumber(value: number) {
  if (value === 0) {
    return "0";
  }

  return `${value > 0 ? "+" : "\u2212"}${numberFormat.format(Math.abs(value))}`;
}
