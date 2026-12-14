import { DEMO_SEED, GENERATOR_VERSION, MIN_HISTORY_DAYS } from "@/lib/constants";
import {
  addDays,
  compareDates,
  dayOfWeek,
  eachDay,
  firstOnOrAfter,
  isWithin,
  makeDate,
  monthOfYear,
  yearOf,
} from "@/lib/dates";
import { expandEvents, type EventOccurrence } from "@/lib/events/expand";
import { clamp, createRng, standardNormal, uniform, type Rng } from "@/lib/rng";
import type {
  Database,
  EventCategory,
  Merchant,
  MerchantEvent,
  Transaction,
} from "@/lib/schemas";
import {
  DEMO_PROFILE_IDS,
  getProfile,
  type MerchantProfile,
} from "@/lib/seed/profiles";

/** The demo "today": history ends here, the forecast starts the next day. */
export const DEMO_AS_OF = "2026-12-13";
export const DEFAULT_HISTORY_DAYS = 180;

const EVENT_BUFFER_DAYS = 60;
const HISTORY_CASH_FLOOR_DZD = 5_000;

export interface GenerateOptions {
  seed?: number;
  asOf?: string;
  historyDays?: number;
}

interface MerchantWindow {
  seed: number;
  asOf: string;
  startDate: string;
}

interface SeededMerchant {
  merchant: Merchant;
  transactions: Transaction[];
  events: MerchantEvent[];
}

const MISC_EXPENSE_LABELS = [
  "Packaging and bags",
  "Transport and delivery",
  "Cleaning supplies",
  "Utilities top-up",
  "Small repairs",
] as const;

const SCHEDULED_CATEGORY: Record<EventCategory, string> = {
  rent: "loyers",
  salary: "salaires",
  supplier_invoice: "achats",
  customer_payment: "clients",
  tax: "impots",
  other: "autres",
};

export function generateDemoDatabase(options: GenerateOptions = {}): Database {
  const seed = options.seed ?? DEMO_SEED;
  const asOf = options.asOf ?? DEMO_AS_OF;
  const historyDays = options.historyDays ?? DEFAULT_HISTORY_DAYS;

  if (historyDays < MIN_HISTORY_DAYS) {
    throw new Error(
      `historyDays must be at least ${MIN_HISTORY_DAYS}; got ${historyDays}`,
    );
  }

  const startDate = addDays(asOf, -(historyDays - 1));
  const merchants: Merchant[] = [];
  const transactions: Transaction[] = [];
  const events: MerchantEvent[] = [];

  for (const profileId of DEMO_PROFILE_IDS) {
    const profile = getProfile(profileId);
    const seeded = generateMerchant(profile, { seed, asOf, startDate });
    merchants.push(seeded.merchant);
    transactions.push(...seeded.transactions);
    events.push(...seeded.events);
  }

  return {
    merchants,
    transactions,
    events,
    scenarios: [],
    meta: {
      seed,
      generatorVersion: GENERATOR_VERSION,
      generatedAt: `${asOf}T09:00:00.000Z`,
    },
  };
}

function generateMerchant(
  profile: MerchantProfile,
  window: MerchantWindow,
): SeededMerchant {
  const merchantId = `m-${profile.id}`;
  const events = buildEventSchedule(profile, merchantId, window);
  const tradingFlow = generateTradingFlow(profile, merchantId, window);

  // Historical scheduled occurrences are transactions too. The forecaster
  // splits them out of the trading series, so they are never counted twice.
  const historyOccurrences = expandEvents(
    events,
    window.startDate,
    window.asOf,
  );
  const scheduledFlow = historyOccurrences.map((occurrence, index) =>
    occurrenceToTransaction(merchantId, occurrence, index),
  );

  const transactions = [...tradingFlow, ...scheduledFlow].sort(
    (a, b) => compareDates(a.date, b.date) || a.id.localeCompare(b.id),
  );

  const minimumCumulative = endOfDayCumulativeMin(transactions);
  const openingBalanceDzd = Math.max(
    profile.openingBalanceDzd,
    HISTORY_CASH_FLOOR_DZD - minimumCumulative,
  );

  const generatedAt = `${window.asOf}T09:00:00.000Z`;
  const merchant: Merchant = {
    id: merchantId,
    name: profile.merchantName,
    profileId: profile.id,
    sector: profile.sector,
    scale: profile.scale,
    openingBalanceDzd,
    reserveDzd: profile.reserveDzd,
    currency: "DZD",
    createdAt: generatedAt,
    dataProvenance: {
      origin: "Local deterministic synthetic generator",
      generatorVersion: GENERATOR_VERSION,
      generatedAt,
      fieldsSynthetic: [
        "merchant identity",
        "all transactions",
        "all scheduled events",
        "opening balance",
        "reserve",
      ],
      license: "CC0-1.0 — synthetic, no real persons or businesses",
      preprocessing:
        "Generated directly in the persisted CSV schema; integer DZD; UTC date-only.",
      notes:
        "Contains a deliberately tight liquidity window so the demo can show a projected breach. Not representative of the Algerian merchant population.",
    },
  };

  return { merchant, transactions, events };
}

function generateTradingFlow(
  profile: MerchantProfile,
  merchantId: string,
  window: MerchantWindow,
): Transaction[] {
  const rng = createRng(window.seed, `${profile.id}:trading`);
  const transactions: Transaction[] = [];
  let sequence = 0;

  for (const [index, date] of eachDay(window.startDate, window.asOf).entries()) {
    const weekdayWeight = profile.weekdayWeights[dayOfWeek(date)] ?? 1;
    const seasonal = profile.monthlySeasonality[monthOfYear(date) - 1] ?? 1;
    const trend = 1 + profile.demandTrendPerDay * index;
    const dayNoise = clamp(
      1 + standardNormal(rng) * profile.volatility * 0.7,
      0.45,
      1.8,
    );

    const count = Math.max(
      3,
      Math.round(
        profile.dailyIncomeTxCount * weekdayWeight * seasonal * trend * dayNoise,
      ),
    );
    const expectedTicket =
      profile.avgTicketDzd * weekdayWeight * seasonal * trend * dayNoise;

    let incomeTotal = 0;
    for (let item = 0; item < count; item += 1) {
      const jitter = clamp(
        1 + standardNormal(rng) * profile.volatility,
        0.35,
        2.2,
      );
      const amountDzd = Math.max(1, Math.round(expectedTicket * jitter));
      incomeTotal += amountDzd;
      const method = pickSaleMethod(rng, profile, amountDzd);

      transactions.push({
        id: transactionId(merchantId, date, sequence),
        merchantId,
        date,
        type: "income",
        category: "ventes",
        label: saleLabel(method),
        amountDzd,
        method,
        isScheduledEvent: false,
      });
      sequence += 1;
    }

    const expenseRatio =
      profile.miscExpenseRatio *
      clamp(1 + standardNormal(rng) * 0.25, 0.5, 1.8);
    const expenseTotal = Math.round(incomeTotal * expenseRatio);
    const expenseCount = Math.max(1, Math.round(count / 6));
    const weights = Array.from({ length: expenseCount }, () => 0.4 + rng());
    const weightSum = weights.reduce((sum, weight) => sum + weight, 0);

    let allocated = 0;
    for (let item = 0; item < expenseCount; item += 1) {
      const amountDzd =
        item === expenseCount - 1
          ? Math.max(1, expenseTotal - allocated)
          : Math.max(
              1,
              Math.round(expenseTotal * ((weights[item] ?? 1) / weightSum)),
            );
      allocated += amountDzd;

      transactions.push({
        id: transactionId(merchantId, date, sequence),
        merchantId,
        date,
        type: "expense",
        category: "charges_externes",
        label: MISC_EXPENSE_LABELS[Math.floor(rng() * MISC_EXPENSE_LABELS.length)] ?? "Operating cost",
        amountDzd,
        method: amountDzd >= 5_000 ? "transfer" : "cash",
        isScheduledEvent: false,
      });
      sequence += 1;
    }
  }

  return transactions;
}

function buildEventSchedule(
  profile: MerchantProfile,
  merchantId: string,
  window: MerchantWindow,
): MerchantEvent[] {
  const rng = createRng(window.seed, `${profile.id}:events`);
  const endDate = addDays(window.asOf, EVENT_BUFFER_DAYS);
  const events: MerchantEvent[] = [];

  events.push({
    id: `${merchantId}-ev-rent`,
    merchantId,
    dueDate: firstOnOrAfter(window.startDate, profile.rent.dayOfMonth),
    direction: "out",
    category: "rent",
    amountDzd: profile.rent.amountDzd,
    recurrence: "monthly",
    lateProbability: 0,
    status: "expected",
    label: "Rent — premises",
  });

  events.push({
    id: `${merchantId}-ev-payroll`,
    merchantId,
    dueDate: firstOnOrAfter(window.startDate, profile.payroll.dayOfMonth),
    direction: "out",
    category: "salary",
    amountDzd: profile.payroll.amountDzd,
    recurrence: "monthly",
    lateProbability: 0,
    status: "expected",
    label: `Payroll — ${profile.staffCount} staff`,
  });

  let supplierIndex = 0;
  for (;;) {
    const dueDate = addDays(
      window.startDate,
      profile.supplier.firstOffsetDays +
        supplierIndex * profile.supplier.cadenceDays,
    );
    if (compareDates(dueDate, endDate) > 0) break;

    const amountDzd = Math.max(
      1,
      Math.round(
        profile.supplier.amountDzd *
          uniform(
            rng,
            1 - profile.supplier.variability,
            1 + profile.supplier.variability,
          ),
      ),
    );

    events.push({
      id: `${merchantId}-ev-supplier-${String(supplierIndex + 1).padStart(3, "0")}`,
      merchantId,
      dueDate,
      direction: "out",
      category: "supplier_invoice",
      amountDzd,
      recurrence: "none",
      lateProbability: 0,
      status: compareDates(dueDate, window.asOf) <= 0 ? "paid" : "expected",
      label: profile.supplier.label,
    });

    supplierIndex += 1;
    if (supplierIndex > 500) break;
  }

  if (profile.tax) {
    for (let year = yearOf(window.startDate); year <= yearOf(endDate); year += 1) {
      for (const month of profile.tax.months) {
        const dueDate = makeDate(year, month, profile.tax.dayOfMonth);
        if (!isWithin(dueDate, window.startDate, endDate)) continue;

        events.push({
          id: `${merchantId}-ev-tax-${year}-${String(month).padStart(2, "0")}`,
          merchantId,
          dueDate,
          direction: "out",
          category: "tax",
          amountDzd: profile.tax.amountDzd,
          recurrence: "none",
          lateProbability: 0,
          status: compareDates(dueDate, window.asOf) <= 0 ? "paid" : "expected",
          label: "Quarterly tax",
        });
      }
    }
  }

  if (profile.preDemoOutflow) {
    const dueDate = addDays(window.asOf, -profile.preDemoOutflow.daysBeforeAsOf);
    events.push({
      id: `${merchantId}-ev-predemo-outflow`,
      merchantId,
      dueDate,
      direction: "out",
      category: "other",
      amountDzd: profile.preDemoOutflow.amountDzd,
      recurrence: "none",
      lateProbability: 0,
      status: "paid",
      label: profile.preDemoOutflow.label,
    });
  }

  profile.customerPayments.forEach((payment, index) => {
    const dueDate = addDays(window.asOf, payment.offsetDays);
    if (!isWithin(dueDate, window.startDate, endDate)) return;

    events.push({
      id: `${merchantId}-ev-customer-${index + 1}`,
      merchantId,
      dueDate,
      direction: "in",
      category: "customer_payment",
      amountDzd: payment.amountDzd,
      recurrence: "none",
      lateProbability: payment.lateProbability,
      status: "expected",
      label: payment.label ?? "Expected customer payment",
    });
  });

  return events.sort(
    (a, b) => compareDates(a.dueDate, b.dueDate) || a.id.localeCompare(b.id),
  );
}

function occurrenceToTransaction(
  merchantId: string,
  occurrence: EventOccurrence,
  index: number,
): Transaction {
  return {
    id: `${merchantId}-tx-sched-${occurrence.dueDate.replaceAll("-", "")}-${String(index).padStart(4, "0")}`,
    merchantId,
    date: occurrence.dueDate,
    type: occurrence.direction === "in" ? "income" : "expense",
    category: SCHEDULED_CATEGORY[occurrence.category],
    label: occurrence.label ?? `Scheduled ${occurrence.category}`,
    amountDzd: occurrence.amountDzd,
    method: "transfer",
    isScheduledEvent: true,
    eventId: occurrence.eventId,
  };
}

function transactionId(
  merchantId: string,
  date: string,
  sequence: number,
): string {
  return `${merchantId}-tx-${date.replaceAll("-", "")}-${String(sequence).padStart(5, "0")}`;
}

function pickSaleMethod(
  rng: Rng,
  profile: MerchantProfile,
  amountDzd: number,
) {
  if (rng() < profile.cashShare) return "cash" as const;
  if (amountDzd >= 50_000) return "transfer" as const;
  return rng() < 0.5 ? ("card" as const) : ("qr" as const);
}

function saleLabel(method: "cash" | "card" | "qr" | "transfer"): string {
  switch (method) {
    case "cash":
      return "Counter sale";
    case "card":
      return "Card sale";
    case "qr":
      return "QR sale";
    case "transfer":
      return "Transfer receipt";
  }
}

/** Lowest end-of-day cumulative net flow (≤ 0), used to keep history solvent. */
function endOfDayCumulativeMin(transactions: readonly Transaction[]): number {
  const byDate = new Map<string, number>();
  for (const transaction of transactions) {
    const signed =
      transaction.type === "income"
        ? transaction.amountDzd
        : -transaction.amountDzd;
    byDate.set(transaction.date, (byDate.get(transaction.date) ?? 0) + signed);
  }

  let cumulative = 0;
  let minimum = 0;
  for (const date of [...byDate.keys()].sort()) {
    cumulative += byDate.get(date) ?? 0;
    if (cumulative < minimum) minimum = cumulative;
  }
  return minimum;
}
