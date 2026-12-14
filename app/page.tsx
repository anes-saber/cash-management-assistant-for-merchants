import Link from "next/link";
import { ArrowRight, CalendarClock, ShieldAlert, TrendingUp } from "lucide-react";

import { CashFanChart } from "@/components/forecast/cash-fan-chart";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { formatHumanDate, formatShortDate } from "@/lib/dates";
import { getDemoView, type DemoView } from "@/lib/demo";
import { formatCount, formatPercent } from "@/lib/format";
import { formatDzd } from "@/lib/money";

export const metadata = { title: "Dashboard" };

type SearchParams = Promise<{ merchant?: string | string[] }>;

function merchantParam(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const view = await getDemoView(merchantParam(params.merchant));

  if (!view) {
    return (
      <>
        <PageHeader
          eyebrow="Dashboard"
          title="Cash at a glance"
          description="Opening balance, the reserve you refuse to go below, and the next projected shortfall — in ten seconds."
        />
        <EmptyState
          icon={TrendingUp}
          title="No merchant data yet"
          body="Run the deterministic seed, then this page shows the 30-day fan chart, the next breach, and what it would take to stay above reserve."
        >
          <code className="rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-100">
            npm run seed
          </code>
        </EmptyState>
      </>
    );
  }

  return <DashboardContent view={view} />;
}

function DashboardContent({ view }: { view: DemoView }) {
  const forecast = view.forecast30;
  const summary = forecast.summary;
  const firstBreach = forecast.breaches[0];
  const upcomingOutflows = view.upcoming30
    .filter((occurrence) => occurrence.direction === "out")
    .slice(0, 5);

  return (
    <>
      <PageHeader
        eyebrow="Dashboard"
        title="Cash at a glance"
        description={`${view.merchant.name} · ${view.historyDays} days of observed history. Closing cash, the reserve you protect, and the next projected shortfall.`}
        actions={
          <span className="inline-flex items-center rounded-full bg-slate-900 px-3 py-1 text-[11px] font-semibold text-white">
            {forecast.horizonDays}-day horizon
          </span>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Cash today"
          value={formatDzd(view.closingBalanceDzd)}
          hint={`Closing balance on ${formatHumanDate(view.asOf)}`}
        />
        <StatCard
          label="Reserve"
          value={formatDzd(view.merchant.reserveDzd)}
          hint="The floor you asked us to protect"
        />
        <StatCard
          label="Next breach"
          value={
            firstBreach
              ? formatHumanDate(firstBreach.date)
              : `None in ${forecast.horizonDays} days`
          }
          tone={firstBreach ? "danger" : "success"}
          hint={
            firstBreach
              ? `${formatDzd(firstBreach.shortfallDzd)} below reserve on the median path`
              : "The median path stays at or above reserve"
          }
        />
        <StatCard
          label="Risk"
          value={formatPercent(summary.breachProbability)}
          tone={firstBreach ? "danger" : "success"}
          hint={`Probability any day closes below reserve · ${summary.daysBelowReserve} median-path day${summary.daysBelowReserve === 1 ? "" : "s"}`}
        />
      </div>

      {firstBreach ? (
        <div className="mt-4 flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <ShieldAlert
              className="mt-0.5 size-4 shrink-0 text-red-600"
              strokeWidth={2}
              aria-hidden
            />
            <p className="text-sm leading-relaxed text-red-900">
              <span className="font-semibold">
                Cash is projected to dip below reserve on{" "}
                {formatHumanDate(firstBreach.date)}.
              </span>{" "}
              The median path lands {formatDzd(firstBreach.shortfallDzd)} short.
            </p>
          </div>
          <Link
            href={`/forecast?merchant=${view.merchant.profileId}`}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-red-800 underline-offset-2 hover:underline"
          >
            Walk the 30 days
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      ) : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="surface p-5 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Next {forecast.horizonDays} days
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Daily closing cash with an 80% prediction interval from{" "}
                {formatCount(forecast.simulationPaths)} simulated paths.
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
              p{forecast.interval.lowerPercentile}–p
              {forecast.interval.upperPercentile} ·{" "}
              {formatPercent(forecast.interval.nominalCoverage)}
            </span>
          </div>
          <div className="mt-4">
            <CashFanChart
              days={forecast.days}
              reserveDzd={forecast.reserveDzd}
              openingBalanceDzd={forecast.openingBalanceDzd}
            />
          </div>
        </section>

        <div className="space-y-4">
          <section className="surface p-5">
            <h2 className="text-sm font-semibold text-slate-900">
              What it would take
            </h2>
            {summary.requiredCashDzd > 0 && summary.requiredCashDate ? (
              <>
                <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
                  {formatDzd(summary.requiredCashDzd)}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  available by {formatHumanDate(summary.requiredCashDate)} to
                  keep the median path at or above your{" "}
                  {formatDzd(forecast.reserveDzd)} reserve.
                </p>
                <p className="mt-3 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                  Worst median day: {formatHumanDate(summary.worstDay?.date ?? view.asOf)}{" "}
                  at {formatDzd(summary.minCashP50Dzd)}.
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                No cash injection is needed: the median path stays above the
                reserve across the horizon.
              </p>
            )}
          </section>

          <section className="surface p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Pressure points
              </h2>
              <Link
                href={`/schedule?merchant=${view.merchant.profileId}`}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900"
              >
                Schedule
                <ArrowRight className="size-3" aria-hidden />
              </Link>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Scheduled outflows, nearest first.
            </p>
            {upcomingOutflows.length > 0 ? (
              <ul className="mt-3 divide-y divide-slate-100">
                {upcomingOutflows.map((occurrence) => (
                  <li
                    key={`${occurrence.eventId}-${occurrence.dueDate}`}
                    className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-slate-800">
                        {occurrence.label ?? "Scheduled outflow"}
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <CalendarClock className="size-3" aria-hidden />
                        {formatShortDate(occurrence.dueDate)}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-900">
                      {formatDzd(occurrence.amountDzd)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-slate-500">
                No scheduled outflows in this window.
              </p>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
