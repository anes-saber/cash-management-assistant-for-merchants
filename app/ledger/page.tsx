import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Database,
  FileUp,
  Pencil,
  ReceiptText,
} from "lucide-react";

import { importCsvAction } from "@/app/actions";
import { TransactionForm } from "@/components/ledger/transaction-form";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { cn } from "@/lib/cn";
import { compareDates, formatHumanDate } from "@/lib/dates";
import { getDemoView, type DemoView } from "@/lib/demo";
import { runningBalances } from "@/lib/ledger";
import { formatDzd } from "@/lib/money";
import type { Transaction } from "@/lib/schemas";

export const metadata = { title: "Ledger" };

const PAGE_SIZE = 50;

type SearchParams = Promise<{
  merchant?: string | string[];
  page?: string | string[];
  edit?: string | string[];
  saved?: string | string[];
  updated?: string | string[];
  imported?: string | string[];
  mode?: string | string[];
  error?: string | string[];
}>;

function one(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

export default async function LedgerPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const view = await getDemoView(one(params.merchant));

  if (!view) {
    return (
      <>
        <PageHeader
          eyebrow="Ledger"
          title="Observed cash history"
          description="Every dated income and expense in DZD, one row per transaction, with a running balance."
        />
        <EmptyState
          icon={ReceiptText}
          title="No ledger yet"
          body="Seed the demo ledger to inspect transactions, record new ones, and import the agreed CSV contract."
        >
          <code className="rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-100">
            npm run seed
          </code>
        </EmptyState>
      </>
    );
  }

  return <LedgerContent view={view} params={params} />;
}

function LedgerContent({
  view,
  params,
}: {
  view: DemoView;
  params: Awaited<SearchParams>;
}) {
  const profileId = view.merchant.profileId;
  const basePath = `/ledger?merchant=${encodeURIComponent(profileId)}`;
  const transactions = view.database.transactions.filter(
    (transaction) => transaction.merchantId === view.merchant.id,
  );
  const balances = runningBalances(
    view.merchant.openingBalanceDzd,
    transactions,
  );

  const newestFirst = [...transactions].sort(
    (a, b) => compareDates(b.date, a.date) || b.id.localeCompare(a.id),
  );
  const pageCount = Math.max(1, Math.ceil(newestFirst.length / PAGE_SIZE));
  const requestedPage = Number.parseInt(one(params.page) ?? "1", 10);
  const page = Number.isFinite(requestedPage)
    ? Math.min(pageCount, Math.max(1, requestedPage))
    : 1;
  const start = (page - 1) * PAGE_SIZE;
  const rows = newestFirst.slice(start, start + PAGE_SIZE);

  const editId = one(params.edit);
  const editing = editId
    ? transactions.find(
        (transaction) =>
          transaction.id === editId && !transaction.isScheduledEvent,
      )
    : undefined;

  const error = one(params.error);
  const saved = one(params.saved) === "1";
  const updated = one(params.updated) === "1";
  const imported = one(params.imported);
  const importMode = one(params.mode);

  return (
    <>
      <PageHeader
        eyebrow="Ledger"
        title="Observed cash history"
        description={`${view.merchant.name} · ${view.transactionCount} transactions from ${formatHumanDate(view.historyStartDate)} to ${formatHumanDate(view.asOf)}.`}
        actions={
          <a
            href="#transaction-form"
            className="inline-flex items-center rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
          >
            {editing ? "Editing a row" : "Add a transaction"}
          </a>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Opening balance"
          value={formatDzd(view.merchant.openingBalanceDzd)}
          hint={`Before ${formatHumanDate(view.historyStartDate)}`}
        />
        <StatCard
          label="Closing balance"
          value={formatDzd(view.closingBalanceDzd)}
          hint={`After ${formatHumanDate(view.asOf)}`}
        />
        <StatCard
          label="Transactions"
          value={String(view.transactionCount)}
          hint={`${view.historyDays} days of history`}
        />
        <StatCard
          label="Reserve"
          value={formatDzd(view.merchant.reserveDzd)}
          hint="Used by every breach check"
        />
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          <span className="font-semibold">Could not save:</span> {error}
        </div>
      ) : null}

      {saved || updated ? (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <span className="font-semibold">
            {updated ? "Transaction updated." : "Transaction added."}
          </span>{" "}
          The dashboard and forecast now use the revised ledger.
        </div>
      ) : null}

      {imported ? (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <span className="font-semibold">
            Imported {imported} rows
            {importMode === "replace" ? " and replaced trading history" : ""}.
          </span>{" "}
          Scheduled events were left untouched; the forecast was recomputed.
        </div>
      ) : null}

      <section className="surface mt-4 p-5" id="transaction-form">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              {editing ? "Edit transaction" : "Add a transaction"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Dated, integer DZD. A saved edit changes the forecast immediately.
            </p>
          </div>
          {editing ? (
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
              Editing {formatHumanDate(editing.date)}
            </span>
          ) : null}
        </div>
        <div className="mt-4">
          <TransactionForm
            merchantId={view.merchant.id}
            profileId={profileId}
            defaultDate={view.asOf}
            transaction={editing}
            returnPath={basePath}
            cancelHref={`${basePath}#transaction-form`}
          />
        </div>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="surface p-5 lg:col-span-2">
          <div className="flex items-center gap-2">
            <FileUp className="size-4 text-slate-500" aria-hidden />
            <h2 className="text-sm font-semibold text-slate-900">
              Import a CSV
            </h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Header contract:{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 text-[10px] text-slate-700">
              date,type,category,label,amount_dzd,method
            </code>
            . Append adds rows; replace swaps only the observed trading history
            and keeps scheduled events.
          </p>
          <form
            action={importCsvAction}
            className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end"
          >
            <input type="hidden" name="merchantId" value={view.merchant.id} />
            <input type="hidden" name="profileId" value={profileId} />
            <input type="hidden" name="returnPath" value={basePath} />
            <label className="min-w-0 flex-1">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                CSV file
              </span>
              <input
                type="file"
                name="file"
                accept=".csv,text/csv"
                required
                className="block w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-900 file:px-2.5 file:py-1.5 file:text-[11px] file:font-semibold file:text-white"
              />
            </label>
            <label>
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Mode
              </span>
              <select
                name="mode"
                defaultValue="append"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500"
              >
                <option value="append">Append rows</option>
                <option value="replace">Replace trading history</option>
              </select>
            </label>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
            >
              Import
            </button>
          </form>
        </section>

        <section className="surface p-5">
          <div className="flex items-center gap-2">
            <Database className="size-4 text-slate-500" aria-hidden />
            <h2 className="text-sm font-semibold text-slate-900">
              Provenance
            </h2>
          </div>
          <dl className="mt-3 space-y-2 text-[11px] leading-relaxed">
            <div>
              <dt className="font-semibold text-slate-700">Origin</dt>
              <dd className="text-slate-500">
                {view.merchant.dataProvenance.origin}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-700">Version</dt>
              <dd className="text-slate-500">
                {view.merchant.dataProvenance.generatorVersion} · generated{" "}
                {view.merchant.dataProvenance.generatedAt.slice(0, 10)}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-700">Synthetic fields</dt>
              <dd className="text-slate-500">
                {view.merchant.dataProvenance.fieldsSynthetic.join(", ")}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-700">License</dt>
              <dd className="text-slate-500">
                {view.merchant.dataProvenance.license}
              </dd>
            </div>
          </dl>
          <p className="mt-3 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
            {view.merchant.dataProvenance.notes}
          </p>
        </section>
      </div>

      <section className="surface mt-4 overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Transactions
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Newest first. Running balance includes every earlier row.
            </p>
          </div>
          <span className="text-[11px] text-slate-500">
            {newestFirst.length === 0
              ? "No rows"
              : `${start + 1}–${Math.min(start + PAGE_SIZE, newestFirst.length)} of ${newestFirst.length}`}
          </span>
        </div>

        {rows.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={ReceiptText}
              title="No transactions for this merchant"
              body="Add one above, or import the agreed CSV contract."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
                  <th scope="col" className="px-5 py-2.5 font-semibold">
                    Date
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">
                    Label
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">
                    Category
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">
                    Method
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                    Amount
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                    Balance after
                  </th>
                  <th scope="col" className="px-5 py-2.5 text-right font-semibold">
                    Edit
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((transaction) => (
                  <LedgerRow
                    key={transaction.id}
                    transaction={transaction}
                    balanceAfter={balances.get(transaction.id)}
                    editHref={`${basePath}&page=${page}&edit=${encodeURIComponent(transaction.id)}#transaction-form`}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-5 py-3 text-xs">
          {page > 1 ? (
            <Link
              href={`${basePath}&page=${page - 1}`}
              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="size-3.5" aria-hidden />
              Previous
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1 text-slate-300">
              <ArrowLeft className="size-3.5" aria-hidden />
              Previous
            </span>
          )}
          <span className="text-slate-500">
            Page {page} of {pageCount}
          </span>
          {page < pageCount ? (
            <Link
              href={`${basePath}&page=${page + 1}`}
              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900"
            >
              Next
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1 text-slate-300">
              Next
              <ArrowRight className="size-3.5" aria-hidden />
            </span>
          )}
        </div>
      </section>
    </>
  );
}

function LedgerRow({
  transaction,
  balanceAfter,
  editHref,
}: {
  transaction: Transaction;
  balanceAfter: number | undefined;
  editHref: string;
}) {
  const income = transaction.type === "income";

  return (
    <tr className="transition-colors hover:bg-slate-50">
      <td className="whitespace-nowrap px-5 py-2.5 text-slate-700">
        {formatHumanDate(transaction.date)}
      </td>
      <td className="max-w-[260px] truncate px-3 py-2.5">
        <span className="text-slate-800">{transaction.label}</span>
        {transaction.isScheduledEvent ? (
          <span className="ml-2 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
            scheduled
          </span>
        ) : null}
      </td>
      <td className="px-3 py-2.5 text-slate-500">
        {transaction.category}
      </td>
      <td className="px-3 py-2.5 capitalize text-slate-500">
        {transaction.method}
      </td>
      <td
        className={cn(
          "whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums",
          income ? "text-emerald-700" : "text-slate-800",
        )}
      >
        {income ? "+" : "−"}
        {formatDzd(transaction.amountDzd)}
      </td>
      <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-slate-600">
        {balanceAfter === undefined ? "—" : formatDzd(balanceAfter)}
      </td>
      <td className="px-5 py-2.5 text-right">
        {transaction.isScheduledEvent ? (
          <span className="text-[11px] text-slate-400">Schedule</span>
        ) : (
          <Link
            href={editHref}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900"
          >
            <Pencil className="size-3" aria-hidden />
            Edit
          </Link>
        )}
      </td>
    </tr>
  );
}
