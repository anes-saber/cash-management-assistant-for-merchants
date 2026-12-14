import Link from "next/link";

import { saveTransactionAction } from "@/app/actions";
import type { Transaction } from "@/lib/schemas";

const inputClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition-colors placeholder:text-slate-400 focus:border-emerald-500";

const CATEGORIES = [
  "ventes",
  "achats",
  "charges_externes",
  "loyers",
  "salaires",
  "impots",
  "clients",
  "autres",
] as const;

export function TransactionForm({
  merchantId,
  profileId,
  defaultDate,
  transaction,
  returnPath,
  cancelHref,
}: {
  merchantId: string;
  profileId: string;
  defaultDate: string;
  transaction?: Transaction;
  returnPath: string;
  cancelHref?: string;
}) {
  return (
    <form action={saveTransactionAction}>
      <input type="hidden" name="merchantId" value={merchantId} />
      <input type="hidden" name="profileId" value={profileId} />
      <input type="hidden" name="returnPath" value={returnPath} />
      {transaction ? (
        <input type="hidden" name="id" value={transaction.id} />
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Date
          </span>
          <input
            type="date"
            name="date"
            required
            defaultValue={transaction?.date ?? defaultDate}
            className={inputClass}
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Type
          </span>
          <select
            name="type"
            defaultValue={transaction?.type ?? "income"}
            className={inputClass}
          >
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Amount (DZD)
          </span>
          <input
            type="number"
            name="amountDzd"
            required
            min={1}
            step={1}
            inputMode="numeric"
            defaultValue={transaction?.amountDzd}
            placeholder="45000"
            className={inputClass}
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Label
          </span>
          <input
            type="text"
            name="label"
            required
            maxLength={120}
            defaultValue={transaction?.label}
            placeholder="Counter sale"
            className={inputClass}
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Category
          </span>
          <input
            type="text"
            name="category"
            required
            maxLength={40}
            list="ledger-categories"
            defaultValue={transaction?.category}
            placeholder="ventes"
            className={inputClass}
          />
          <datalist id="ledger-categories">
            {CATEGORIES.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Method
          </span>
          <select
            name="method"
            defaultValue={transaction?.method ?? "cash"}
            className={inputClass}
          >
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="qr">QR</option>
            <option value="transfer">Transfer</option>
          </select>
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          className="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
        >
          {transaction ? "Save changes" : "Add transaction"}
        </button>
        {cancelHref ? (
          <Link
            href={cancelHref}
            className="text-xs font-semibold text-slate-500 hover:text-slate-900"
          >
            Cancel edit
          </Link>
        ) : null}
        <p className="text-[11px] text-slate-500">
          Re-runs the forecast. Never moves money.
        </p>
      </div>
    </form>
  );
}
