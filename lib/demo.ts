import { cache } from "react";

import { addDays, diffDays } from "@/lib/dates";
import { DatabaseUnavailableError, readDatabase } from "@/lib/db";
import { expandEvents, type EventOccurrence } from "@/lib/events/expand";
import { runForecast } from "@/lib/forecast/engine";
import type { Database, Merchant } from "@/lib/schemas";
import { SCALE_LABELS, SECTOR_LABELS } from "@/lib/labels";
import type { ForecastResult, MerchantChoice } from "@/lib/types";

/**
 * Server-only access to the seeded demo. Pages never import the store directly:
 * this module picks the merchant, derives `asOf` from the ledger, and hands the
 * pages the same forecast payload the CLI prints.
 */

export interface DemoView {
  database: Database;
  merchant: Merchant;
  merchants: MerchantChoice[];
  asOf: string;
  historyStartDate: string;
  historyDays: number;
  transactionCount: number;
  closingBalanceDzd: number;
  forecast7: ForecastResult;
  forecast30: ForecastResult;
  upcoming30: EventOccurrence[];
}

const loadDatabase = cache(async (): Promise<Database | null> => {
  try {
    return await readDatabase();
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) return null;
    throw error;
  }
});

function toChoice(merchant: Merchant): MerchantChoice {
  return {
    id: merchant.id,
    profileId: merchant.profileId,
    name: merchant.name,
    detail: `${SCALE_LABELS[merchant.scale]} · ${SECTOR_LABELS[merchant.sector]}`,
    reserveDzd: merchant.reserveDzd,
  };
}

/** Merchant list for the shell switcher; empty before the store is seeded. */
export async function getMerchantChoices(): Promise<MerchantChoice[]> {
  const database = await loadDatabase();
  if (!database) return [];
  return database.merchants.map(toChoice);
}

export const getDemoView = cache(
  async (requested?: string): Promise<DemoView | null> => {
    const database = await loadDatabase();
    if (!database || database.merchants.length === 0) return null;

    const merchant =
      database.merchants.find(
        (candidate) =>
          candidate.id === requested || candidate.profileId === requested,
      ) ?? database.merchants[0];

    if (!merchant) return null;

    const transactions = database.transactions.filter(
      (transaction) => transaction.merchantId === merchant.id,
    );
    if (transactions.length === 0) return null;

    const events = database.events.filter(
      (event) => event.merchantId === merchant.id,
    );

    let historyStartDate = transactions[0]?.date ?? "";
    let asOf = historyStartDate;
    for (const transaction of transactions) {
      if (transaction.date < historyStartDate) {
        historyStartDate = transaction.date;
      }
      if (transaction.date > asOf) asOf = transaction.date;
    }

    const input = {
      merchant,
      transactions,
      events,
      asOf,
      seed: database.meta.seed,
    };
    const forecast7 = runForecast({ ...input, horizonDays: 7 });
    const forecast30 = runForecast({ ...input, horizonDays: 30 });

    return {
      database,
      merchant,
      merchants: database.merchants.map(toChoice),
      asOf,
      historyStartDate,
      historyDays: diffDays(historyStartDate, asOf) + 1,
      transactionCount: transactions.length,
      closingBalanceDzd: forecast30.openingBalanceDzd,
      forecast7,
      forecast30,
      upcoming30: expandEvents(events, addDays(asOf, 1), addDays(asOf, 30)),
    };
  },
);
