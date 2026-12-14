import { addDays, dayOfWeek } from "@/lib/dates";
import type { EventOccurrence } from "@/lib/events/expand";
import { createRng, type Rng } from "@/lib/rng";
import type { TradingModel } from "@/lib/forecast/seasonality";

export const DEFAULT_SIMULATION_PATHS = 2_000;

export interface SimulationInput {
  asOf: string;
  horizonDays: number;
  openingBalanceDzd: number;
  model: TradingModel;
  /** Future occurrences, already expanded and clipped to the horizon. */
  scheduled: readonly EventOccurrence[];
  seed: number;
  paths?: number;
}

export interface SimulatedDay {
  date: string;
  closings: Float64Array;
  incomes: Float64Array;
  expenses: Float64Array;
}

export interface SimulationResult {
  paths: number;
  days: SimulatedDay[];
  /** Minimum closing balance reached by each path. */
  pathMinClosings: Float64Array;
}

/**
 * Step 3: seeded Monte Carlo. Every path owns its RNG stream, so the first
 * seven simulated days are identical whether the caller asks for 7 or 30 —
 * the shorter view is a true prefix of the longer one.
 *
 * Scheduled outflows land exactly on their due date. Expected inflows with a
 * late probability arrive with probability 1 − p; otherwise they are lost.
 */
export function simulate(input: SimulationInput): SimulationResult {
  const paths = input.paths ?? DEFAULT_SIMULATION_PATHS;
  const horizonDays = input.horizonDays;
  if (paths <= 0) throw new Error("paths must be positive");
  if (horizonDays <= 0) throw new Error("horizonDays must be positive");

  const dates = Array.from({ length: horizonDays }, (_, index) =>
    addDays(input.asOf, index + 1),
  );
  // Precompute per-day work: date parsing and weekday lookups dominate
  // otherwise, and they are identical for every path.
  const incomeWeights = dates.map(
    (date) => input.model.income.weekdayWeights[dayOfWeek(date)] ?? 1,
  );
  const expenseWeights = dates.map(
    (date) => input.model.expense.weekdayWeights[dayOfWeek(date)] ?? 1,
  );

  const occurrencesByDate = new Map<string, EventOccurrence[]>();
  for (const occurrence of input.scheduled) {
    const list = occurrencesByDate.get(occurrence.dueDate) ?? [];
    list.push(occurrence);
    occurrencesByDate.set(occurrence.dueDate, list);
  }

  const days: SimulatedDay[] = dates.map((date) => ({
    date,
    closings: new Float64Array(paths),
    incomes: new Float64Array(paths),
    expenses: new Float64Array(paths),
  }));
  const pathMinClosings = new Float64Array(paths);

  for (let path = 0; path < paths; path += 1) {
    const rng = createRng(input.seed, `simulate:${path}`);
    let balance = input.openingBalanceDzd;
    let minimum = balance;

    for (let offset = 0; offset < horizonDays; offset += 1) {
      const date = dates[offset] ?? input.asOf;

      const tradingIncome =
        input.model.income.level *
        (incomeWeights[offset] ?? 1) *
        (1 + sampleResidual(rng, input.model.income.residuals));
      const tradingExpense =
        input.model.expense.level *
        (expenseWeights[offset] ?? 1) *
        (1 + sampleResidual(rng, input.model.expense.residuals));

      let inflow = Math.max(0, tradingIncome);
      let outflow = Math.max(0, tradingExpense);

      for (const occurrence of occurrencesByDate.get(date) ?? []) {
        if (occurrence.direction === "out") {
          outflow += occurrence.amountDzd;
        } else if (
          occurrence.lateProbability <= 0 ||
          rng() >= occurrence.lateProbability
        ) {
          inflow += occurrence.amountDzd;
        }
      }

      balance += inflow - outflow;
      if (balance < minimum) minimum = balance;

      const day = days[offset];
      if (day) {
        day.closings[path] = balance;
        day.incomes[path] = inflow;
        day.expenses[path] = outflow;
      }
    }

    pathMinClosings[path] = minimum;
  }

  return { paths, days, pathMinClosings };
}

function sampleResidual(rng: Rng, pool: readonly number[]): number {
  if (pool.length === 0) return 0;
  const index = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return pool[index] ?? 0;
}
