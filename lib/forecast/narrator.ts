import { formatHumanDate } from "@/lib/dates";
import type { BreachExplanation } from "@/lib/forecast/explain";
import { formatDzd } from "@/lib/money";

/**
 * Template narrator. Every numeric token is interpolated from the explanation
 * object, which itself comes from the forecast payload. There is no model on
 * this path and no free-text number generation.
 */
export function narrateBreach(explanation: BreachExplanation): string {
  const drivers =
    explanation.drivers.length > 0
      ? explanation.drivers
          .map(
            (driver) =>
              `${driver.label} (${formatDzd(driver.amountDzd)} on ${formatHumanDate(driver.date)})`,
          )
          .join("; ")
      : "no single scheduled outflow dominates, so the dip comes from the trading pattern";

  return `Closing cash on ${formatHumanDate(explanation.date)} is projected at ${formatDzd(
    explanation.projectedDzd,
  )}, ${formatDzd(explanation.shortfallDzd)} below the ${formatDzd(
    explanation.reserveDzd,
  )} reserve. Drivers: ${drivers}. Typical trading receipts that day are ${formatDzd(
    explanation.typicalIncomeDzd,
  )} against ${formatDzd(
    explanation.typicalExpenseDzd,
  )} of running costs. To stay above reserve, you would need ${formatDzd(
    explanation.requiredCashBy.amountDzd,
  )} available by ${formatHumanDate(explanation.requiredCashBy.date)}.`;
}

/** Short label for a breach episode, e.g. "16 Dec 2026" or "5–7 Jan 2027". */
export function breachEpisodeLabel(explanation: BreachExplanation): string {
  return explanation.firstDate === explanation.lastDate
    ? formatHumanDate(explanation.firstDate)
    : `${formatHumanDate(explanation.firstDate)} – ${formatHumanDate(explanation.lastDate)}`;
}
