import { describe, expect, it } from "vitest";

import {
  csvEventRowSchema,
  csvTransactionRowSchema,
  dateOnlySchema,
  merchantSchema,
  transactionSchema,
  type Merchant,
} from "@/lib/schemas";

const merchant: Merchant = {
  id: "m-grocery",
  name: "Épicerie El Baraka",
  profileId: "grocery-micro",
  sector: "grocery",
  scale: "micro",
  openingBalanceDzd: 240_000,
  reserveDzd: 20_000,
  currency: "DZD",
  createdAt: "2026-12-13T09:00:00.000Z",
  dataProvenance: {
    origin: "local synthetic generator",
    generatorVersion: "c2-seed/1",
    generatedAt: "2026-12-13T09:00:00.000Z",
    fieldsSynthetic: ["all transactions", "all events"],
    license: "CC0-1.0 (synthetic)",
    preprocessing: "Generated directly in the persisted CSV schema.",
    notes: "Synthetic Algerian merchant history. Not real customer data.",
  },
};

describe("merchantSchema", () => {
  it("accepts a complete merchant", () => {
    expect(merchantSchema.parse(merchant)).toEqual(merchant);
  });

  it("rejects a merchant without DZD", () => {
    const result = merchantSchema.safeParse({ ...merchant, currency: "EUR" });
    expect(result.success).toBe(false);
  });
});

describe("dateOnlySchema", () => {
  it("accepts a real calendar date", () => {
    expect(dateOnlySchema.parse("2026-12-21")).toBe("2026-12-21");
  });

  it("rejects impossible calendar dates and timestamps", () => {
    expect(dateOnlySchema.safeParse("2026-02-30").success).toBe(false);
    expect(dateOnlySchema.safeParse("2026-12-21T00:00:00Z").success).toBe(false);
    expect(dateOnlySchema.safeParse("21/12/2026").success).toBe(false);
  });
});

describe("amount validation", () => {
  const transaction = {
    id: "t1",
    merchantId: "m-grocery",
    date: "2026-12-01",
    type: "expense" as const,
    category: "rent",
    label: "Monthly rent",
    amountDzd: 45_000,
    method: "cash" as const,
    isScheduledEvent: true,
  };

  it("accepts a scheduled rent transaction", () => {
    expect(transactionSchema.safeParse(transaction).success).toBe(true);
  });

  it("rejects zero, negative, and fractional DZD amounts", () => {
    expect(
      transactionSchema.safeParse({ ...transaction, amountDzd: 0 }).success,
    ).toBe(false);
    expect(
      transactionSchema.safeParse({ ...transaction, amountDzd: -1 }).success,
    ).toBe(false);
    expect(
      transactionSchema.safeParse({ ...transaction, amountDzd: 12.5 }).success,
    ).toBe(false);
  });
});

describe("CSV contract", () => {
  it("parses a transaction row in the agreed shape", () => {
    const row = csvTransactionRowSchema.parse({
      date: "2026-12-13",
      type: "income",
      category: "sales",
      label: "Counter sales",
      amount_dzd: 18_400,
      method: "cash",
    });
    expect(row.amount_dzd).toBe(18_400);
  });

  it("parses an event row in the agreed shape", () => {
    const row = csvEventRowSchema.parse({
      due_date: "2027-01-05",
      direction: "out",
      category: "rent",
      amount_dzd: 45_000,
      recurrence: "monthly",
      late_probability: 0,
    });
    expect(row.recurrence).toBe("monthly");
  });

  it("rejects late probability outside 0..1", () => {
    expect(
      csvEventRowSchema.safeParse({
        due_date: "2027-01-05",
        direction: "out",
        category: "rent",
        amount_dzd: 45_000,
        recurrence: "monthly",
        late_probability: 1.5,
      }).success,
    ).toBe(false);
  });
});
