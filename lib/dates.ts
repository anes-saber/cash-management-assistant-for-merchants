/**
 * Date-only helpers. The whole system speaks `YYYY-MM-DD` and computes in UTC
 * day indexes, so the engine never depends on the host timezone or the clock.
 */

export const MS_PER_DAY = 86_400_000;

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function dateToDayIndex(date: string): number {
  return Math.floor(Date.parse(`${date}T00:00:00.000Z`) / MS_PER_DAY);
}

export function dayIndexToDate(index: number): string {
  return new Date(index * MS_PER_DAY).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return dayIndexToDate(dateToDayIndex(date) + days);
}

export function diffDays(from: string, to: string): number {
  return dateToDayIndex(to) - dateToDayIndex(from);
}

/** ISO dates sort lexicographically, so string comparison is exact. */
export function compareDates(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/** 0 = Sunday … 6 = Saturday, matching Date#getUTCDay. */
export function dayOfWeek(date: string): number {
  return new Date(`${date}T00:00:00.000Z`).getUTCDay();
}

/** 1 = January … 12 = December. */
export function monthOfYear(date: string): number {
  return Number(date.slice(5, 7));
}

export function yearOf(date: string): number {
  return Number(date.slice(0, 4));
}

export function dayOfMonth(date: string): number {
  return Number(date.slice(8, 10));
}

export function daysInMonth(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

function pad(value: number, length: number): string {
  return value.toString().padStart(length, "0");
}

/** Builds a date, clamping the day to the length of that month. */
export function makeDate(year: number, month1: number, day: number): string {
  const clamped = Math.min(day, daysInMonth(year, month1 - 1));
  return `${pad(year, 4)}-${pad(month1, 2)}-${pad(clamped, 2)}`;
}

/**
 * Adds whole months while keeping the anchor day (Jan 31 → Feb 28 → Mar 31),
 * so a month-end recurrence never drifts earlier.
 */
export function addMonthsClamped(date: string, months: number): string {
  const year = yearOf(date);
  const month0 = monthOfYear(date) - 1;
  const day = dayOfMonth(date);
  const totalMonths = year * 12 + month0 + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth0 = ((totalMonths % 12) + 12) % 12;
  return makeDate(targetYear, targetMonth0 + 1, day);
}

export function eachDay(from: string, to: string): string[] {
  const days: string[] = [];
  const start = dateToDayIndex(from);
  const end = dateToDayIndex(to);
  for (let index = start; index <= end; index += 1) {
    days.push(dayIndexToDate(index));
  }
  return days;
}

/** First date on or after `date` whose day-of-month is `dayOfMonth` (clamped). */
export function firstOnOrAfter(date: string, dayOfMonth: number): string {
  const year = yearOf(date);
  const month = monthOfYear(date);
  const candidate = makeDate(year, month, dayOfMonth);
  if (compareDates(candidate, date) >= 0) return candidate;
  if (month === 12) return makeDate(year + 1, 1, dayOfMonth);
  return makeDate(year, month + 1, dayOfMonth);
}

export function formatHumanDate(date: string): string {
  const month = monthOfYear(date);
  return `${dayOfMonth(date)} ${MONTH_LABELS[month - 1] ?? "?"} ${yearOf(date)}`;
}

/** Compact label for chart axes, e.g. "14 Dec". */
export function formatShortDate(date: string): string {
  const month = monthOfYear(date);
  return `${dayOfMonth(date)} ${MONTH_LABELS[month - 1] ?? "?"}`;
}

export function isWithin(date: string, from: string, to: string): boolean {
  return compareDates(date, from) >= 0 && compareDates(date, to) <= 0;
}
