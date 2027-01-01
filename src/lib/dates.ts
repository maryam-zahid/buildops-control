/* Date helpers shared by demo screens. Dates are ISO "YYYY-MM-DD". */

export function todayInPakistan() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
}

/* Whole days from one date to another (negative when "to" is earlier). */
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);

  return value.toISOString().slice(0, 10);
}

export function maxDate(a: string, b: string) {
  return a > b ? a : b;
}

/* "27 Dec" */
export function shortDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

/* A @db.Date value as YYYY-MM-DD. */
export function toDateInput(value: Date) {
  return value.toISOString().slice(0, 10);
}
