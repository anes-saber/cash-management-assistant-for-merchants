import { describe, expect, it } from "vitest";

import { expandEvents } from "@/lib/events/expand";
import type { MerchantEvent } from "@/lib/schemas";

function makeEvent(overrides: Partial<MerchantEvent>): MerchantEvent {
  return {
    id: "ev-1",
    merchantId: "m-1",
    dueDate: "2026-01-31",
    direction: "out",
    category: "rent",
    amountDzd: 45_000,
    recurrence: "none",
    lateProbability: 0,
    status: "expected",
    ...overrides,
  };
}

describe("expandEvents", () => {
  it("never drifts month-end recurrences", () => {
    const dates = expandEvents(
      [makeEvent({ id: "rent", recurrence: "monthly" })],
      "2026-01-01",
      "2026-04-30",
    ).map((occurrence) => occurrence.dueDate);

    expect(dates).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
      "2026-04-30",
    ]);
  });

  it("handles February in a leap year", () => {
    const dates = expandEvents(
      [makeEvent({ dueDate: "2028-01-31", recurrence: "monthly" })],
      "2028-01-01",
      "2028-03-31",
    ).map((occurrence) => occurrence.dueDate);

    expect(dates).toEqual(["2028-01-31", "2028-02-29", "2028-03-31"]);
  });

  it("advances weekly recurrences from the anchor", () => {
    const dates = expandEvents(
      [makeEvent({ dueDate: "2026-12-01", recurrence: "weekly" })],
      "2026-12-01",
      "2026-12-20",
    ).map((occurrence) => occurrence.dueDate);

    expect(dates).toEqual(["2026-12-01", "2026-12-08", "2026-12-15"]);
  });

  it("starts inside the window when the anchor is older", () => {
    const dates = expandEvents(
      [makeEvent({ dueDate: "2026-01-31", recurrence: "monthly" })],
      "2026-02-01",
      "2026-03-31",
    ).map((occurrence) => occurrence.dueDate);

    expect(dates).toEqual(["2026-02-28", "2026-03-31"]);
  });

  it("applies one-off events only when they fall inside the window", () => {
    const event = makeEvent({ dueDate: "2027-01-05" });
    expect(expandEvents([event], "2026-12-14", "2027-01-12")).toHaveLength(1);
    expect(expandEvents([event], "2026-12-14", "2027-01-04")).toHaveLength(0);
  });

  it("returns nothing for an inverted window", () => {
    expect(
      expandEvents([makeEvent({})], "2026-12-31", "2026-12-01"),
    ).toEqual([]);
  });

  it("sorts occurrences by date then event id", () => {
    const occurrences = expandEvents(
      [
        makeEvent({ id: "b", dueDate: "2026-12-20" }),
        makeEvent({ id: "a", dueDate: "2026-12-20" }),
        makeEvent({ id: "c", dueDate: "2026-12-18" }),
      ],
      "2026-12-14",
      "2026-12-31",
    );

    expect(occurrences.map((occurrence) => occurrence.eventId)).toEqual([
      "c",
      "a",
      "b",
    ]);
  });

  it("keeps amount, direction, and late probability intact", () => {
    const occurrences = expandEvents(
      [
        makeEvent({
          direction: "in",
          category: "customer_payment",
          amountDzd: 350_000,
          lateProbability: 0.25,
        }),
      ],
      "2026-01-01",
      "2026-12-31",
    );

    expect(occurrences[0]).toMatchObject({
      direction: "in",
      category: "customer_payment",
      amountDzd: 350_000,
      lateProbability: 0.25,
    });
  });
});
