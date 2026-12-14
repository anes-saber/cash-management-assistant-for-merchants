"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Pencil } from "lucide-react";

import { updateReserveAction } from "@/app/actions";
import { formatDzd } from "@/lib/money";
import type { MerchantChoice } from "@/lib/types";

export function ReservePill({ merchants }: { merchants: MerchantChoice[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requested = searchParams.get("merchant");
  const current =
    merchants.find(
      (merchant) =>
        merchant.id === requested || merchant.profileId === requested,
    ) ?? merchants[0];

  if (!current) {
    return (
      <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 md:flex">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Reserve
        </span>
        <span className="text-xs font-semibold tabular-nums text-slate-400">
          —
        </span>
      </div>
    );
  }

  const query = searchParams.toString();
  const returnTo = query ? `${pathname}?${query}` : pathname;

  return (
    <details className="group relative hidden md:block">
      <summary
        title="Edit the minimum cash this merchant refuses to go below"
        className="flex cursor-pointer list-none items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 transition-colors hover:border-slate-300 [&::-webkit-details-marker]:hidden"
      >
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Reserve
        </span>
        <span className="text-xs font-semibold tabular-nums text-slate-900">
          {formatDzd(current.reserveDzd)}
        </span>
        <Pencil className="size-3 text-slate-400" aria-hidden />
      </summary>

      <form
        action={updateReserveAction}
        className="absolute right-0 z-30 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-4 shadow-lg"
      >
        <input type="hidden" name="merchantId" value={current.id} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Reserve (DZD)
          </span>
          <input
            type="number"
            name="reserveDzd"
            required
            min={0}
            step={1000}
            defaultValue={current.reserveDzd}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-emerald-500"
          />
        </label>
        <button
          type="submit"
          className="mt-3 w-full rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
        >
          Update reserve
        </button>
        <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
          Re-flags breaches across the forecast. Never moves money.
        </p>
      </form>
    </details>
  );
}
