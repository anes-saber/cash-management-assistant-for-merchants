import Link from "next/link";
import { Wallet } from "lucide-react";

import { NavLinks } from "@/components/shell/nav-links";
import { APP_NAME, APP_TAGLINE, APP_VERSION } from "@/lib/constants";

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-white/10 bg-slate-950 lg:flex">
      <Link href="/" className="flex min-h-16 items-center gap-3 px-5 py-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-500 text-slate-950 shadow-sm">
          <Wallet className="size-5" strokeWidth={2.2} aria-hidden />
        </span>
        <span>
          <span className="block text-sm font-semibold leading-tight tracking-tight text-white">
            {APP_NAME}
          </span>
          <span className="mt-0.5 block text-[11px] text-slate-400">
            {APP_TAGLINE}
          </span>
        </span>
      </Link>

      <div className="flex-1 overflow-y-auto px-3 py-2">
        <p className="px-3 pb-2 pt-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
          Workspace
        </p>
        <NavLinks />
      </div>

      <div className="border-t border-white/10 p-3">
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <p className="text-xs font-semibold text-slate-200">Advice, not action</p>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
            This assistant never moves money. Every figure comes from the
            forecast engine, not a language model.
          </p>
        </div>
        <p className="px-2 pt-3 text-[10px] text-slate-500">
          v{APP_VERSION} · synthetic demo data
        </p>
      </div>
    </aside>
  );
}
