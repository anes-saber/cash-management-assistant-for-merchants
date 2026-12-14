/**
 * Type surface for the application.
 *
 * Persisted entities and CSV rows are inferred from their zod schemas so the
 * runtime contract and the compile-time contract cannot drift. Forecast
 * payloads are pure data plus the provider seam; they are never stored, so
 * they are declared here directly.
 */

export type {
  CsvEventRow,
  CsvTransactionRow,
  Database,
  EventCategory,
  EventDirection,
  EventStatus,
  Merchant,
  MerchantEvent,
  PaymentMethod,
  Provenance,
  Recurrence,
  Scale,
  Scenario,
  ScenarioType,
  Sector,
  Transaction,
  TransactionType,
} from "./schemas";

import type { Merchant, MerchantEvent, ScenarioType, Transaction } from "./schemas";

export type HorizonDays = 7 | 30;

export type Confidence = "p10" | "p50";

/** An override applied to a copy of the input. The stored ledger is never mutated. */
export interface ScenarioOverride {
  type: ScenarioType;
  targetEventId?: string;
  shiftDays?: number;
  amountDzd?: number;
}

export interface ForecastInput {
  merchant: Merchant;
  /** Observed history, up to and including `asOf`. */
  transactions: Transaction[];
  /** Known future schedule. Recurring rules are expanded by the engine. */
  events: MerchantEvent[];
  /** Last observed day (YYYY-MM-DD). The forecast starts the following day. */
  asOf: string;
  horizonDays: HorizonDays;
  seed: number;
  scenario?: ScenarioOverride;
}

export interface ForecastDay {
  date: string;
  p10Dzd: number;
  p50Dzd: number;
  p90Dzd: number;
  /** Share of simulated paths whose closing balance is below reserve. */
  breachProbability: number;
  incomeP50Dzd: number;
  expenseP50Dzd: number;
}

export interface ForecastBreach {
  date: string;
  /** Median (p50) closing balance on the breach day. */
  projectedDzd: number;
  reserveDzd: number;
  /** reserve - projected, always positive. */
  shortfallDzd: number;
  /** Share of paths below reserve on this day. */
  probability: number;
}

export interface ForecastSummary {
  /** P(min closing over the horizon < reserve), across all paths. */
  breachProbability: number;
  firstBreachDate: string | null;
  daysBelowReserve: number;
  worstDay: { date: string; p10Dzd: number; p50Dzd: number } | null;
  minCashP50Dzd: number;
  /**
   * The largest shortfall below reserve on the median path. Injecting this
   * amount by `requiredCashDate` keeps the median path at or above reserve.
   * Zero when no breach is projected.
   */
  requiredCashDzd: number;
  requiredCashDate: string | null;
}

/** Stated once in the payload so the UI cannot drift from the engine. */
export interface ForecastInterval {
  lowerPercentile: number;
  upperPercentile: number;
  nominalCoverage: number;
}

export interface ForecastResult {
  merchantId: string;
  asOf: string;
  horizonDays: HorizonDays;
  seed: number;
  providerId: string;
  simulationPaths: number;
  openingBalanceDzd: number;
  reserveDzd: number;
  interval: ForecastInterval;
  days: ForecastDay[];
  breaches: ForecastBreach[];
  summary: ForecastSummary;
}

/** Client-safe description of a selectable merchant, sent from the server shell. */
export interface MerchantChoice {
  id: string;
  profileId: string;
  name: string;
  detail: string;
  reserveDzd: number;
}
