import { addDays, compareDates } from "@/lib/dates";
import type { MerchantEvent } from "@/lib/schemas";
import type { ScenarioOverride } from "@/lib/types";

/**
 * Scenarios are overrides on a copy. The stored ledger and schedule are never
 * mutated, and no event is ever marked paid here (roadmap §8).
 */
export function applyScenario(
  events: readonly MerchantEvent[],
  merchantId: string,
  asOf: string,
  scenario: ScenarioOverride,
): MerchantEvent[] {
  switch (scenario.type) {
    case "late_invoice":
      return shiftTarget(events, merchantId, asOf, scenario, "supplier_invoice");
    case "payment_delay":
      return shiftTarget(events, merchantId, asOf, scenario, "customer_payment");
    case "extra_expense":
      return addExtraExpense(events, merchantId, asOf, scenario);
  }
}

function shiftTarget(
  events: readonly MerchantEvent[],
  merchantId: string,
  asOf: string,
  scenario: ScenarioOverride,
  expectedCategory: "supplier_invoice" | "customer_payment",
): MerchantEvent[] {
  if (!scenario.targetEventId) {
    throw new Error(`Scenario ${scenario.type} requires targetEventId.`);
  }
  const shiftDays = scenario.shiftDays ?? 0;
  if (!Number.isInteger(shiftDays) || shiftDays < 0) {
    throw new Error("shiftDays must be a non-negative integer.");
  }

  const target = events.find((event) => event.id === scenario.targetEventId);
  if (!target) {
    throw new Error(`Scenario target ${scenario.targetEventId} not found.`);
  }
  if (target.merchantId !== merchantId) {
    throw new Error("Scenario target belongs to a different merchant.");
  }
  if (target.category !== expectedCategory) {
    throw new Error(
      `Scenario ${scenario.type} expects a ${expectedCategory} event; got ${target.category}.`,
    );
  }
  if (
    target.recurrence === "none" &&
    compareDates(target.dueDate, asOf) <= 0
  ) {
    throw new Error("Scenario target must be a future event.");
  }

  return events.map((event) =>
    event.id === target.id
      ? { ...event, dueDate: addDays(event.dueDate, shiftDays) }
      : event,
  );
}

function addExtraExpense(
  events: readonly MerchantEvent[],
  merchantId: string,
  asOf: string,
  scenario: ScenarioOverride,
): MerchantEvent[] {
  if (!scenario.amountDzd || scenario.amountDzd <= 0) {
    throw new Error("Scenario extra_expense requires a positive amountDzd.");
  }
  const offset = scenario.shiftDays && scenario.shiftDays > 0
    ? scenario.shiftDays
    : 1;

  return [
    ...events,
    {
      id: "scenario-extra-expense",
      merchantId,
      dueDate: addDays(asOf, offset),
      direction: "out",
      category: "other",
      amountDzd: scenario.amountDzd,
      recurrence: "none",
      lateProbability: 0,
      status: "expected",
      label: "Unplanned expense (scenario)",
    },
  ];
}
