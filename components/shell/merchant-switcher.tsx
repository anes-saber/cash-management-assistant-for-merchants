"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Store } from "lucide-react";

import type { MerchantChoice } from "@/lib/types";

/**
 * Switching a merchant only changes which rows the server reads. The engine,
 * the routes, and the component tree stay exactly the same.
 */
export function MerchantSwitcher({
  merchants,
}: {
  merchants: MerchantChoice[];
}) {
  const router = useRouter();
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
      <label className="relative flex items-center gap-2 rounded-lg border border-slate-200 bg-white py-1.5 pl-2.5 pr-7 text-sm shadow-sm">
        <Store className="size-4 text-slate-500" aria-hidden />
        <span className="sr-only">Merchant</span>
        <select
          disabled
          defaultValue=""
          className="cursor-not-allowed appearance-none bg-transparent pr-1 text-sm font-medium text-slate-500 outline-none"
        >
          <option value="">No merchant seeded</option>
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-2 size-3.5 text-slate-400"
          aria-hidden
        />
      </label>
    );
  }

  return (
    <label className="relative flex items-center gap-2 rounded-lg border border-slate-200 bg-white py-1.5 pl-2.5 pr-7 text-sm shadow-sm">
      <Store className="size-4 text-slate-500" aria-hidden />
      <span className="sr-only">Merchant</span>
      <select
        value={current.profileId}
        onChange={(event) => {
          const next = merchants.find(
            (merchant) => merchant.profileId === event.target.value,
          );
          if (!next) return;
          const params = new URLSearchParams(searchParams.toString());
          params.set("merchant", next.profileId);
          router.push(`${pathname}?${params.toString()}`);
        }}
        className="cursor-pointer appearance-none bg-transparent pr-1 text-sm font-medium text-slate-900 outline-none"
      >
        {merchants.map((merchant) => (
          <option key={merchant.id} value={merchant.profileId}>
            {merchant.name} — {merchant.detail}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2 size-3.5 text-slate-400"
        aria-hidden
      />
    </label>
  );
}
