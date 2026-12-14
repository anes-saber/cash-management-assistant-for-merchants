import { Lightbulb } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getDemoView, type DemoView } from "@/lib/demo";
import { breachEpisodeLabel, narrateBreach } from "@/lib/forecast/narrator";
import { explainBreaches } from "@/lib/forecast/explain";
import { formatHumanDate } from "@/lib/dates";
import { formatDzd } from "@/lib/money";

export const metadata = { title: "Recommendations" };

type SearchParams = Promise<{ merchant?: string | string[] }>;

function one(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

export default async function RecommendationsPage({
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
          eyebrow="Recommendations"
          title="Why cash is at risk"
          description="Each projected breach, explained with figures from the forecast and the assumptions behind it."
        />
        <EmptyState
          icon={Lightbulb}
          title="No merchant data yet"
          body="Run the deterministic seed to generate merchant data and its forecast."
        >
          <code className="rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-100">
            npm run seed
          </code>
        </EmptyState>
      </>
    );
  }

  return <RecommendationsContent view={view} />;
}

function RecommendationsContent({ view }: { view: DemoView }) {
  const forecast = view.forecast30;
  const explanations = explainBreaches(forecast, view.upcoming30);

  return (
    <>
      <PageHeader
        eyebrow="Recommendations"
        title="Why cash is at risk"
        description={`${view.merchant.name} · projected reserve breaches across the next ${forecast.horizonDays} days, with explanations grounded in the median forecast.`}
      />

      {explanations.length > 0 ? (
        <div className="space-y-4">
          {explanations.map((explanation) => (
            <section
              key={`${explanation.firstDate}-${explanation.lastDate}`}
              className="surface p-5"
            >
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-red-600">
                  Breach episode
                </p>
                <h2 className="mt-1 text-sm font-semibold text-slate-900">
                  {breachEpisodeLabel(explanation)}
                </h2>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                {narrateBreach(explanation)}
              </p>

              <dl className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Worst-day cash · {formatHumanDate(explanation.date)}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold tabular-nums text-slate-900">
                    {formatDzd(explanation.projectedDzd)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Reserve
                  </dt>
                  <dd className="mt-1 text-sm font-semibold tabular-nums text-slate-900">
                    {formatDzd(explanation.reserveDzd)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Shortfall
                  </dt>
                  <dd className="mt-1 text-sm font-semibold tabular-nums text-red-700">
                    {formatDzd(explanation.shortfallDzd)}
                  </dd>
                </div>
              </dl>
            </section>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Lightbulb}
          title="No reserve breaches projected"
          body={`The median cash path stays at or above the ${formatDzd(forecast.reserveDzd)} reserve across the next ${forecast.horizonDays} days.`}
        />
      )}
    </>
  );
}
