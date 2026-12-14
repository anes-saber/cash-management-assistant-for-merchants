import { dayOfWeek } from "@/lib/dates";
import { clamp } from "@/lib/rng";
import type { DailyFlow } from "@/lib/forecast/series";

/**
 * Step 2 of the engine: estimate a weekday pattern, a recent level, and a
 * pool of multiplicative residuals from the trading series alone.
 *
 * The doc writes the level as time-varying and the residual additively; the
 * simulation multiplies the level by (1 + residual), so residuals are stored
 * as relative deviations to keep that formula coherent and scale-free.
 */

export const LEVEL_HALF_LIFE_DAYS = 21;
export const RESIDUAL_WINDOW_DAYS = 90;
export const WEEKDAY_SHRINKAGE_DAYS = 8;

export interface FlowModel {
  /** EWMA of de-seasonalised flow at the end of history. */
  level: number;
  /** Seven multipliers, index 0 = Sunday, mean ≈ 1. */
  weekdayWeights: number[];
  /** Relative deviations from level × weekday, last 90 days. */
  residuals: number[];
}

export interface TradingModel {
  income: FlowModel;
  expense: FlowModel;
  halfLifeDays: number;
  residualWindowDays: number;
}

export function fitTradingModel(days: readonly DailyFlow[]): TradingModel {
  return {
    income: fitFlow(days, (day) => day.tradingIncomeDzd),
    expense: fitFlow(days, (day) => day.tradingExpenseDzd),
    halfLifeDays: LEVEL_HALF_LIFE_DAYS,
    residualWindowDays: RESIDUAL_WINDOW_DAYS,
  };
}

function fitFlow(
  days: readonly DailyFlow[],
  select: (day: DailyFlow) => number,
): FlowModel {
  const values = days.map(select);
  const count = values.length;

  if (count === 0) {
    return { level: 0, weekdayWeights: flatWeights(), residuals: [0] };
  }

  const overallMean = mean(values);
  const sums = new Array<number>(7).fill(0);
  const counts = new Array<number>(7).fill(0);

  for (const [index, day] of days.entries()) {
    const weekday = dayOfWeek(day.date);
    sums[weekday] = (sums[weekday] ?? 0) + (values[index] ?? 0);
    counts[weekday] = (counts[weekday] ?? 0) + 1;
  }

  const weights = flatWeights();
  if (overallMean > 0) {
    for (let weekday = 0; weekday < 7; weekday += 1) {
      const observations = counts[weekday] ?? 0;
      if (observations === 0) continue;
      const rawRatio = (sums[weekday] ?? 0) / observations / overallMean;
      const reliability =
        observations / (observations + WEEKDAY_SHRINKAGE_DAYS);
      weights[weekday] = 1 + (rawRatio - 1) * reliability;
    }

    // Normalise so the weighted average is exactly 1.
    let weightedSum = 0;
    let totalObservations = 0;
    for (let weekday = 0; weekday < 7; weekday += 1) {
      weightedSum += (weights[weekday] ?? 1) * (counts[weekday] ?? 0);
      totalObservations += counts[weekday] ?? 0;
    }
    const normaliser =
      totalObservations > 0 && weightedSum > 0
        ? weightedSum / totalObservations
        : 1;
    for (let weekday = 0; weekday < 7; weekday += 1) {
      weights[weekday] = clamp((weights[weekday] ?? 1) / normaliser, 0.2, 3);
    }
  }

  const dows = days.map((day) => dayOfWeek(day.date));
  const deSeasonalised = values.map((value, index) => {
    const weight = weights[dows[index] ?? 0] ?? 1;
    return weight > 0 ? value / weight : value;
  });

  const alpha = 1 - Math.pow(2, -1 / LEVEL_HALF_LIFE_DAYS);
  const warmup = Math.min(14, count);
  let level = mean(deSeasonalised.slice(0, warmup));
  const levels = new Array<number>(count);

  for (let index = 0; index < count; index += 1) {
    const value = deSeasonalised[index] ?? 0;
    if (index > 0) level = alpha * value + (1 - alpha) * level;
    levels[index] = level;
  }

  const residuals: number[] = [];
  const residualStart = Math.max(0, count - RESIDUAL_WINDOW_DAYS);
  for (let index = residualStart; index < count; index += 1) {
    const expected =
      (levels[index] ?? 0) * (weights[dows[index] ?? 0] ?? 1);
    if (expected > 0) {
      residuals.push(
        clamp((values[index] ?? 0) / expected - 1, -0.9, 2),
      );
    }
  }

  if (residuals.length === 0) residuals.push(0);

  return {
    level: levels[count - 1] ?? overallMean,
    weekdayWeights: weights,
    residuals,
  };
}

function flatWeights(): number[] {
  return [1, 1, 1, 1, 1, 1, 1];
}

function mean(values: readonly number[]): number {
  if (values.length === 0) return 0;
  let total = 0;
  for (const value of values) total += value;
  return total / values.length;
}
