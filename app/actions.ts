"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";

import { parseTransactionCsv } from "@/lib/csv";
import { readDatabase, writeDatabase } from "@/lib/db";
import {
  importTradingTransactions,
  setMerchantReserve,
  upsertTransaction,
  type ImportMode,
  type TransactionDraft,
} from "@/lib/ledger";
import type { PaymentMethod, TransactionType } from "@/lib/schemas";

const MAX_CSV_BYTES = 5 * 1024 * 1024;

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function safePath(value: string, fallback: string): string {
  return value.startsWith("/") && !value.startsWith("//") ? value : fallback;
}

function withParam(path: string, name: string, value: string): string {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${name}=${encodeURIComponent(value)}`;
}

function describeError(error: unknown): string {
  if (error instanceof ZodError) {
    return error.issues
      .map((issue) => {
        const field = issue.path.join(".");
        return field ? `${field}: ${issue.message}` : issue.message;
      })
      .join("; ");
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}

function ledgerPath(profileId: string): string {
  return `/ledger?merchant=${encodeURIComponent(profileId)}`;
}

export async function saveTransactionAction(formData: FormData): Promise<void> {
  const merchantId = text(formData, "merchantId");
  const profileId = text(formData, "profileId");
  const id = text(formData, "id") || undefined;
  const returnPath = safePath(
    text(formData, "returnPath"),
    ledgerPath(profileId),
  );

  let error: string | null = null;
  try {
    const database = await readDatabase();
    const draft: TransactionDraft = {
      date: text(formData, "date"),
      type: text(formData, "type") as TransactionType,
      category: text(formData, "category"),
      label: text(formData, "label"),
      amountDzd: Number(text(formData, "amountDzd").replace(/[,\s]/g, "")),
      method: text(formData, "method") as PaymentMethod,
    };
    const result = upsertTransaction(database, merchantId, draft, id);
    await writeDatabase(result.database);
  } catch (cause) {
    error = describeError(cause);
  }

  if (error) redirect(withParam(returnPath, "error", error));

  revalidatePath("/", "layout");
  redirect(withParam(returnPath, id ? "updated" : "saved", "1"));
}

export async function importCsvAction(formData: FormData): Promise<void> {
  const merchantId = text(formData, "merchantId");
  const profileId = text(formData, "profileId");
  const returnPath = safePath(
    text(formData, "returnPath"),
    ledgerPath(profileId),
  );
  const mode: ImportMode =
    text(formData, "mode") === "replace" ? "replace" : "append";

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    redirect(withParam(returnPath, "error", "Choose a CSV file to import."));
  }
  if (file.size > MAX_CSV_BYTES) {
    redirect(
      withParam(
        returnPath,
        "error",
        "The file is larger than 5 MB. Split it into smaller imports.",
      ),
    );
  }

  let error: string | null = null;
  let imported = 0;

  try {
    const parsed = parseTransactionCsv(await file.text());
    if (parsed.errors.length > 0) {
      const first = parsed.errors[0];
      const where = first && first.line > 0 ? `Line ${first.line}: ` : "";
      const more =
        parsed.errors.length > 1
          ? ` (${parsed.errors.length} errors reported)`
          : "";
      throw new Error(`${where}${first?.message ?? "Invalid CSV."}${more}`);
    }

    const drafts: TransactionDraft[] = parsed.rows.map((row) => ({
      date: row.date,
      type: row.type,
      category: row.category,
      label: row.label,
      amountDzd: row.amount_dzd,
      method: row.method,
    }));

    const database = await readDatabase();
    const result = importTradingTransactions(
      database,
      merchantId,
      drafts,
      mode,
    );
    await writeDatabase(result.database);
    imported = result.imported;
  } catch (cause) {
    error = describeError(cause);
  }

  if (error) redirect(withParam(returnPath, "error", error));

  revalidatePath("/", "layout");
  redirect(
    withParam(
      withParam(returnPath, "imported", String(imported)),
      "mode",
      mode,
    ),
  );
}

export async function updateReserveAction(formData: FormData): Promise<void> {
  const merchantId = text(formData, "merchantId");
  const returnTo = safePath(text(formData, "returnTo"), "/");
  const reserveDzd = Number(text(formData, "reserveDzd").replace(/[,\s]/g, ""));

  let error: string | null = null;
  try {
    const database = await readDatabase();
    const updated = setMerchantReserve(database, merchantId, reserveDzd);
    await writeDatabase(updated);
  } catch (cause) {
    error = describeError(cause);
  }

  if (error) redirect(withParam(returnTo, "error", error));

  revalidatePath("/", "layout");
  redirect(withParam(returnTo, "reserveSaved", "1"));
}
