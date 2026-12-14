import Link from "next/link";
import { ArrowRight, ChartCandlestick, Info } from "lucide-react";

import { CashFanChart } from "@/components/forecast/cash-fan-chart";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { addDays, diffDays, formatHumanDate } from "@/lib/dates";
import { getDemoView, type DemoView } from "@/lib/demo";
import { runForecast } from "@/lib/forecast/engine";
import { formatPercent } from "@/lib/format";
import { formatDzd } from "@/lib/money";
import type { ForecastResult, ScenarioType } from "@/lib/types";
import type { MerchantEvent } from "@/lib/schemas";

export const metadata = { title: "Scenario" };

type SearchParams = Promise<{
  merchant?: string | string[];
  event?: string | string[];
  shift?: string | string[];
}>;

function one(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

const DEFAULT_SHIFT = 12;

export default async function ScenarioPage({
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
          eyebrow="Scenario"
          title="Expected invoice paid late"
          description="Shift a supplier invoice by N days and see the forecast change — without touching the stored ledger."
        />
        <EmptyState
          icon={ChartCandlestick}
          title="No scenario selected"
          body="Seed the demo ledger, then pick a supplier invoice or expected customer payment to shift."
        >
          <code className="rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-100">
            npm run seed
          </code>
        </EmptyState>
      </>
    );
  }

  return <ScenarioContent view={view} params={params} />;
}

function ScenarioContent({
  view,
  params,
}: {
  view: DemoView;
  params: Awaited<SearchParams>;
}) {
  const profileId = view.merchant.profileId;
  const events = view.database.events.filter(
    (event) => event.merchantId === view.merchant.id,
  );
  const candidates = events
    .filter(
      (event) =>
        (event.category === "supplier_invoice" ||
          event.category === "customer_payment") &&
        event.dueDate > view.asOf,
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  if (candidates.length === 0) {
    return (
      <>
        <PageHeader
          eyebrow="Scenario"
          title="Expected invoice paid late"
          description={`${view.merchant.name} · no future supplier invoice or customer payment to shift.`}
        />
        <EmptyState
          icon={ChartCandlestick}
          title="Nothing to shift"
          body="The schedule has no future supplier invoices or expected customer payments."
        />
      </>
    );
  }

  const requestedEvent = one(params.event);
  const selected =
    candidates.find((event) => event.id === requestedEvent) ??
    candidates.find((event) => event.category === "supplier_invoice") ??
    candidates[0];
  if (!selected) return null;

  const requestedShift = Number.parseInt(one(params.shift) ?? "", 10);
  const shiftDays = Number.isFinite(requestedShift)
    ? Math.min(90, Math.max(1, requestedShift))
    : DEFAULT_SHIFT;
  const shiftedDate = addDays(selected.dueDate, shiftDays);
  const scenarioType: ScenarioType =
    selected.category === "supplier_invoice"
      ? "late_invoice"
      : "payment_delay";

  const baseInput = {
    merchant: view.merchant,
    transactions: view.database.transactions.filter(
      (transaction) => transaction.merchantId === view.merchant.id,
    ),
    events,
    asOf: view.asOf,
    horizonDays: 30 as const,
    seed: view.database.meta.seed,
  };

  const before = runForecast(baseInput);
  const after = runForecast({
    ...baseInput,
    scenario: {
      type: scenarioType,
      targetEventId: selected.id,
      shiftDays,
    },
  });

  return (
    <>
      <PageHeader
        eyebrow="Scenario"
        title={
          scenarioType === "late_invoice"
            ? "Expected invoice paid late"
            : "Expected customer payment delayed"
        }
        description={`${view.merchant.name} · override on a copy of the schedule. The stored ledger is never mutated and nothing is marked paid.`}
        actions={
          <Link
            href={`/schedule?merchant=${profileId}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300"
          >
            Back to schedule
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        }
      />

      <section className="surface p-5">
        <form
          method="get"
          action="/scenario"
          className="flex flex-col gap-3 lg:flex-row lg:items-end"
        >
          <input type="hidden" name="merchant" value={profileId} />
          <label className="min-w-0 flex-1">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Event to shift
            </span>
            <select
              name="event"
              defaultValue={selected.id}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-emerald-500"
            >
              {candidates.map((event) => (
                <option key={event.id} value={event.id}>
                  {candidateLabel(event)} — {formatHumanDate(event.dueDate)} —{" "}
                  {formatDzd(event.amountDzd)}
                </option>
              ))}
            </select>
          </label>
          <label className="w-full sm:w-40">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Shift (days)
            </span>
            <input
              type="number"
              name="shift"
              min={1}
              max={90}
              step={1}
              defaultValue={shiftDays}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-emerald-500"
            />
          </label>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
          >
            Re-run forecast
          </button>
        </form>

        <p className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-slate-500">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>
            {candidateLabel(selected)} moves from{" "}
            {formatHumanDate(selected.dueDate)} to{" "}
            {formatHumanDate(shiftedDate)}. The 2,000-path simulation is re-run
            with the same seed, so every other assumption is held constant.
          </span>
        </p>
      </section>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="First breach"
          value={
            after.summary.firstBreachDate
              ? formatHumanDate(after.summary.firstBreachDate)
              : "None"
          }
          tone={after.summary.firstBreachDate ? "danger" : "success"}
          hint={`Stored schedule: ${before.summary.firstBreachDate ? formatHumanDate(before.summary.firstBreachDate) : "none"} · ${dateShiftText(before, after)}`}
        />
        <StatCard
          label="Min cash p50"
          value={formatDzd(after.summary.minCashP50Dzd)}
          tone={
            after.summary.minCashP50Dzd < after.reserveDzd ? "danger" : "success"
          }
          hint={`Stored schedule: ${formatDzd(before.summary.minCashP50Dzd)} · ${signedDzd(after.summary.minCashP50Dzd - before.summary.minCashP50Dzd)}`}
        />
        <StatCard
          label="P(below reserve)"
          value={formatPercent(after.summary.breachProbability)}
          tone={after.summary.breachProbability > 0 ? "danger" : "success"}
          hint={`Stored schedule: ${formatPercent(before.summary.breachProbability)} · ${signedPoints(after.summary.breachProbability - before.summary.breachProbability)}`}
        />
        <StatCard
          label="Required cash"
          value={formatDzd(after.summary.requiredCashDzd)}
          tone={after.summary.requiredCashDzd > 0 ? "danger" : "success"}
          hint={`Stored schedule: ${formatDzd(before.summary.requiredCashDzd)} · ${signedDzd(after.summary.requiredCashDzd - before.summary.requiredCashDzd)}`}
        />
      </div>

      <section className="mt-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900">What changes</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {narrative(selected, shiftDays, shiftedDate, before, after)}
        </p>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="surface p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Stored schedule
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Before the override · reserve {formatDzd(before.reserveDzd)}
          </p>
          <div className="mt-4">
            <CashFanChart
              days={before.days}
              reserveDzd={before.reserveDzd}
              openingBalanceDzd={before.openingBalanceDzd}
              title="Stored schedule"
            />
          </div>
        </section>

        <section className="surface p-5 ring-1 ring-emerald-200">
          <h2 className="text-sm font-semibold text-slate-900">
            With {candidateLabel(selected).toLowerCase()} shifted {shiftDays}{" "}
            days
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Scenario only · the stored ledger is unchanged
          </p>
          <div className="mt-4">
            <CashFanChart
              days={after.days}
              reserveDzd={after.reserveDzd}
              openingBalanceDzd={after.openingBalanceDzd}
              title="Scenario: shifted event"
            />
          </div>
        </section>
      </div>
    </>
  );
}

function candidateLabel(event: MerchantEvent): string {
  if (event.category === "supplier_invoice") {
    return event.label ? `Supplier invoice — ${event.label}` : "Supplier invoice";
  }
  if (event.category === "customer_payment") {
    return event.label ? `Customer payment — ${event.label}` : "Customer payment";
  }
  return event.label ?? "Scheduled event";
}

function signedDzd(delta: number): string {
  if (Math.round(delta) === 0) return "no change";
  const sign = delta > 0 ? "+" : "−";
  return `${sign}${formatDzd(Math.abs(delta))}`;
}

function signedPoints(delta: number): string {
  const points = delta * 100;
  if (Math.abs(points) < 0.05) return "no change";
  return `${points > 0 ? "+" : "−"}${Math.abs(points).toFixed(1)} pts`;
}

function dateShiftText(before: ForecastResult, after: ForecastResult): string {
  const prior = before.summary.firstBreachDate;
  const next = after.summary.firstBreachDate;

  if (!prior && !next) return "no breach in either view";
  if (!prior && next) return "a new breach appears";
  if (prior && !next) return "the breach disappears";
  if (prior === next) return "breach date unchanged";
  if (!prior || !next) return "breach date unchanged";

  const days = diffDays(prior, next);
  const magnitude = Math.abs(days);
  return days > 0
    ? `${magnitude} day${magnitude === 1 ? "" : "s"} later`
    : `${magnitude} day${magnitude === 1 ? "" : "s"} earlier`;
}

function narrative(
  event: MerchantEvent,
  shiftDays: number,
  shiftedDate: string,
  before: ForecastResult,
  after: ForecastResult,
): string {
  const name = candidateLabel(event);
  const prior = before.summary.firstBreachDate;
  const next = after.summary.firstBreachDate;
  const breachText =
    prior === next
      ? `The first median-path breach stays on ${
          next ? formatHumanDate(next) : "no date"
        }.`
      : !next
        ? `The first breach, previously ${formatHumanDate(prior ?? "")}, disappears inside the 30-day window.`
        : !prior
          ? `A new breach appears on ${formatHumanDate(next)}.`
          : `The first breach moves from ${formatHumanDate(prior)} to ${formatHumanDate(next)}.`;

  return `${name} is assumed to pay ${shiftDays} day${shiftDays === 1 ? "" : "s"} late, on ${formatHumanDate(
    shiftedDate,
  )}. ${breachText} The median minimum moves from ${formatDzd(
    before.summary.minCashP50Dzd,
  )} to ${formatDzd(after.summary.minCashP50Dzd)}, and the breach probability moves from ${formatPercent(
    before.summary.breachProbability,
  )} to ${formatPercent(after.summary.breachProbability)}.`;
}
