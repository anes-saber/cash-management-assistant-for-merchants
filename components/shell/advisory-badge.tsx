import { ShieldCheck } from "lucide-react";

export function AdvisoryBadge() {
  return (
    <span
      title="Cash Management Assistant for Merchants advises. It never moves money."
      className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800"
    >
      <ShieldCheck className="size-3.5" strokeWidth={2} aria-hidden />
      Advisory only
    </span>
  );
}
