import type {
  ForecastBreach,
  ForecastDay,
  ForecastSummary,
} from "@/lib/types";
import type { SimulationResult } from "@/lib/forecast/simulate";

export interface SummarizedForecast {
  days: ForecastDay[];
  breaches: ForecastBreach[];
  summary: ForecastSummary;
}

/**
 * Step 4: percentiles and breach statistics from the simulated paths.
 * A "breach" is a day whose median closing balance sits below the reserve;
 * the probability comes from the paths, not from the median line.
 */
export function summarizeSimulation(
  simulation: SimulationResult,
  reserveDzd: number,
  openingBalanceDzd: number,
): SummarizedForecast {
  const paths = simulation.paths;

  const days: ForecastDay[] = simulation.days.map((day) => {
    const closings = day.closings.slice().sort();
    const incomes = day.incomes.slice().sort();
    const expenses = day.expenses.slice().sort();

    let belowReserve = 0;
    for (const closing of day.closings) {
      if (closing < reserveDzd) belowReserve += 1;
    }

    return {
      date: day.date,
      p10Dzd: Math.round(percentile(closings, 0.1)),
      p50Dzd: Math.round(percentile(closings, 0.5)),
      p90Dzd: Math.round(percentile(closings, 0.9)),
      breachProbability: roundProbability(belowReserve / paths),
      incomeP50Dzd: Math.round(percentile(incomes, 0.5)),
      expenseP50Dzd: Math.round(percentile(expenses, 0.5)),
    };
  });

  const breaches: ForecastBreach[] = [];
  for (const day of days) {
    if (day.p50Dzd < reserveDzd) {
      breaches.push({
        date: day.date,
        projectedDzd: day.p50Dzd,
        reserveDzd,
        shortfallDzd: reserveDzd - day.p50Dzd,
        probability: day.breachProbability,
      });
    }
  }

  let breachPaths = 0;
  for (const minimum of simulation.pathMinClosings) {
    if (minimum < reserveDzd) breachPaths += 1;
  }

  let worstDay: ForecastDay | null = null;
  for (const day of days) {
    if (!worstDay || day.p50Dzd < worstDay.p50Dzd) worstDay = day;
  }

  let required: ForecastBreach | null = null;
  for (const breach of breaches) {
    if (!required || breach.shortfallDzd > required.shortfallDzd) {
      required = breach;
    }
  }

  const summary: ForecastSummary = {
    breachProbability: roundProbability(breachPaths / paths),
    firstBreachDate: breaches[0]?.date ?? null,
    daysBelowReserve: breaches.length,
    worstDay: worstDay
      ? {
          date: worstDay.date,
          p10Dzd: worstDay.p10Dzd,
          p50Dzd: worstDay.p50Dzd,
        }
      : null,
    minCashP50Dzd: worstDay?.p50Dzd ?? openingBalanceDzd,
    requiredCashDzd: required?.shortfallDzd ?? 0,
    requiredCashDate: required?.date ?? null,
  };

  return { days, breaches, summary };
}

/** Linear interpolation between closest ranks. `sorted` must be ascending. */
export function percentile(
  sorted: ArrayLike<number>,
  fraction: number,
): number {
  if (sorted.length === 0) return 0;
  if (fraction <= 0) return sorted[0] ?? 0;
  if (fraction >= 1) return sorted[sorted.length - 1] ?? 0;

  const rank = fraction * (sorted.length - 1);
  const lowerIndex = Math.floor(rank);
  const upperIndex = Math.ceil(rank);
  const lower = sorted[lowerIndex] ?? 0;
  if (lowerIndex === upperIndex) return lower;
  const upper = sorted[upperIndex] ?? lower;
  return lower + (upper - lower) * (rank - lowerIndex);
}

function roundProbability(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}
