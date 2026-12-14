import { formatShortDate } from "@/lib/dates";
import { formatDzd, formatDzdAxis } from "@/lib/money";
import type { ForecastDay } from "@/lib/types";

/**
 * Dependency-free SVG fan chart. It renders on the server, so the demo has no
 * client chart bundle, no hydration mismatch, and no network access.
 */

const WIDTH = 760;
const HEIGHT = 300;
const PADDING = { top: 18, right: 16, bottom: 34, left: 62 };

const COLOR = {
  band: "#10b981",
  bandEdge: "#34d399",
  median: "#059669",
  reserve: "#dc2626",
  zero: "#cbd5e1",
  grid: "#e2e8f0",
  axis: "#64748b",
  ink: "#0f172a",
} as const;

export function CashFanChart({
  days,
  reserveDzd,
  openingBalanceDzd,
  title = "Projected daily closing cash",
}: {
  days: readonly ForecastDay[];
  reserveDzd: number;
  openingBalanceDzd: number;
  title?: string;
}) {
  if (days.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
        No forecast days to plot.
      </p>
    );
  }

  const innerWidth = WIDTH - PADDING.left - PADDING.right;
  const innerHeight = HEIGHT - PADDING.top - PADDING.bottom;

  let minimum = reserveDzd;
  let maximum = Math.max(reserveDzd, openingBalanceDzd);
  for (const day of days) {
    minimum = Math.min(minimum, day.p10Dzd, day.p50Dzd, day.p90Dzd);
    maximum = Math.max(maximum, day.p10Dzd, day.p50Dzd, day.p90Dzd);
  }
  if (maximum - minimum < 1) maximum = minimum + 1;
  const padding = (maximum - minimum) * 0.08;
  minimum -= padding;
  maximum += padding;

  const x = (index: number) =>
    PADDING.left +
    (days.length === 1 ? innerWidth / 2 : (index / (days.length - 1)) * innerWidth);
  const y = (value: number) =>
    PADDING.top + ((maximum - value) / (maximum - minimum)) * innerHeight;

  const coords = days.map((day, index) => ({
    x: x(index),
    p10: y(day.p10Dzd),
    p50: y(day.p50Dzd),
    p90: y(day.p90Dzd),
  }));
  const first = coords[0];
  const last = coords[coords.length - 1];
  if (!first || !last) return null;

  const upper = coords.map((point) => `L ${point.x} ${point.p90}`).join(" ");
  const lower = [...coords]
    .reverse()
    .map((point) => `L ${point.x} ${point.p10}`)
    .join(" ");
  const bandPath = `M ${first.x} ${first.p90} ${upper} ${lower} Z`;

  const medianPath = coords
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.p50}`)
    .join(" ");

  const reserveY = y(reserveDzd);
  const zeroY = minimum < 0 && maximum > 0 ? y(0) : null;

  const yTicks = Array.from({ length: 5 }, (_, index) =>
    minimum + ((maximum - minimum) * index) / 4,
  );

  const xTickIndices =
    days.length <= 7
      ? days.map((_, index) => index)
      : [0, 7, 14, 21, days.length - 1].filter(
          (index, position, list) =>
            index < days.length && list.indexOf(index) === position,
        );

  const breachPoints = days
    .map((day, index) => ({ day, index }))
    .filter(({ day }) => day.p50Dzd < reserveDzd);

  const description = `${title}. Median closing cash ends at ${formatDzd(
    days[days.length - 1]?.p50Dzd ?? 0,
  )} after ${days.length} days. Reserve line ${formatDzd(reserveDzd)}.`;

  return (
    <figure>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={description}
        className="h-auto w-full"
      >
        <title>{title}</title>
        <desc>{description}</desc>

        {yTicks.map((tick, index) => (
          <g key={`y-${index}`}>
            <line
              x1={PADDING.left}
              x2={WIDTH - PADDING.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke={COLOR.grid}
              strokeWidth={1}
            />
            <text
              x={PADDING.left - 10}
              y={y(tick) + 4}
              textAnchor="end"
              fontSize={11}
              fill={COLOR.axis}
            >
              {formatDzdAxis(tick)}
            </text>
          </g>
        ))}

        {zeroY !== null ? (
          <line
            x1={PADDING.left}
            x2={WIDTH - PADDING.right}
            y1={zeroY}
            y2={zeroY}
            stroke={COLOR.zero}
            strokeWidth={1.5}
          />
        ) : null}

        {xTickIndices.map((index) => {
          const day = days[index];
          if (!day) return null;
          return (
            <text
              key={`x-${day.date}`}
              x={x(index)}
              y={HEIGHT - 10}
              textAnchor={
                index === 0
                  ? "start"
                  : index === days.length - 1
                    ? "end"
                    : "middle"
              }
              fontSize={11}
              fill={COLOR.axis}
            >
              {formatShortDate(day.date)}
            </text>
          );
        })}

        <path d={bandPath} fill={COLOR.band} fillOpacity={0.16} />
        <path
          d={upper}
          fill="none"
          stroke={COLOR.bandEdge}
          strokeWidth={1}
          strokeOpacity={0.7}
        />
        <path
          d={lower}
          fill="none"
          stroke={COLOR.bandEdge}
          strokeWidth={1}
          strokeOpacity={0.7}
        />
        <path
          d={medianPath}
          fill="none"
          stroke={COLOR.median}
          strokeWidth={2.25}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        <line
          x1={PADDING.left}
          x2={WIDTH - PADDING.right}
          y1={reserveY}
          y2={reserveY}
          stroke={COLOR.reserve}
          strokeWidth={1.5}
          strokeDasharray="5 4"
        />
        <text
          x={WIDTH - PADDING.right}
          y={reserveY - 6}
          textAnchor="end"
          fontSize={11}
          fontWeight={600}
          fill={COLOR.reserve}
        >
          Reserve {formatDzd(reserveDzd)}
        </text>

        {breachPoints.map(({ day, index }) => (
          <g key={`breach-${day.date}`}>
            <circle
              cx={x(index)}
              cy={y(day.p50Dzd)}
              r={3.5}
              fill={COLOR.reserve}
              stroke="#ffffff"
              strokeWidth={1.5}
            />
          </g>
        ))}

        <text
          x={PADDING.left}
          y={12}
          fontSize={10}
          fontWeight={600}
          letterSpacing={1}
          fill={COLOR.axis}
        >
          DZD
        </text>
      </svg>

      <figcaption className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-4 rounded-sm bg-emerald-200"
            aria-hidden
          />
          80% band (p10–p90)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-0.5 w-4 rounded bg-emerald-600"
            aria-hidden
          />
          Median (p50)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-0 w-4 border-t-2 border-dashed border-red-600"
            aria-hidden
          />
          Reserve
        </span>
        {breachPoints.length > 0 ? (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block size-2 rounded-full bg-red-600"
              aria-hidden
            />
            Median below reserve
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}
