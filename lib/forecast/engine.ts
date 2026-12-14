import {
  BAND_LOWER_PERCENTILE,
  BAND_NOMINAL_COVERAGE,
  BAND_UPPER_PERCENTILE,
} from "@/lib/constants";
import { addDays } from "@/lib/dates";
import { expandEvents } from "@/lib/events/expand";
import type { ForecastInput, ForecastResult } from "@/lib/types";
import type { ForecastProvider } from "@/lib/forecast/provider";
import { summarizeSimulation } from "@/lib/forecast/metrics";
import { applyScenario } from "@/lib/forecast/scenario";
import { fitTradingModel } from "@/lib/forecast/seasonality";
import { buildLedgerSplit } from "@/lib/forecast/series";
import { DEFAULT_SIMULATION_PATHS, simulate } from "@/lib/forecast/simulate";

export const STATISTICAL_PROVIDER_ID = "statistical-v1";
export const MIN_FIT_DAYS = 28;

/**
 * Orchestration only: series → model → simulate → percentiles.
 * Pure function of its input; no clock, no store, no profile fields.
 */
export function runForecast(input: ForecastInput): ForecastResult {
  const { merchant, asOf, horizonDays, seed } = input;

  if (horizonDays !== 7 && horizonDays !== 30) {
    throw new Error(`horizonDays must be 7 or 30; got ${horizonDays}`);
  }
  if (!Number.isFinite(seed)) {
    throw new Error("seed must be a finite number");
  }

  const ledger = buildLedgerSplit(merchant, input.transactions, asOf);
  if (ledger.days.length < MIN_FIT_DAYS) {
    throw new Error(
      `At least ${MIN_FIT_DAYS} days of trading history are required; got ${ledger.days.length}.`,
    );
  }

  const model = fitTradingModel(ledger.days);
  const events = input.scenario
    ? applyScenario(input.events, merchant.id, asOf, input.scenario)
    : input.events;
  const scheduled = expandEvents(
    events.filter((event) => event.merchantId === merchant.id),
    addDays(asOf, 1),
    addDays(asOf, horizonDays),
  );

  const simulation = simulate({
    asOf,
    horizonDays,
    openingBalanceDzd: ledger.closingBalanceDzd,
    model,
    scheduled,
    seed,
    paths: DEFAULT_SIMULATION_PATHS,
  });

  const { days, breaches, summary } = summarizeSimulation(
    simulation,
    merchant.reserveDzd,
    ledger.closingBalanceDzd,
  );

  return {
    merchantId: merchant.id,
    asOf,
    horizonDays,
    seed,
    providerId: STATISTICAL_PROVIDER_ID,
    simulationPaths: DEFAULT_SIMULATION_PATHS,
    openingBalanceDzd: ledger.closingBalanceDzd,
    reserveDzd: merchant.reserveDzd,
    interval: {
      lowerPercentile: BAND_LOWER_PERCENTILE,
      upperPercentile: BAND_UPPER_PERCENTILE,
      nominalCoverage: BAND_NOMINAL_COVERAGE,
    },
    days,
    breaches,
    summary,
  };
}

export const statisticalProvider: ForecastProvider = {
  id: STATISTICAL_PROVIDER_ID,
  forecast: runForecast,
};
