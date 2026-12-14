import { promises as fs } from "node:fs";
import path from "node:path";

import { transactionsToCsv } from "@/lib/csv";
import { diffDays, formatHumanDate } from "@/lib/dates";
import { readDatabase } from "@/lib/db";

/**
 * Produces the reference import file: the grocery's full observed trading
 * history in the agreed CSV contract. Uploading it with "Replace trading
 * history" reproduces the seeded forecast exactly.
 */
const database = await readDatabase();
const merchant = database.merchants.find(
  (candidate) => candidate.profileId === "grocery-micro",
);
if (!merchant) throw new Error("grocery-micro merchant is not seeded");

const trading = database.transactions.filter(
  (transaction) =>
    transaction.merchantId === merchant.id && !transaction.isScheduledEvent,
);
if (trading.length === 0) throw new Error("no trading history to export");

const csv = transactionsToCsv(trading);
const directory = path.join(process.cwd(), "data", "imports");
const file = path.join(directory, "grocery-micro-history.csv");
await fs.mkdir(directory, { recursive: true });
await fs.writeFile(file, csv, "utf8");

const dates = trading.map((transaction) => transaction.date).sort();
const first = dates[0] ?? "";
const last = dates[dates.length - 1] ?? "";
const bytes = Buffer.byteLength(csv, "utf8");

console.log(`Wrote ${file}`);
console.log(
  `  ${trading.length} rows · ${formatHumanDate(first)} → ${formatHumanDate(last)} · ${diffDays(first, last) + 1} days · ${(bytes / 1024).toFixed(0)} KiB`,
);
