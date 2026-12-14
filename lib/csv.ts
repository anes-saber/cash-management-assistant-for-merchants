import {
  CSV_TRANSACTION_HEADERS,
  csvTransactionRowSchema,
  type CsvTransactionRow,
  type Transaction,
} from "@/lib/schemas";

/**
 * The CSV contract with the AI/data teammate (roadmap §5). Parsing is strict
 * about headers and row values, but tolerant of BOMs, CRLF, blank lines, and
 * quoted fields — the file may come from a spreadsheet.
 */

export interface CsvError {
  line: number;
  message: string;
}

export interface TransactionCsvParseResult {
  rows: CsvTransactionRow[];
  errors: CsvError[];
  warnings: CsvError[];
  /** Data rows seen, including invalid ones and excluding blank lines. */
  dataRows: number;
}

const HEADER_SET = new Set<string>(CSV_TRANSACTION_HEADERS);
const MAX_REPORTED_ERRORS = 25;

/** RFC-4180-style parser: quoted commas, escaped quotes, and quoted newlines. */
export function parseCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];

    if (inQuotes) {
      if (character === '"') {
        if (input[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"') {
      inQuotes = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\r") {
      // Ignore; the following \n ends the row.
    } else if (character === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

export function parseTransactionCsv(text: string): TransactionCsvParseResult {
  const errors: CsvError[] = [];
  const warnings: CsvError[] = [];
  const rows: CsvTransactionRow[] = [];
  const table = parseCsv(text);

  const header = table[0]?.map((cell) => cell.trim());
  if (!header || header.length === 0) {
    return {
      rows,
      errors: [{ line: 1, message: "The file is empty." }],
      warnings,
      dataRows: 0,
    };
  }

  const headerIndex = new Map<string, number>();
  for (const [index, name] of header.entries()) {
    if (name) headerIndex.set(name, index);
  }

  const missing = CSV_TRANSACTION_HEADERS.filter(
    (name) => !headerIndex.has(name),
  );
  if (missing.length > 0) {
    return {
      rows,
      errors: [
        {
          line: 1,
          message: `Missing header column(s): ${missing.join(", ")}. Expected: ${CSV_TRANSACTION_HEADERS.join(", ")}.`,
        },
      ],
      warnings,
      dataRows: 0,
    };
  }

  const unknown = header.filter((name) => name && !HEADER_SET.has(name));
  let dataRows = 0;
  let truncated = false;

  for (let index = 1; index < table.length; index += 1) {
    const row = table[index] ?? [];
    if (row.every((cell) => cell.trim() === "")) continue;
    dataRows += 1;

    const value = (name: (typeof CSV_TRANSACTION_HEADERS)[number]) => {
      const column = headerIndex.get(name) ?? -1;
      return column >= 0 ? (row[column] ?? "").trim() : "";
    };

    const amountText = value("amount_dzd").replace(/[,\s]/g, "");
    const candidate = {
      date: value("date"),
      type: value("type"),
      category: value("category"),
      label: value("label"),
      amount_dzd: /^\d+$/.test(amountText) ? Number(amountText) : Number.NaN,
      method: value("method"),
    };

    const parsed = csvTransactionRowSchema.safeParse(candidate);
    if (!parsed.success) {
      if (errors.length < MAX_REPORTED_ERRORS) {
        errors.push({
          line: index + 1,
          message: parsed.error.issues
            .map(
              (issue) =>
                `${issue.path.join(".") || "row"}: ${issue.message}`,
            )
            .join("; "),
        });
      } else {
        truncated = true;
      }
      continue;
    }

    rows.push(parsed.data);
  }

  if (truncated) {
    errors.push({
      line: 0,
      message: "Further row errors were not listed.",
    });
  }

  if (dataRows === 0 && errors.length === 0) {
    errors.push({ line: 1, message: "The file has no data rows." });
  }

  if (unknown.length > 0) {
    // Extra columns are ignored rather than rejected, so a teammate can add
    // notes without breaking the import. The contract columns still validate.
    warnings.push({
      line: 1,
      message: `Ignoring unknown column(s): ${unknown.join(", ")}.`,
    });
  }

  return { rows, errors, warnings, dataRows };
}

const ALWAYS_QUOTE = /[",\n\r]/;

function escapeCsv(value: string): string {
  return ALWAYS_QUOTE.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/** Round-trips observed trading rows into the agreed CSV contract. */
export function transactionsToCsv(
  transactions: readonly Transaction[],
): string {
  const lines = [CSV_TRANSACTION_HEADERS.join(",")];
  for (const transaction of transactions) {
    lines.push(
      [
        transaction.date,
        transaction.type,
        transaction.category,
        transaction.label,
        String(transaction.amountDzd),
        transaction.method,
      ]
        .map(escapeCsv)
        .join(","),
    );
  }
  return `${lines.join("\n")}\n`;
}
