/** UI formatting helpers that are not currency-specific. */

/** Probabilities are stored as fractions and shown as percentages. */
export function formatPercent(fraction: number, digits = 0): string {
  return `${(fraction * 100).toFixed(digits)}%`;
}

/** Groups whole counts with narrow spaces, matching the DZD style. */
export function formatCount(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  return `${sign}${Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")}`;
}
