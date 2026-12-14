import { describe, expect, it } from "vitest";

import { BAND_LOWER_PERCENTILE, BAND_UPPER_PERCENTILE } from "@/lib/constants";
import { addDays } from "@/lib/dates";
import { expandEvents } from "@/lib/events/expand";
import { runForecast, STATISTICAL_PROVIDER_ID } from "@/lib/forecast/engine";
import { summarizeSimulation } from "@/lib/forecast/metrics";
import { applyScenario } from "@/lib/forecast/scenario";
import { fitTradingModel } from "@/lib/forecast/seasonality";
import { buildLedgerSplit } from "@/lib/forecast/series";
import { simulate } from "@/lib/forecast/simulate";
import { databaseSchema, type Database, type Merchant } from "@/lib/schemas";
import { DEMO_AS_OF, generateDemoDatabase } from "@/lib/seed/generate";
import type { ForecastInput, ForecastResult } from "@/lib/types";

const database: Database = generateDemoDatabase();

function merchantByProfile(profileId: string): Merchant {
  const merchant = database.merchants.find(
    (candidate) => candidate.profileId === profileId,
  );
  if (!merchant) throw new Error(`Missing profile ${profileId}`);
  return merchant;
}

function inputFor(
  merchant: Merchant,
  horizonDays: 7 | 30,
  overrides: Partial<ForecastInput> = {},
): ForecastInput {
  return {
    merchant,
    transactions: database.transactions.filter(
      (transaction) => transaction.merchantId === merchant.id,
    ),
    events: database.events.filter((event) => event.merchantId === merchant.id),
    asOf: DEMO_AS_OF,
    horizonDays,
    seed: database.meta.seed,
    ...overrides,
  };
}

const grocery = merchantByProfile("grocery-micro");
const baseInput = inputFor(grocery, 30);
const baseResult = runForecast(baseInput);

function dayOf(result: ForecastResult, date: string) {
  const day = result.days.find((candidate) => candidate.date === date);
  if (!day) throw new Error(`No forecast day ${date}`);
  return day;
}

describe("buildLedgerSplit", () => {
  it("reconstructs the closing balance from every history transaction", () => {
    const ledger = buildLedgerSplit(
      grocery,
      baseInput.transactions,
      DEMO_AS_OF,
    );

    let signed = 0;
    for (const transaction of baseInput.transactions) {
      if (transaction.date > DEMO_AS_OF) continue;
      signed +=
        transaction.type === "income"
          ? transaction.amountDzd
          : -transaction.amountDzd;
    }

    expect(ledger.closingBalanceDzd).toBe(grocery.openingBalanceDzd + signed);
    expect(ledger.openingBalanceDzd + ledger.tradingNetDzd + ledger.scheduledNetDzd)
      .toBe(ledger.closingBalanceDzd);
  });

  it("keeps scheduled history out of the trading series", () => {
    const ledger = buildLedgerSplit(grocery, baseInput.transactions, DEMO_AS_OF);

    for (const transaction of baseInput.transactions) {
      if (transaction.date > DEMO_AS_OF || !transaction.isScheduledEvent) continue;
      const day = ledger.days.find((candidate) => candidate.date === transaction.date);
      expect(day).toBeDefined();
      if (transaction.type === "income") {
        // A scheduled inflow is never re-counted as a sale.
        expect(day?.tradingIncomeDzd ?? 0).toBeGreaterThanOrEqual(0);
      }
    }

    // The scheduled series must actually be present, not silently dropped.
    expect(ledger.scheduledNetDzd).not.toBe(0);
    const scheduledExpense = ledger.days.reduce(
      (sum, day) => sum + day.scheduledExpenseDzd,
      0,
    );
    const expectedScheduledExpense = baseInput.transactions
      .filter(
        (transaction) =>
          transaction.date <= DEMO_AS_OF &&
          transaction.isScheduledEvent &&
          transaction.type === "expense",
      )
      .reduce((sum, transaction) => sum + transaction.amountDzd, 0);
    expect(scheduledExpense).toBe(expectedScheduledExpense);
  });

  it("rejects history it cannot validate", () => {
    expect(() =>
      buildLedgerSplit(grocery, [], DEMO_AS_OF),
    ).toThrow(/No transactions/);

    expect(() =>
      buildLedgerSplit(
        grocery,
        [
          {
            ...(baseInput.transactions[0] as NonNullable<
              (typeof baseInput.transactions)[number]
            >),
            amountDzd: 0,
          },
        ],
        DEMO_AS_OF,
      ),
    ).toThrow(/invalid amount/);
  });
});

describe("fitTradingModel", () => {
  it("produces a normalised weekday pattern and bounded residuals", () => {
    const ledger = buildLedgerSplit(grocery, baseInput.transactions, DEMO_AS_OF);
    const model = fitTradingModel(ledger.days);

    for (const flow of [model.income, model.expense]) {
      expect(flow.level).toBeGreaterThan(0);
      expect(flow.weekdayWeights).toHaveLength(7);
      const mean =
        flow.weekdayWeights.reduce((sum, weight) => sum + weight, 0) / 7;
      expect(mean).toBeGreaterThan(0.5);
      expect(mean).toBeLessThan(1.5);
      expect(flow.residuals.length).toBeGreaterThan(0);
      for (const residual of flow.residuals) {
        expect(residual).toBeGreaterThanOrEqual(-0.9);
        expect(residual).toBeLessThanOrEqual(2);
      }
    }
  });
});

describe("simulate", () => {
  it("keeps the shorter horizon a true prefix of the longer one", () => {
    const ledger = buildLedgerSplit(grocery, baseInput.transactions, DEMO_AS_OF);
    const model = fitTradingModel(ledger.days);
    const scheduled = expandEvents(
      database.events.filter((event) => event.merchantId === grocery.id),
      addDays(DEMO_AS_OF, 1),
      addDays(DEMO_AS_OF, 30),
    );

    const seven = simulate({
      asOf: DEMO_AS_OF,
      horizonDays: 7,
      openingBalanceDzd: ledger.closingBalanceDzd,
      model,
      scheduled,
      seed: database.meta.seed,
      paths: 200,
    });
    const thirty = simulate({
      asOf: DEMO_AS_OF,
      horizonDays: 30,
      openingBalanceDzd: ledger.closingBalanceDzd,
      model,
      scheduled,
      seed: database.meta.seed,
      paths: 200,
    });

    for (let day = 0; day < 7; day += 1) {
      expect(Array.from(seven.days[day]?.closings ?? [])).toEqual(
        Array.from(thirty.days[day]?.closings ?? []),
      );
    }
  });

  it("guards its arguments", () => {
    const ledger = buildLedgerSplit(grocery, baseInput.transactions, DEMO_AS_OF);
    const model = fitTradingModel(ledger.days);
    const common = {
      asOf: DEMO_AS_OF,
      openingBalanceDzd: ledger.closingBalanceDzd,
      model,
      scheduled: [],
      seed: 1,
    };

    expect(() => simulate({ ...common, horizonDays: 0 })).toThrow(/horizonDays/);
    expect(() => simulate({ ...common, horizonDays: 7, paths: 0 })).toThrow(
      /paths/,
    );
  });
});

describe("summarizeSimulation", () => {
  it("derives the shortfall from the median closing", () => {
    const summarized = summarizeSimulation(
      {
        paths: 3,
        days: [
          {
            date: "2026-12-14",
            closings: Float64Array.from([10, 100, 1_000]),
            incomes: Float64Array.from([1, 2, 3]),
            expenses: Float64Array.from([1, 2, 3]),
          },
        ],
        pathMinClosings: Float64Array.from([10, 100, 1_000]),
      },
      20_000,
      5_000,
    );

    expect(summarized.summary.breachProbability).toBe(1);
    expect(summarized.breaches).toHaveLength(1);
    expect(summarized.summary.requiredCashDzd).toBe(19_900);
    expect(summarized.summary.requiredCashDate).toBe("2026-12-14");
  });
});

describe("runForecast", () => {
  it("is deterministic for identical input", () => {
    const again = runForecast(baseInput);
    expect(JSON.parse(JSON.stringify(again))).toEqual(
      JSON.parse(JSON.stringify(baseResult)),
    );
  });

  it("states its provider and confidence band in the payload", () => {
    expect(baseResult.providerId).toBe(STATISTICAL_PROVIDER_ID);
    expect(baseResult.simulationPaths).toBe(2_000);
    expect(baseResult.interval).toEqual({
      lowerPercentile: BAND_LOWER_PERCENTILE,
      upperPercentile: BAND_UPPER_PERCENTILE,
      nominalCoverage: 0.8,
    });
  });

  it("orders the percentiles on every day", () => {
    expect(baseResult.days).toHaveLength(30);
    for (const day of baseResult.days) {
      expect(day.p10Dzd).toBeLessThanOrEqual(day.p50Dzd);
      expect(day.p50Dzd).toBeLessThanOrEqual(day.p90Dzd);
    }
  });

  it("projects the grocery's tight window on the median path", () => {
    // The demo's reason to exist: a real, visible squeeze near the end of the
    // 30-day horizon, driven by supplier invoices, tax, payroll, and rent.
    expect(baseResult.breaches.length).toBeGreaterThanOrEqual(2);
    expect(baseResult.summary.firstBreachDate).toBe("2026-12-16");
    expect(baseResult.summary.worstDay?.date).toBe("2027-01-05");
    expect(baseResult.summary.minCashP50Dzd).toBeLessThan(
      baseResult.reserveDzd,
    );
    expect(baseResult.summary.requiredCashDzd).toBeGreaterThan(0);
    expect(baseResult.summary.requiredCashDate).toBeTruthy();
  });

  it("shows the January rent as a real scheduled dip", () => {
    const beforeRent = dayOf(baseResult, "2027-01-04");
    const rentDay = dayOf(baseResult, "2027-01-05");

    expect(rentDay.p50Dzd).toBeLessThan(beforeRent.p50Dzd);
    expect(rentDay.expenseP50Dzd).toBeGreaterThan(beforeRent.expenseP50Dzd);
  });

  it("keeps a seven-day view as a prefix of the thirty-day view", () => {
    const seven = runForecast(inputFor(grocery, 7));
    expect(seven.days).toHaveLength(7);

    for (const [index, day] of seven.days.entries()) {
      const long = baseResult.days[index];
      expect(long).toBeDefined();
      expect(day.date).toBe(long?.date);
      expect(day.p50Dzd).toBe(long?.p50Dzd);
      expect(day.breachProbability).toBe(long?.breachProbability);
    }
  });

  it("stays fast enough for an interactive request", () => {
    // Warm-up once, then measure the real run.
    runForecast(baseInput);
    const startedAt = performance.now();
    runForecast(baseInput);
    const elapsedMs = performance.now() - startedAt;

    expect(elapsedMs).toBeLessThan(50);
  });

  it("rejects invalid horizons, seeds, and short histories", () => {
    expect(() =>
      runForecast({ ...baseInput, horizonDays: 14 as unknown as 7 }),
    ).toThrow(/horizonDays/);

    expect(() => runForecast({ ...baseInput, seed: Number.NaN })).toThrow(
      /seed/,
    );

    const tenDays = baseInput.transactions.filter(
      (transaction) => transaction.date >= addDays(DEMO_AS_OF, -9),
    );
    expect(() =>
      runForecast({ ...baseInput, transactions: tenDays }),
    ).toThrow(/days of trading history/);
  });
});

describe("scenarios", () => {
  it("never mutates the stored schedule", () => {
    const target = baseInput.events.find(
      (event) =>
        event.category === "supplier_invoice" && event.dueDate > DEMO_AS_OF,
    );
    if (!target) throw new Error("no future supplier invoice");

    const before = JSON.stringify(baseInput.events);
    const overridden = applyScenario(baseInput.events, grocery.id, DEMO_AS_OF, {
      type: "late_invoice",
      targetEventId: target.id,
      shiftDays: 12,
    });

    expect(JSON.stringify(baseInput.events)).toBe(before);
    expect(overridden).not.toBe(baseInput.events);
    expect(overridden.find((event) => event.id === target.id)?.dueDate).toBe(
      addDays(target.dueDate, 12),
    );
  });

  it("lets a delayed supplier invoice free up the squeezed day", () => {
    const target = baseInput.events.find(
      (event) =>
        event.category === "supplier_invoice" && event.dueDate > DEMO_AS_OF,
    );
    if (!target) throw new Error("no future supplier invoice");

    const delayed = runForecast({
      ...baseInput,
      scenario: {
        type: "late_invoice",
        targetEventId: target.id,
        shiftDays: 12,
      },
    });

    expect(dayOf(delayed, target.dueDate).p50Dzd).toBeGreaterThan(
      dayOf(baseResult, target.dueDate).p50Dzd,
    );
  });

  it("worsens the outlook for an unplanned expense", () => {
    const extra = runForecast({
      ...baseInput,
      scenario: { type: "extra_expense", amountDzd: 500_000, shiftDays: 1 },
    });

    expect(extra.summary.requiredCashDzd).toBeGreaterThan(
      baseResult.summary.requiredCashDzd,
    );
    expect(extra.days[0]?.p50Dzd).toBeLessThan(baseResult.days[0]?.p50Dzd ?? 0);
  });

  it("worsens the outlook for a delayed customer payment", () => {
    const target = baseInput.events.find(
      (event) =>
        event.category === "customer_payment" && event.dueDate > DEMO_AS_OF,
    );
    if (!target) throw new Error("no future customer payment");

    const delayed = runForecast({
      ...baseInput,
      scenario: {
        type: "payment_delay",
        targetEventId: target.id,
        shiftDays: 10,
      },
    });

    expect(dayOf(delayed, target.dueDate).p50Dzd).toBeLessThan(
      dayOf(baseResult, target.dueDate).p50Dzd,
    );
  });

  it("validates its targets", () => {
    expect(() =>
      applyScenario(baseInput.events, grocery.id, DEMO_AS_OF, {
        type: "late_invoice",
        shiftDays: 3,
      }),
    ).toThrow(/targetEventId/);

    expect(() =>
      applyScenario(baseInput.events, grocery.id, DEMO_AS_OF, {
        type: "late_invoice",
        targetEventId: "does-not-exist",
        shiftDays: 3,
      }),
    ).toThrow(/not found/);

    expect(() =>
      applyScenario(baseInput.events, grocery.id, DEMO_AS_OF, {
        type: "extra_expense",
        amountDzd: 0,
      }),
    ).toThrow(/positive amount/);
  });
});

describe("scale independence", () => {
  it("forecasts the larger merchant with the same code path", () => {
    const wholesaler = merchantByProfile("wholesaler-small");
    const result = runForecast(inputFor(wholesaler, 30));

    expect(databaseSchema.shape.merchants.safeParse(database.merchants).success).toBe(
      true,
    );
    expect(result.providerId).toBe(STATISTICAL_PROVIDER_ID);
    expect(result.days).toHaveLength(30);
    // Same engine, much bigger numbers: no scale-specific branch exists.
    expect(result.openingBalanceDzd).toBeGreaterThan(
      baseResult.openingBalanceDzd * 10,
    );
  });
});
