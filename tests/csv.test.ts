import { describe, expect, it } from "vitest";

import {
  parseCsv,
  parseTransactionCsv,
  transactionsToCsv,
} from "@/lib/csv";
import type { Transaction } from "@/lib/schemas";

const HEADER = "date,type,category,label,amount_dzd,method";

describe("parseCsv", () => {
  it("handles quoted commas, escaped quotes, and CRLF", () => {
    const table = parseCsv(
      `a,b,c\r\n1,"Sale, morning",2\r\n3,"He said ""hi""",4\r\n`,
    );

    expect(table).toEqual([
      ["a", "b", "c"],
      ["1", "Sale, morning", "2"],
      ["3", 'He said "hi"', "4"],
    ]);
  });

  it("keeps quoted newlines inside a field", () => {
    const table = parseCsv(`a,b\n1,"line one\nline two"\n`);
    expect(table[1]?.[1]).toBe("line one\nline two");
  });
});

describe("parseTransactionCsv", () => {
  it("accepts the contract with a BOM and blank lines", () => {
    const result = parseTransactionCsv(
      `\uFEFF${HEADER}\r\n2026-12-01,income,ventes,"Sale, morning",1234,cash\r\n\r\n2026-12-02,expense,charges_externes,Bags,500,card\r\n`,
    );

    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.dataRows).toBe(2);
    expect(result.rows).toEqual([
      {
        date: "2026-12-01",
        type: "income",
        category: "ventes",
        label: "Sale, morning",
        amount_dzd: 1234,
        method: "cash",
      },
      {
        date: "2026-12-02",
        type: "expense",
        category: "charges_externes",
        label: "Bags",
        amount_dzd: 500,
        method: "card",
      },
    ]);
  });

  it("maps columns by name, not position", () => {
    const result = parseTransactionCsv(
      `method,amount_dzd,label,category,type,date\ncash,250,Sale,ventes,income,2026-12-03\n`,
    );

    expect(result.errors).toEqual([]);
    expect(result.rows[0]).toMatchObject({
      date: "2026-12-03",
      amount_dzd: 250,
      method: "cash",
    });
  });

  it("reports row errors with line numbers", () => {
    const result = parseTransactionCsv(
      [
        HEADER,
        "2026-12-01,income,ventes,Good,100,cash",
        "2026-02-30,income,ventes,Bad date,100,cash",
        "2026-12-02,sale,ventes,Bad type,100,cash",
        "2026-12-03,income,ventes,Bad amount,12.5,cash",
        "2026-12-04,income,ventes,Bad method,100,cheque",
      ].join("\n"),
    );

    expect(result.rows).toHaveLength(1);
    expect(result.dataRows).toBe(5);
    expect(result.errors.map((error) => error.line)).toEqual([3, 4, 5, 6]);
  });

  it("rejects a file that is missing contract columns", () => {
    const result = parseTransactionCsv(
      "date,type,category,label,amount_dzd\n2026-12-01,income,ventes,Sale,100\n",
    );

    expect(result.rows).toHaveLength(0);
    expect(result.errors[0]?.message).toMatch(/Missing header column/);
  });

  it("warns about extra columns without blocking the import", () => {
    const result = parseTransactionCsv(
      `${HEADER},notes\n2026-12-01,income,ventes,Sale,100,cash,anything\n`,
    );

    expect(result.errors).toEqual([]);
    expect(result.warnings[0]?.message).toMatch(/Ignoring unknown column/);
    expect(result.rows).toHaveLength(1);
  });

  it("rejects empty files and header-only files", () => {
    expect(parseTransactionCsv("").errors[0]?.message).toMatch(/empty/i);
    expect(parseTransactionCsv(`${HEADER}\n`).errors[0]?.message).toMatch(
      /no data rows/i,
    );
  });
});

describe("transactionsToCsv", () => {
  it("round-trips through the parser", () => {
    const transactions: Transaction[] = [
      {
        id: "t-1",
        merchantId: "m-1",
        date: "2026-12-01",
        type: "income",
        category: "ventes",
        label: 'Sale, "special"',
        amountDzd: 1500,
        method: "cash",
        isScheduledEvent: false,
      },
      {
        id: "t-2",
        merchantId: "m-1",
        date: "2026-12-02",
        type: "expense",
        category: "achats",
        label: "Supplier",
        amountDzd: 9000,
        method: "transfer",
        isScheduledEvent: false,
      },
    ];

    const parsed = parseTransactionCsv(transactionsToCsv(transactions));
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows).toEqual([
      {
        date: "2026-12-01",
        type: "income",
        category: "ventes",
        label: 'Sale, "special"',
        amount_dzd: 1500,
        method: "cash",
      },
      {
        date: "2026-12-02",
        type: "expense",
        category: "achats",
        label: "Supplier",
        amount_dzd: 9000,
        method: "transfer",
      },
    ]);
  });
});
