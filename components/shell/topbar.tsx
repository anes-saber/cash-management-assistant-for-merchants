import Link from "next/link";
import { Suspense } from "react";
import { Wallet } from "lucide-react";

import { AdvisoryBadge } from "@/components/shell/advisory-badge";
import { MerchantSwitcher } from "@/components/shell/merchant-switcher";
import { NavLinks } from "@/components/shell/nav-links";
import { ProvenanceChip } from "@/components/shell/provenance-chip";
import { ReservePill } from "@/components/shell/reserve-pill";
import { APP_NAME } from "@/lib/constants";
import { getMerchantChoices } from "@/lib/demo";

export async function Topbar() {
  const merchants = await getMerchantChoices();

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/80 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 lg:hidden">
          <span className="grid size-8 place-items-center rounded-lg bg-emerald-500 text-slate-950">
            <Wallet className="size-4" strokeWidth={2.2} aria-hidden />
          </span>
          <span className="text-sm font-semibold tracking-tight text-slate-900">
            {APP_NAME}
          </span>
        </Link>

        <div className="hidden sm:block">
          <Suspense
            fallback={
              <div
                className="h-9 w-56 animate-pulse rounded-lg border border-slate-200 bg-slate-100"
                aria-hidden
              />
            }
          >
            <MerchantSwitcher merchants={merchants} />
          </Suspense>
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-2.5">
          <Suspense
            fallback={
              <div
                className="hidden h-8 w-28 animate-pulse rounded-lg border border-slate-200 bg-slate-100 md:block"
                aria-hidden
              />
            }
          >
            <ReservePill merchants={merchants} />
          </Suspense>
          <ProvenanceChip />
          <AdvisoryBadge />
        </div>
      </div>

      <div className="border-t border-slate-100 px-4 py-2 lg:hidden">
        <NavLinks variant="mobile" />
      </div>
    </header>
  );
}
