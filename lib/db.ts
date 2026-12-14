import { promises as fs } from "node:fs";
import path from "node:path";

import { databaseSchema, type Database } from "@/lib/schemas";

const DATA_DIR = path.join(process.cwd(), "data");
export const DB_PATH = path.join(DATA_DIR, "db.json");

/** The demo store has not been seeded yet; pages render their empty state. */
export class DatabaseUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseUnavailableError";
  }
}

/**
 * The demo store: one JSON file, validated on read and write, replaced
 * atomically so a crash mid-write cannot corrupt the only copy.
 */
export async function readDatabase(): Promise<Database> {
  let raw: string;
  try {
    raw = await fs.readFile(DB_PATH, "utf8");
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      throw new DatabaseUnavailableError(
        `No datastore at ${DB_PATH}. Run \`npm run seed\` to generate the demo ledger.`,
      );
    }
    throw error;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`${DB_PATH} is not valid JSON. Re-run \`npm run seed\`.`);
  }

  return databaseSchema.parse(parsed);
}

export async function writeDatabase(database: Database): Promise<void> {
  const validated = databaseSchema.parse(database);
  await fs.mkdir(DATA_DIR, { recursive: true });

  const temporaryPath = path.join(
    DATA_DIR,
    `db.${process.pid}.${Date.now()}.tmp.json`,
  );
  const payload = `${JSON.stringify(validated, null, 2)}\n`;

  await fs.writeFile(temporaryPath, payload, "utf8");
  await fs.rename(temporaryPath, DB_PATH);
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
