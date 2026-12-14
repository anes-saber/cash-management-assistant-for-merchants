import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

type Tone = "neutral" | "danger" | "success";

const toneClass: Record<Tone, string> = {
  neutral: "text-slate-900",
  danger: "text-red-600",
  success: "text-emerald-700",
};

export function StatCard({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: Tone;
}) {
  return (
    <section className="surface p-4 sm:p-5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <p
        className={cn(
          "mt-2 text-2xl font-semibold tracking-tight tabular-nums",
          toneClass[tone],
        )}
      >
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </section>
  );
}
