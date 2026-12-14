import { addDays, compareDates, diffDays } from "@/lib/dates";
import type { EventOccurrence } from "@/lib/events/expand";
import { EVENT_CATEGORY_LABELS } from "@/lib/labels";
import { formatDzd } from "@/lib/money";
import type { ForecastDay, ForecastResult } from "@/lib/types";
import type { EventCategory } from "@/lib/schemas";

/**
 * Turns forecast payloads into the structured breach object the roadmap §9
 * requires. Every field is derived from the payload or the expanded schedule;
 * nothing here calls a language model or invents a figure.
 */

export interface BreachDriver {
  date: string;
  label: string;
  category: EventCategory;
  amountDzd: number;
  direction: "out";
}

export interface BreachExplanation {
  /** Worst median-path day in the episode. */
  date: string;
  /** First and last day of the contiguous episode. */
  firstDate: string;
  lastDate: string;
  projectedDzd: number;
  reserveDzd: number;
  shortfallDzd: number;
  drivers: BreachDriver[];
  assumptions: string[];
  confidence: "p50";
  /** Injecting this by `date` keeps the whole episode at or above reserve. */
  requiredCashBy: { date: string; amountDzd: number };
  previousDayCashDzd: number;
  dropDzd: number;
  typicalIncomeDzd: number;
  typicalExpenseDzd: number;
}

export interface ExplainOptions {
  /** Used only in the stated assumptions, never in the arithmetic. */
  unplannedThresholdDzd?: number;
  driverWindowDays?: number;
}

const DEFAULT_DRIVER_WINDOW_DAYS = 7;
const DEFAULT_UNPLANNED_THRESHOLD_DZD = 5_000;

export function explainBreaches(
  forecast: ForecastResult,
  occurrences: readonly EventOccurrence[],
  options: ExplainOptions = {},
): BreachExplanation[] {
  const windowDays = options.driverWindowDays ?? DEFAULT_DRIVER_WINDOW_DAYS;
  const threshold =
    options.unplannedThresholdDzd ?? DEFAULT_UNPLANNED_THRESHOLD_DZD;

  return groupBreachDays(forecast).map((group) => {
    const first = group[0];
    const last = group[group.length - 1];
    if (!first || !last) {
      throw new Error("Empty breach group");
    }

    let worst = first;
    for (const day of group) {
      if (day.p50Dzd < worst.p50Dzd) worst = day;
    }

    const shortfallDzd = forecast.reserveDzd - worst.p50Dzd;
    const firstIndex = forecast.days.findIndex((day) => day.date === first.date);
    const previous =
      firstIndex > 0 ? forecast.days[firstIndex - 1] : undefined;
    const previousDayCashDzd =
      previous?.p50Dzd ?? forecast.openingBalanceDzd;

    return {
      date: worst.date,
      firstDate: first.date,
      lastDate: last.date,
      projectedDzd: worst.p50Dzd,
      reserveDzd: forecast.reserveDzd,
      shortfallDzd,
      drivers: pickDrivers(occurrences, first.date, last.date, windowDays),
      assumptions: [
        `The reserve of ${formatDzd(forecast.reserveDzd)} is treated as a hard floor.`,
        "Scheduled outflows land exactly on their due date; no invoice is assumed to arrive early or late.",
        "Expected inflows arrive with their stated probability; this card reads the median (p50) path.",
        "Trading receipts and running costs continue the pattern in the observed history.",
        `No unplanned expense above ${formatDzd(threshold)} is assumed.`,
      ],
      confidence: "p50",
      requiredCashBy: { date: first.date, amountDzd: shortfallDzd },
      previousDayCashDzd,
      dropDzd: previousDayCashDzd - worst.p50Dzd,
      typicalIncomeDzd: worst.incomeP50Dzd,
      typicalExpenseDzd: worst.expenseP50Dzd,
    };
  });
}

function groupBreachDays(forecast: ForecastResult): ForecastDay[][] {
  const breachDays = forecast.days.filter(
    (day) => day.p50Dzd < forecast.reserveDzd,
  );
  const groups: ForecastDay[][] = [];

  for (const day of breachDays) {
    const current = groups[groups.length - 1];
    const previous = current?.[current.length - 1];
    if (current && previous && diffDays(previous.date, day.date) === 1) {
      current.push(day);
    } else {
      groups.push([day]);
    }
  }

  return groups;
}

function pickDrivers(
  occurrences: readonly EventOccurrence[],
  firstDate: string,
  lastDate: string,
  windowDays: number,
): BreachDriver[] {
  const collect = (days: number) => {
    const from = addDays(firstDate, -days);
    return occurrences.filter(
      (occurrence) =>
        occurrence.direction === "out" &&
        compareDates(occurrence.dueDate, from) >= 0 &&
        compareDates(occurrence.dueDate, lastDate) <= 0,
    );
  };

  let outflows = collect(windowDays);
  if (outflows.length === 0) outflows = collect(windowDays * 2);

  return outflows
    .map((occurrence) => ({
      date: occurrence.dueDate,
      label:
        occurrence.label ?? EVENT_CATEGORY_LABELS[occurrence.category],
      category: occurrence.category,
      amountDzd: occurrence.amountDzd,
      direction: "out" as const,
    }))
    .sort(
      (a, b) =>
        compareDates(a.date, b.date) || b.amountDzd - a.amountDzd,
    )
    .slice(0, 4);
}
