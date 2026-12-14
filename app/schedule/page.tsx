import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  Repeat,
} from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { cn } from "@/lib/cn";
import {
  addDays,
  compareDates,
  formatHumanDate,
  formatShortDate,
} from "@/lib/dates";
import { getDemoView, type DemoView } from "@/lib/demo";
import { expandEvents } from "@/lib/events/expand";
import { formatPercent } from "@/lib/format";
import { EVENT_CATEGORY_LABELS } from "@/lib/labels";
import { formatDzd } from "@/lib/money";
import type { MerchantEvent } from "@/lib/schemas";

export const metadata = { title: "Schedule" };

type SearchParams = Promise<{ merchant?: string | string[] }>;

function one(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

export default async function SchedulePage({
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
          eyebrow="Schedule"
          title="Known future events"
          description="Rent, salaries, supplier invoices, taxes, and expected customer payments — on their due dates, never averaged away."
        />
        <EmptyState
          icon={CalendarClock}
          title="No scheduled events yet"
          body="Seed the demo ledger to see recurring obligations, one-off invoices, and late probabilities."
        >
          <code className="rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-100">
            npm run seed
          </code>
        </EmptyState>
      </>
    );
  }

  return <ScheduleContent view={view} />;
}

function recurrenceLabel(event: MerchantEvent): string {
  switch (event.recurrence) {
    case "monthly":
      return `Monthly · day ${event.dueDate.slice(8, 10)}`;
    case "weekly":
      return "Weekly";
    case "none":
      return "One-off";
  }
}

function ScheduleContent({ view }: { view: DemoView }) {
  const profileId = view.merchant.profileId;
  const events = view.database.events.filter(
    (event) => event.merchantId === view.merchant.id,
  );
  const horizonStart = addDays(view.asOf, 1);
  const horizonEnd = addDays(view.asOf, 30);
  const occurrences = expandEvents(events, horizonStart, horizonEnd);

  let inflows = 0;
  let outflows = 0;
  for (const occurrence of occurrences) {
    if (occurrence.direction === "in") inflows += occurrence.amountDzd;
    else outflows += occurrence.amountDzd;
  }

  const rules = [...events].sort(
    (a, b) => compareDates(a.dueDate, b.dueDate) || a.id.localeCompare(b.id),
  );
  const nextDate = occurrences[0]?.dueDate;

  return (
    <>
      <PageHeader
        eyebrow="Schedule"
        title="Known future events"
        description={`${view.merchant.name} · ${rules.length} schedule rules. Recurrences are expanded by one shared function, never averaged into the trading series.`}
        actions={
          <Link
            href={`/scenario?merchant=${profileId}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
          >
            Test a late invoice
            <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Next 30d outflows"
          value={formatDzd(outflows)}
          hint={`${occurrences.filter((occurrence) => occurrence.direction === "out").length} scheduled payments`}
        />
        <StatCard
          label="Next 30d inflows"
          value={formatDzd(inflows)}
          tone="success"
          hint={`${occurrences.filter((occurrence) => occurrence.direction === "in").length} expected receipts`}
        />
        <StatCard
          label="Schedule rules"
          value={String(rules.length)}
          hint={`${rules.filter((event) => event.recurrence !== "none").length} recurring`}
        />
        <StatCard
          label="Next due"
          value={nextDate ? formatHumanDate(nextDate) : "None"}
          hint="First occurrence after the observed history"
        />
      </div>

      <section className="surface mt-4 overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Schedule rules
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            The stored source of truth. A recurring rule keeps its anchor day,
            so month-end dates never drift.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
                <th scope="col" className="px-5 py-2.5 font-semibold">
                  Event
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  Category
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  Recurrence
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                  Amount
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                  Late
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  Next
                </th>
                <th scope="col" className="px-5 py-2.5 text-right font-semibold">
                  Scenario
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rules.map((event) => {
                const next = expandEvents(
                  [event],
                  horizonStart,
                  addDays(view.asOf, 400),
                )[0];
                const scenarioEligible =
                  event.category === "supplier_invoice" ||
                  event.category === "customer_payment";

                return (
                  <tr key={event.id} className="hover:bg-slate-50">
                    <td className="px-5 py-2.5">
                      <p className="font-medium text-slate-800">
                        {event.label ?? EVENT_CATEGORY_LABELS[event.category]}
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-500">
                        {event.recurrence === "none" ? null : (
                          <Repeat className="size-3" aria-hidden />
                        )}
                        Anchor {formatHumanDate(event.dueDate)} ·{" "}
                        {event.status}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 text-slate-500">
                      {EVENT_CATEGORY_LABELS[event.category]}
                    </td>
                    <td className="px-3 py-2.5 text-slate-500">
                      {recurrenceLabel(event)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                      <span
                        className={cn(
                          "mr-1 inline-flex",
                          event.direction === "in"
                            ? "text-emerald-600"
                            : "text-slate-400",
                        )}
                      >
                        {event.direction === "in" ? "+" : "−"}
                      </span>
                      {formatDzd(event.amountDzd)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-500">
                      {event.lateProbability > 0
                        ? formatPercent(event.lateProbability)
                        : "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                      {next ? formatHumanDate(next.dueDate) : "—"}
                    </td>
                    <td className="px-5 py-2.5 text-right">
                      {scenarioEligible && next ? (
                        <Link
                          href={`/scenario?merchant=${profileId}&event=${encodeURIComponent(event.id)}`}
                          className="text-[11px] font-semibold text-emerald-700 hover:underline"
                        >
                          Shift 12 days
                        </Link>
                      ) : (
                        <span className="text-[11px] text-slate-300">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="surface mt-4 overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Next 30 days
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Expanded occurrences, sorted by due date. Expected inflows carry
              their late probability into the simulation.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            {occurrences.length} occurrences
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
                <th scope="col" className="px-5 py-2.5 font-semibold">
                  Due
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  Event
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  Category
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  Direction
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                  Amount
                </th>
                <th scope="col" className="px-5 py-2.5 text-right font-semibold">
                  Late
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {occurrences.map((occurrence) => {
                const incoming = occurrence.direction === "in";
                return (
                  <tr
                    key={`${occurrence.eventId}-${occurrence.dueDate}`}
                    className="hover:bg-slate-50"
                  >
                    <td className="whitespace-nowrap px-5 py-2.5 text-slate-700">
                      {formatShortDate(occurrence.dueDate)}
                    </td>
                    <td className="px-3 py-2.5 text-slate-800">
                      {occurrence.label ?? EVENT_CATEGORY_LABELS[occurrence.category]}
                    </td>
                    <td className="px-3 py-2.5 text-slate-500">
                      {EVENT_CATEGORY_LABELS[occurrence.category]}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                          incoming
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                            : "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
                        )}
                      >
                        {incoming ? (
                          <ArrowDownLeft className="size-3" aria-hidden />
                        ) : (
                          <ArrowUpRight className="size-3" aria-hidden />
                        )}
                        {incoming ? "In" : "Out"}
                      </span>
                    </td>
                    <td
                      className={cn(
                        "whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums",
                        incoming ? "text-emerald-700" : "text-slate-900",
                      )}
                    >
                      {incoming ? "+" : "−"}
                      {formatDzd(occurrence.amountDzd)}
                    </td>
                    <td className="px-5 py-2.5 text-right tabular-nums text-slate-500">
                      {occurrence.lateProbability > 0
                        ? formatPercent(occurrence.lateProbability)
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <p className="mt-4 text-[11px] leading-relaxed text-slate-500">
        A scenario is an override on a copy of this schedule. The stored ledger
        is never mutated and nothing here is ever marked paid.
      </p>
    </>
  );
}
