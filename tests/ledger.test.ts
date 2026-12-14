import { describe, expect, it } from "vitest";

import {
  importTradingTransactions,
  runningBalances,
  setMerchantReserve,
  sortTransactions,
  upsertTransaction,
  type TransactionDraft,
} from "@/lib/ledger";
import type {
  Database,
  Merchant,
  MerchantEvent,
  Transaction,
} from "@/lib/schemas";

const merchant: Merchant = {
  id: "m-test",
  name: "Test Merchant",
  profileId: "test-profile",
  sector: "grocery",
  scale: "micro",
  openingBalanceDzd: 100_000,
  reserveDzd: 20_000,
  currency: "DZD",
  createdAt: "2026-01-01T00:00:00.000Z",
  dataProvenance: {
    origin: "test",
    generatorVersion: "test/1",
    generatedAt: "2026-01-01T00:00:00.000Z",
    fieldsSynthetic: ["all"],
    license: "CC0-1.0",
    preprocessing: "none",
    notes: "",
  },
};

const scheduled: Transaction = {
  id: "m-test-tx-sched-20261205-0000",
  merchantId: merchant.id,
  date: "2026-12-05",
  type: "expense",
  category: "loyers",
  label: "Rent",
  amountDzd: 45_000,
  method: "transfer",
  isScheduledEvent: true,
  eventId: "m-test-ev-rent",
};

const event: MerchantEvent = {
  id: "m-test-ev-rent",
  merchantId: merchant.id,
  dueDate: "2026-12-05",
  direction: "out",
  category: "rent",
  amountDzd: 45_000,
  recurrence: "monthly",
  lateProbability: 0,
  status: "paid",
  label: "Rent",
};

function baseDatabase(transactions: Transaction[] = [scheduled]): Database {
  return {
    merchants: [merchant],
    transactions,
    events: [event],
    scenarios: [],
    meta: {
      seed: 1,
      generatorVersion: "test/1",
      generatedAt: "2026-01-01T00:00:00.000Z",
    },
  };
}

const sale: TransactionDraft = {
  date: "2026-12-10",
  type: "income",
  category: "ventes",
  label: "Counter sale",
  amountDzd: 12_000,
  method: "cash",
};

describe("upsertTransaction", () => {
  it("adds a trading transaction with a unique, date-scoped id", () => {
    const first = upsertTransaction(baseDatabase(), merchant.id, sale);
    const second = upsertTransaction(first.database, merchant.id, {
      ...sale,
      amountDzd: 3_000,
    });

    expect(first.transaction.isScheduledEvent).toBe(false);
    expect(first.transaction.id).toBe("m-test-tx-20261210-00001");
    expect(second.transaction.id).toBe("m-test-tx-20261210-00002");
    expect(second.database.transactions).toHaveLength(3);
  });

  it("updates an existing row without changing its id", () => {
    const created = upsertTransaction(baseDatabase(), merchant.id, sale);
    const updated = upsertTransaction(
      created.database,
      merchant.id,
      { ...sale, label: "Corrected sale", amountDzd: 9_500 },
      created.transaction.id,
    );

    expect(updated.transaction.id).toBe(created.transaction.id);
    expect(updated.transaction.label).toBe("Corrected sale");
    expect(
      updated.database.transactions.find(
        (transaction) => transaction.id === created.transaction.id,
      )?.amountDzd,
    ).toBe(9_500);
  });

  it("refuses to edit scheduled occurrences", () => {
    expect(() =>
      upsertTransaction(
        baseDatabase(),
        merchant.id,
        { ...sale, date: scheduled.date },
        scheduled.id,
      ),
    ).toThrow(/Schedule page/);
  });

  it("rejects an unknown merchant and invalid amounts", () => {
    expect(() =>
      upsertTransaction(baseDatabase(), "m-missing", sale),
    ).toThrow(/Unknown merchant/);

    expect(() =>
      upsertTransaction(baseDatabase(), merchant.id, {
        ...sale,
        amountDzd: 0,
      }),
    ).toThrow();
  });

  it("keeps transactions sorted by date then id", () => {
    const result = upsertTransaction(baseDatabase(), merchant.id, sale);
    const dates = result.database.transactions.map(
      (transaction) => transaction.date,
    );
    expect(dates).toEqual([...dates].sort());
    expect(
      result.database.transactions.map((transaction) => transaction.id),
    ).toEqual(
      sortTransactions(result.database.transactions).map(
        (transaction) => transaction.id,
      ),
    );
  });
});

describe("importTradingTransactions", () => {
  const drafts: TransactionDraft[] = [
    { ...sale, date: "2026-12-01", amountDzd: 1_000 },
    { ...sale, date: "2026-12-02", amountDzd: 2_000 },
    { ...sale, date: "2026-12-03", amountDzd: 3_000 },
  ];

  it("appends imported rows and leaves scheduled history alone", () => {
    const result = importTradingTransactions(
      baseDatabase(),
      merchant.id,
      drafts,
      "append",
    );

    expect(result.imported).toBe(3);
    expect(result.database.transactions).toHaveLength(4);
    expect(
      result.database.transactions.filter(
        (transaction) => transaction.isScheduledEvent,
      ),
    ).toHaveLength(1);
    expect(
      result.database.transactions.every(
        (transaction) =>
          transaction.isScheduledEvent ||
          transaction.id.startsWith("m-test-imp-"),
      ),
    ).toBe(true);
  });

  it("replaces only trading history in replace mode", () => {
    const withTrading = baseDatabase([
      scheduled,
      {
        id: "m-test-tx-20261201-00001",
        merchantId: merchant.id,
        date: "2026-12-01",
        type: "income",
        category: "ventes",
        label: "Old sale",
        amountDzd: 500,
        method: "cash",
        isScheduledEvent: false,
      },
    ]);

    const result = importTradingTransactions(
      withTrading,
      merchant.id,
      drafts,
      "replace",
    );

    expect(result.imported).toBe(3);
    expect(
      result.database.transactions.filter(
        (transaction) => !transaction.isScheduledEvent,
      ),
    ).toHaveLength(3);
    expect(
      result.database.transactions.some(
        (transaction) => transaction.id === "m-test-tx-20261201-00001",
      ),
    ).toBe(false);
    expect(
      result.database.transactions.find(
        (transaction) => transaction.id === scheduled.id,
      ),
    ).toBeDefined();
  });
});

describe("setMerchantReserve", () => {
  it("updates the target merchant and rejects invalid values", () => {
    const updated = setMerchantReserve(baseDatabase(), merchant.id, 35_000);
    expect(updated.merchants[0]?.reserveDzd).toBe(35_000);

    expect(() =>
      setMerchantReserve(baseDatabase(), merchant.id, -1),
    ).toThrow(/non-negative integer/);
    expect(() =>
      setMerchantReserve(baseDatabase(), merchant.id, 1.5),
    ).toThrow(/non-negative integer/);
  });
});

describe("runningBalances", () => {
  it("includes opening balance and every earlier transaction", () => {
    const transactions: Transaction[] = [
      {
        id: "a",
        merchantId: merchant.id,
        date: "2026-12-01",
        type: "income",
        category: "ventes",
        label: "Sale",
        amountDzd: 10_000,
        method: "cash",
        isScheduledEvent: false,
      },
      {
        id: "b",
        merchantId: merchant.id,
        date: "2026-12-05",
        type: "expense",
        category: "loyers",
        label: "Rent",
        amountDzd: 45_000,
        method: "transfer",
        isScheduledEvent: true,
      },
    ];

    const balances = runningBalances(100_000, transactions);
    expect(balances.get("a")).toBe(110_000);
    expect(balances.get("b")).toBe(65_000);
  });
});
