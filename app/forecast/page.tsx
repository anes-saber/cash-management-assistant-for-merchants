import Link from "next/link";
import { ArrowUpRight, TrendingUp } from "lucide-react";

import { CashFanChart } from "@/components/forecast/cash-fan-chart";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { formatHumanDate } from "@/lib/dates";
import { getDemoView, type DemoView } from "@/lib/demo";
import { formatCount, formatPercent } from "@/lib/format";
import { formatDzd } from "@/lib/money";
import { cn } from "@/lib/cn";
import type { ForecastDay, HorizonDays } from "@/lib/types";

export const metadata = { title: "Forecast" };

type SearchParams = Promise<{
  merchant?: string | string[];
  horizon?: string | string[];
}>;

function one(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

function forecastHref(profileId: string, horizon: HorizonDays) {
  return `/forecast?merchant=${encodeURIComponent(profileId)}&horizon=${horizon}`;
}

export default async function ForecastPage({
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
          eyebrow="Forecast"
          title="Daily closing cash"
          description="Projected closing cash for the next 7 and 30 days, with p10/p50/p90 and the reserve line."
        />
        <EmptyState
          icon={TrendingUp}
          title="The forecast engine is not connected yet"
          body="Seed the demo ledger and this page renders 7 or 30 daily rows with p10, p50 and p90 closing cash, plus the reserve line."
        >
          <code className="rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-100">
            npm run seed
          </code>
        </EmptyState>
      </>
    );
  }

  const horizon: HorizonDays = one(params.horizon) === "7" ? 7 : 30;
  return <ForecastContent view={view} horizon={horizon} />;
}

function ForecastContent({
  view,
  horizon,
}: {
  view: DemoView;
  horizon: HorizonDays;
}) {
  const forecast = horizon === 7 ? view.forecast7 : view.forecast30;
  const summary = forecast.summary;
  const firstBreach = forecast.breaches[0];

  return (
    <>
      <PageHeader
        eyebrow="Forecast"
        title="Daily closing cash"
        description={`${view.merchant.name} · projection from ${formatHumanDate(view.asOf)}, one row per day.`}
        actions={
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm">
            {([7, 30] as const).map((option) => (
              <Link
                key={option}
                href={forecastHref(view.merchant.profileId, option)}
                aria-current={horizon === option ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                  horizon === option
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100",
                )}
              >
                {option} days
              </Link>
            ))}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Closing today"
          value={formatDzd(forecast.openingBalanceDzd)}
          hint={`Observed on ${formatHumanDate(forecast.asOf)}`}
        />
        <StatCard
          label="Reserve"
          value={formatDzd(forecast.reserveDzd)}
          hint="Breach threshold on every row"
        />
        <StatCard
          label="First breach"
          value={
            firstBreach
              ? formatHumanDate(firstBreach.date)
              : `None in ${horizon} days`
          }
          tone={firstBreach ? "danger" : "success"}
          hint={
            firstBreach
              ? `${formatDzd(firstBreach.shortfallDzd)} below reserve on the median path`
              : "Median path stays above reserve"
          }
        />
        <StatCard
          label="P(below reserve)"
          value={formatPercent(summary.breachProbability)}
          tone={summary.breachProbability > 0 ? "danger" : "success"}
          hint="Share of simulated paths that dip below reserve"
        />
      </div>

      <section className="surface mt-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              {horizon}-day fan chart
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Solid line: median (p50). Shaded: p10–p90. Dashed: reserve.
              Red dots: median below reserve.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            {formatCount(forecast.simulationPaths)} paths · seed{" "}
            {forecast.seed}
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

      <section className="surface mt-4 overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Daily detail
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Closing cash in DZD. A row is flagged when the median is below
              the reserve.
            </p>
          </div>
          <span className="text-[11px] text-slate-500">
            Interval p{forecast.interval.lowerPercentile}–p
            {forecast.interval.upperPercentile} ·{" "}
            {formatPercent(forecast.interval.nominalCoverage)} nominal
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
                <th scope="col" className="px-5 py-2.5 font-semibold">
                  Date
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                  Inflow p50
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                  Outflow p50
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                  p10
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                  p50
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                  p90
                </th>
                <th scope="col" className="px-5 py-2.5 text-right font-semibold">
                  P(&lt; reserve)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {forecast.days.map((day) => (
                <ForecastRow
                  key={day.date}
                  day={day}
                  reserveDzd={forecast.reserveDzd}
                />
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="surface p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            How to read the band
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Each day&apos;s band runs from p10 to p90: in about 80% of{" "}
            {formatCount(forecast.simulationPaths)} seeded simulations, closing
            cash lands inside it. The median (p50) is the middle path. The band
            is produced by the statistical engine — not by a language model.
          </p>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            The interval is nominal, not a guarantee. Measured coverage is
            reported on the{" "}
            <Link
              href={`/evaluation?merchant=${view.merchant.profileId}`}
              className="font-semibold text-emerald-700 underline-offset-2 hover:underline"
            >
              Evaluation
            </Link>{" "}
            page against held-out days.
          </p>
        </section>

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
                available by {formatHumanDate(summary.requiredCashDate)} keeps
                the median path at or above the{" "}
                {formatDzd(forecast.reserveDzd)} reserve.
              </p>
              <p className="mt-3 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                Worst median day:{" "}
                {formatHumanDate(summary.worstDay?.date ?? forecast.asOf)} at{" "}
                {formatDzd(summary.minCashP50Dzd)}.
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              No injection is required: the median path stays at or above
              reserve for the whole {horizon}-day horizon.
            </p>
          )}
          <Link
            href={`/scenario?merchant=${view.merchant.profileId}`}
            className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 hover:text-slate-900"
          >
            Test a late invoice
            <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        </section>
      </div>
    </>
  );
}

function ForecastRow({
  day,
  reserveDzd,
}: {
  day: ForecastDay;
  reserveDzd: number;
}) {
  const breach = day.p50Dzd < reserveDzd;

  return (
    <tr
      className={cn(
        "tabular-nums transition-colors",
        breach ? "bg-red-50/80" : "hover:bg-slate-50",
      )}
    >
      <td className="whitespace-nowrap px-5 py-2.5">
        <span className="inline-flex items-center gap-2">
          {breach ? (
            <span
              className="size-1.5 rounded-full bg-red-600"
              aria-label="Below reserve"
            />
          ) : (
            <span className="size-1.5 rounded-full bg-transparent" aria-hidden />
          )}
          <span className={cn("font-medium", breach ? "text-red-900" : "text-slate-800")}>
            {formatHumanDate(day.date)}
          </span>
        </span>
      </td>
      <td className="px-3 py-2.5 text-right text-slate-500">
        {formatDzd(day.incomeP50Dzd)}
      </td>
      <td className="px-3 py-2.5 text-right text-slate-500">
        {formatDzd(day.expenseP50Dzd)}
      </td>
      <td className="px-3 py-2.5 text-right text-slate-500">
        {formatDzd(day.p10Dzd)}
      </td>
      <td
        className={cn(
          "px-3 py-2.5 text-right font-semibold",
          breach ? "text-red-700" : "text-slate-900",
        )}
      >
        {formatDzd(day.p50Dzd)}
      </td>
      <td className="px-3 py-2.5 text-right text-slate-500">
        {formatDzd(day.p90Dzd)}
      </td>
      <td
        className={cn(
          "px-5 py-2.5 text-right",
          breach ? "font-semibold text-red-700" : "text-slate-500",
        )}
      >
        {formatPercent(day.breachProbability, 1)}
      </td>
    </tr>
  );
}
