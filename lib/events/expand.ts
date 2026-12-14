import type {
  EventCategory,
  EventDirection,
  MerchantEvent,
  Recurrence,
} from "@/lib/schemas";
import { addDays, addMonthsClamped, compareDates } from "@/lib/dates";

export interface EventOccurrence {
  eventId: string;
  dueDate: string;
  direction: EventDirection;
  category: EventCategory;
  amountDzd: number;
  lateProbability: number;
  recurrence: Recurrence;
  label?: string;
}

/**
 * Expands recurring events into dated occurrences inside [from, to].
 *
 * This is the single materialization function used by the generator, the
 * forecaster, and the backtest. Nothing else is allowed to turn a recurrence
 * into dates, which keeps scheduled flows from being counted twice or with
 * look-ahead.
 */
export function expandEvents(
  events: readonly MerchantEvent[],
  from: string,
  to: string,
): EventOccurrence[] {
  if (compareDates(from, to) > 0) return [];

  const occurrences: EventOccurrence[] = [];

  for (const event of events) {
    for (const dueDate of occurrenceDates(event, from, to)) {
      occurrences.push({
        eventId: event.id,
        dueDate,
        direction: event.direction,
        category: event.category,
        amountDzd: event.amountDzd,
        lateProbability: event.lateProbability,
        recurrence: event.recurrence,
        label: event.label,
      });
    }
  }

  return occurrences.sort(
    (a, b) =>
      compareDates(a.dueDate, b.dueDate) ||
      a.eventId.localeCompare(b.eventId),
  );
}

function* occurrenceDates(
  event: MerchantEvent,
  from: string,
  to: string,
): Generator<string> {
  if (event.recurrence === "none") {
    if (
      compareDates(event.dueDate, from) >= 0 &&
      compareDates(event.dueDate, to) <= 0
    ) {
      yield event.dueDate;
    }
    return;
  }

  if (event.recurrence === "weekly") {
    let current = event.dueDate;
    let guard = 0;
    while (compareDates(current, from) < 0 && guard < 10_000) {
      current = addDays(current, 7);
      guard += 1;
    }
    while (compareDates(current, to) <= 0 && guard < 10_000) {
      yield current;
      current = addDays(current, 7);
      guard += 1;
    }
    return;
  }

  // Monthly: always step from the original anchor so the day-of-month does
  // not drift after a short month (Jan 31 → Feb 28 → Mar 31).
  let months = 0;
  let current = event.dueDate;
  let guard = 0;
  while (compareDates(current, from) < 0 && guard < 1_000) {
    months += 1;
    current = addMonthsClamped(event.dueDate, months);
    guard += 1;
  }
  while (compareDates(current, to) <= 0 && guard < 1_000) {
    yield current;
    months += 1;
    current = addMonthsClamped(event.dueDate, months);
    guard += 1;
  }
}
