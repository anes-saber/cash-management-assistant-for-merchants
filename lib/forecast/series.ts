import { eachDay } from "@/lib/dates";
import type { Merchant, Transaction } from "@/lib/schemas";

/**
 * Categories that are scheduled by nature, independent of the boolean tag.
 * The tag remains authoritative for supplier invoices, whose French category
 * (`achats`) can also describe everyday purchases.
 */
const SCHEDULED_CATEGORY_TOKENS = new Set([
  "loyers",
  "salaires",
  "impots",
  "fournisseurs",
  "clients",
  "rent",
  "salary",
  "supplier_invoice",
  "tax",
  "customer_payment",
]);

export interface DailyFlow {
  date: string;
  tradingIncomeDzd: number;
  tradingExpenseDzd: number;
  scheduledIncomeDzd: number;
  scheduledExpenseDzd: number;
  tradingNetDzd: number;
  netDzd: number;
}

export interface LedgerSplit {
  startDate: string;
  endDate: string;
  /** Balance before the first observed day. */
  openingBalanceDzd: number;
  /** Balance at the end of `endDate` — the forecast's starting point. */
  closingBalanceDzd: number;
  days: DailyFlow[];
  tradingNetDzd: number;
  scheduledNetDzd: number;
}

export function isScheduledTransaction(transaction: Transaction): boolean {
  return (
    transaction.isScheduledEvent ||
    SCHEDULED_CATEGORY_TOKENS.has(transaction.category.toLowerCase())
  );
}

/**
 * Step 1 of the engine: split the observed ledger into trading flow and
 * scheduled flow. Scheduled history is never re-added to the trading series —
 * that is the double-counting guard.
 */
export function buildLedgerSplit(
  merchant: Merchant,
  transactions: readonly Transaction[],
  asOf: string,
): LedgerSplit {
  const history = transactions.filter(
    (transaction) =>
      transaction.merchantId === merchant.id && transaction.date <= asOf,
  );

  if (history.length === 0) {
    throw new Error(
      `No transactions for merchant ${merchant.id} on or before ${asOf}.`,
    );
  }

  let startDate = history[0]?.date ?? asOf;
  for (const transaction of history) {
    if (transaction.date < startDate) startDate = transaction.date;
  }

  const days: DailyFlow[] = eachDay(startDate, asOf).map((date) => ({
    date,
    tradingIncomeDzd: 0,
    tradingExpenseDzd: 0,
    scheduledIncomeDzd: 0,
    scheduledExpenseDzd: 0,
    tradingNetDzd: 0,
    netDzd: 0,
  }));
  const byDate = new Map(days.map((day) => [day.date, day]));

  for (const transaction of history) {
    if (!Number.isInteger(transaction.amountDzd) || transaction.amountDzd <= 0) {
      throw new Error(
        `Transaction ${transaction.id} has an invalid amount: ${transaction.amountDzd}`,
      );
    }

    const day = byDate.get(transaction.date);
    if (!day) continue;

    const isIncome = transaction.type === "income";
    if (isScheduledTransaction(transaction)) {
      if (isIncome) day.scheduledIncomeDzd += transaction.amountDzd;
      else day.scheduledExpenseDzd += transaction.amountDzd;
    } else if (isIncome) {
      day.tradingIncomeDzd += transaction.amountDzd;
    } else {
      day.tradingExpenseDzd += transaction.amountDzd;
    }
  }

  let tradingNetDzd = 0;
  let scheduledNetDzd = 0;
  for (const day of days) {
    day.tradingNetDzd = day.tradingIncomeDzd - day.tradingExpenseDzd;
    day.netDzd =
      day.tradingNetDzd + day.scheduledIncomeDzd - day.scheduledExpenseDzd;
    tradingNetDzd += day.tradingNetDzd;
    scheduledNetDzd += day.scheduledIncomeDzd - day.scheduledExpenseDzd;
  }

  return {
    startDate,
    endDate: asOf,
    openingBalanceDzd: merchant.openingBalanceDzd,
    closingBalanceDzd:
      merchant.openingBalanceDzd + tradingNetDzd + scheduledNetDzd,
    days,
    tradingNetDzd,
    scheduledNetDzd,
  };
}
