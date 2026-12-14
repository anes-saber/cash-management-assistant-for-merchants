import { describe, expect, it } from "vitest";

import { addDays } from "@/lib/dates";
import { expandEvents } from "@/lib/events/expand";
import { databaseSchema } from "@/lib/schemas";
import {
  DEFAULT_HISTORY_DAYS,
  DEMO_AS_OF,
  generateDemoDatabase,
} from "@/lib/seed/generate";

const database = generateDemoDatabase();

describe("generateDemoDatabase", () => {
  it("is byte-for-byte deterministic for the same seed", () => {
    expect(JSON.stringify(generateDemoDatabase())).toBe(
      JSON.stringify(database),
    );
  });

  it("validates against the persisted schema", () => {
    expect(() => databaseSchema.parse(database)).not.toThrow();
  });

  it("provides the required history, ending on the demo as-of date", () => {
    const dates = database.transactions
      .map((transaction) => transaction.date)
      .sort();
    expect(dates[0]).toBe(addDays(DEMO_AS_OF, -(DEFAULT_HISTORY_DAYS - 1)));
    expect(dates.at(-1)).toBe(DEMO_AS_OF);
  });

  it("uses positive integer DZD amounts and unique transaction ids", () => {
    for (const transaction of database.transactions) {
      expect(Number.isInteger(transaction.amountDzd)).toBe(true);
      expect(transaction.amountDzd).toBeGreaterThan(0);
    }

    const ids = new Set(
      database.transactions.map((transaction) => transaction.id),
    );
    expect(ids.size).toBe(database.transactions.length);
  });

  it("covers the data handoff checklist", () => {
    for (const merchant of database.merchants) {
      const events = database.events.filter(
        (event) => event.merchantId === merchant.id,
      );
      expect(
        events.some(
          (event) =>
            event.category === "rent" && event.recurrence === "monthly",
        ),
      ).toBe(true);
      expect(
        events.some(
          (event) =>
            event.category === "salary" && event.recurrence === "monthly",
        ),
      ).toBe(true);
    }

    expect(
      database.events.filter(
        (event) => event.category === "supplier_invoice",
      ).length,
    ).toBeGreaterThanOrEqual(3);

    expect(
      database.events.filter(
        (event) =>
          event.category === "customer_payment" && event.dueDate > DEMO_AS_OF,
      ).length,
    ).toBeGreaterThanOrEqual(2);

    expect(database.events.some((event) => event.lateProbability > 0)).toBe(
      true,
    );
  });

  it("puts a real pressure window in the grocery's next 30 days", () => {
    const grocery = database.merchants.find(
      (merchant) => merchant.profileId === "grocery-micro",
    );
    if (!grocery) throw new Error("grocery profile missing");

    const upcoming = expandEvents(
      database.events.filter((event) => event.merchantId === grocery.id),
      addDays(DEMO_AS_OF, 1),
      addDays(DEMO_AS_OF, 30),
    );

    expect(
      upcoming.filter((event) => event.category === "supplier_invoice").length,
    ).toBeGreaterThanOrEqual(3);
    expect(upcoming.some((event) => event.category === "rent")).toBe(true);
    expect(upcoming.some((event) => event.category === "salary")).toBe(true);
    expect(upcoming.some((event) => event.category === "tax")).toBe(true);
  });

  it("tags scheduled occurrences and never lets history go negative", () => {
    for (const transaction of database.transactions) {
      if (transaction.isScheduledEvent) {
        expect(transaction.eventId).toBeDefined();
      } else {
        expect(transaction.eventId).toBeUndefined();
      }
    }

    for (const merchant of database.merchants) {
      const byDate = new Map<string, number>();
      for (const transaction of database.transactions) {
        if (transaction.merchantId !== merchant.id) continue;
        const signed =
          transaction.type === "income"
            ? transaction.amountDzd
            : -transaction.amountDzd;
        byDate.set(
          transaction.date,
          (byDate.get(transaction.date) ?? 0) + signed,
        );
      }

      let balance = merchant.openingBalanceDzd;
      let minimum = balance;
      for (const date of [...byDate.keys()].sort()) {
        balance += byDate.get(date) ?? 0;
        minimum = Math.min(minimum, balance);
      }

      expect(minimum).toBeGreaterThanOrEqual(5_000);
      expect(balance).toBeGreaterThan(0);
    }
  });
});
