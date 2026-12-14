import { compareDates } from "@/lib/dates";
import {
  transactionSchema,
  type Database,
  type PaymentMethod,
  type Transaction,
  type TransactionType,
} from "@/lib/schemas";

/**
 * Pure mutations on a database value. Server Actions read the store, call one
 * of these, and write the result atomically. Keeping the rules here makes them
 * testable without touching the filesystem.
 */

export interface TransactionDraft {
  date: string;
  type: TransactionType;
  category: string;
  label: string;
  amountDzd: number;
  method: PaymentMethod;
}

export type ImportMode = "append" | "replace";

export function findMerchant(database: Database, merchantId: string) {
  const merchant = database.merchants.find(
    (candidate) => candidate.id === merchantId,
  );
  if (!merchant) throw new Error(`Unknown merchant: ${merchantId}`);
  return merchant;
}

export function sortTransactions(
  transactions: readonly Transaction[],
): Transaction[] {
  return [...transactions].sort(
    (a, b) => compareDates(a.date, b.date) || a.id.localeCompare(b.id),
  );
}

function nextOrdinal(database: Database, prefix: string): number {
  let maximum = 0;
  for (const transaction of database.transactions) {
    if (!transaction.id.startsWith(prefix)) continue;
    const tail = Number(transaction.id.slice(prefix.length));
    if (Number.isInteger(tail) && tail > maximum) maximum = tail;
  }
  return maximum + 1;
}

function buildTransaction(
  merchantId: string,
  draft: TransactionDraft,
  id: string,
): Transaction {
  return transactionSchema.parse({
    id,
    merchantId,
    date: draft.date,
    type: draft.type,
    category: draft.category,
    label: draft.label,
    amountDzd: draft.amountDzd,
    method: draft.method,
    isScheduledEvent: false,
  });
}

/** Adds a transaction, or replaces one by id when `id` is provided. */
export function upsertTransaction(
  database: Database,
  merchantId: string,
  draft: TransactionDraft,
  id?: string,
): { database: Database; transaction: Transaction } {
  findMerchant(database, merchantId);

  if (id) {
    const existing = database.transactions.find(
      (transaction) => transaction.id === id && transaction.merchantId === merchantId,
    );
    if (!existing) {
      throw new Error(`Transaction ${id} was not found for this merchant.`);
    }
    if (existing.isScheduledEvent) {
      throw new Error(
        "Scheduled occurrences are managed on the Schedule page, not the ledger.",
      );
    }

    const updated = buildTransaction(merchantId, draft, id);
    return {
      database: {
        ...database,
        transactions: sortTransactions(
          database.transactions.map((transaction) =>
            transaction.id === id ? updated : transaction,
          ),
        ),
      },
      transaction: updated,
    };
  }

  const prefix = `${merchantId}-tx-${draft.date.replaceAll("-", "")}-`;
  const newId = `${prefix}${String(
    nextOrdinal(database, prefix),
  ).padStart(5, "0")}`;
  const created = buildTransaction(merchantId, draft, newId);

  return {
    database: {
      ...database,
      transactions: sortTransactions([...database.transactions, created]),
    },
    transaction: created,
  };
}

/**
 * CSV import. `replace` swaps the merchant's observed trading history while
 * keeping scheduled occurrences, so a full-history file can be re-imported
 * without double counting.
 */
export function importTradingTransactions(
  database: Database,
  merchantId: string,
  drafts: readonly TransactionDraft[],
  mode: ImportMode,
): { database: Database; imported: number } {
  findMerchant(database, merchantId);

  const retained =
    mode === "replace"
      ? database.transactions.filter(
          (transaction) =>
            !(
              transaction.merchantId === merchantId &&
              !transaction.isScheduledEvent
            ),
        )
      : database.transactions;

  const prefix = `${merchantId}-imp-`;
  let ordinal = nextOrdinal(database, prefix);
  const imported = drafts.map((draft) => {
    const id = `${prefix}${String(ordinal).padStart(5, "0")}`;
    ordinal += 1;
    return buildTransaction(merchantId, draft, id);
  });

  return {
    database: {
      ...database,
      transactions: sortTransactions([...retained, ...imported]),
    },
    imported: imported.length,
  };
}

export function setMerchantReserve(
  database: Database,
  merchantId: string,
  reserveDzd: number,
): Database {
  findMerchant(database, merchantId);
  if (!Number.isInteger(reserveDzd) || reserveDzd < 0) {
    throw new Error("Reserve must be a non-negative integer in DZD.");
  }

  return {
    ...database,
    merchants: database.merchants.map((merchant) =>
      merchant.id === merchantId ? { ...merchant, reserveDzd } : merchant,
    ),
  };
}

/**
 * Running balance after each transaction, keyed by transaction id. The view
 * shows the balance even when the table is filtered or paginated.
 */
export function runningBalances(
  merchantOpeningBalanceDzd: number,
  transactions: readonly Transaction[],
): Map<string, number> {
  let balance = merchantOpeningBalanceDzd;
  const balances = new Map<string, number>();
  for (const transaction of sortTransactions(transactions)) {
    balance +=
      transaction.type === "income"
        ? transaction.amountDzd
        : -transaction.amountDzd;
    balances.set(transaction.id, balance);
  }
  return balances;
}
