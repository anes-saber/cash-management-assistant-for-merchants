import { describe, expect, it } from "vitest";

import { diffDays } from "@/lib/dates";
import { parseTransactionCsv, transactionsToCsv } from "@/lib/csv";
import { runForecast } from "@/lib/forecast/engine";
import { importTradingTransactions, type TransactionDraft } from "@/lib/ledger";
import { generateDemoDatabase, DEMO_AS_OF } from "@/lib/seed/generate";

describe("full-history CSV import (M4 gate)", () => {
  const database = generateDemoDatabase();
  const grocery = database.merchants.find(
    (merchant) => merchant.profileId === "grocery-micro",
  );
  if (!grocery) throw new Error("grocery profile missing");

  const trading = database.transactions.filter(
    (transaction) =>
      transaction.merchantId === grocery.id && !transaction.isScheduledEvent,
  );
  const csv = transactionsToCsv(trading);

  it("exports and parses a 150+ day, high-count contract file", () => {
    const startedAt = performance.now();
    const parsed = parseTransactionCsv(csv);
    const elapsedMs = performance.now() - startedAt;

    expect(parsed.errors).toEqual([]);
    expect(parsed.warnings).toEqual([]);
    expect(parsed.dataRows).toBe(trading.length);
    expect(parsed.rows).toHaveLength(trading.length);

    // The gate: not a toy 150-row file. The grocery produces thousands of rows
    // across the full generated history.
    expect(parsed.rows.length).toBeGreaterThan(1_000);

    const dates = parsed.rows.map((row) => row.date).sort();
    const first = dates[0] ?? "";
    const last = dates[dates.length - 1] ?? "";
    expect(diffDays(first, last) + 1).toBeGreaterThanOrEqual(150);

    // Parsing thousands of rows stays interactive.
    expect(elapsedMs).toBeLessThan(2_000);
  });

  it("replaces trading history without changing the forecast", () => {
    const parsed = parseTransactionCsv(csv);
    const drafts: TransactionDraft[] = parsed.rows.map((row) => ({
      date: row.date,
      type: row.type,
      category: row.category,
      label: row.label,
      amountDzd: row.amount_dzd,
      method: row.method,
    }));

    const replaced = importTradingTransactions(
      database,
      grocery.id,
      drafts,
      "replace",
    );

    const events = database.events.filter(
      (event) => event.merchantId === grocery.id,
    );
    const before = runForecast({
      merchant: grocery,
      transactions: database.transactions.filter(
        (transaction) => transaction.merchantId === grocery.id,
      ),
      events,
      asOf: DEMO_AS_OF,
      horizonDays: 30,
      seed: database.meta.seed,
    });
    const after = runForecast({
      merchant: grocery,
      transactions: replaced.database.transactions.filter(
        (transaction) => transaction.merchantId === grocery.id,
      ),
      events,
      asOf: DEMO_AS_OF,
      horizonDays: 30,
      seed: database.meta.seed,
    });

    expect(after.days.map((day) => day.p50Dzd)).toEqual(
      before.days.map((day) => day.p50Dzd),
    );
    expect(after.summary.firstBreachDate).toBe(before.summary.firstBreachDate);
    expect(
      replaced.database.transactions.filter(
        (transaction) =>
          transaction.merchantId === grocery.id &&
          transaction.isScheduledEvent,
      ),
    ).toHaveLength(
      database.transactions.filter(
        (transaction) =>
          transaction.merchantId === grocery.id &&
          transaction.isScheduledEvent,
      ).length,
    );
  });
});
