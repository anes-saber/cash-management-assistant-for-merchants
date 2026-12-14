import Link from "next/link";
import { FlaskConical } from "lucide-react";

import { APP_VERSION } from "@/lib/constants";

export function ProvenanceChip() {
  return (
    <Link
      href="/evaluation"
      title="Synthetic data. Provenance and limits are documented on the Evaluation page."
      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900"
    >
      <FlaskConical className="size-3.5 text-emerald-600" strokeWidth={2} aria-hidden />
      <span className="hidden sm:inline">Synthetic data</span>
      <span className="text-slate-400">v{APP_VERSION}</span>
    </Link>
  );
}
