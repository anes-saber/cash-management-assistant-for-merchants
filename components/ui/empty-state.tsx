import type { ReactNode } from "react";
import { Database, type LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon = Database,
  title,
  body,
  children,
}: {
  icon?: LucideIcon;
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-6 py-12 text-center">
      <div className="grid size-11 place-items-center rounded-full bg-white text-slate-500 ring-1 ring-slate-200">
        <Icon className="size-5" strokeWidth={1.8} aria-hidden />
      </div>
      <div>
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-slate-500">
          {body}
        </p>
      </div>
      {children}
    </div>
  );
}
