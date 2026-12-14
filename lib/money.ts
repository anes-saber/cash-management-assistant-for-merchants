/**
 * DZD formatting kept deterministic: no Intl, no locale data, no ICU drift.
 * Amounts are integers in the engine; formatting is the only rounding point.
 */

export function roundDzd(value: number): number {
  return Math.round(value);
}

export function formatDzdValue(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? "-" : "";
  const digits = Math.abs(rounded).toString();
  return `${sign}${digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ")}`;
}

export function formatDzd(amount: number): string {
  return `${formatDzdValue(amount)} DZD`;
}

export function formatDzdCompact(amount: number): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded);

  if (abs >= 1_000_000) {
    return `${formatCompactDecimal(rounded / 1_000_000)} M DZD`;
  }
  if (abs >= 10_000) {
    return `${formatCompactDecimal(rounded / 1_000)}k DZD`;
  }
  return formatDzd(rounded);
}

function formatCompactDecimal(value: number): string {
  const fixed = Math.abs(value) >= 100 ? value.toFixed(0) : value.toFixed(1);
  return fixed.replace(/\.0$/, "");
}

/** Chart-axis label without the currency suffix; the axis states DZD once. */
export function formatDzdAxis(amount: number): string {
  return formatDzdCompact(amount).replace(/ DZD$/, "");
}
