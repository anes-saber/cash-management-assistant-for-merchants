import { formatHumanDate } from "@/lib/dates";
import { readDatabase } from "@/lib/db";
import { runForecast } from "@/lib/forecast/engine";
import { formatDzd, formatDzdValue } from "@/lib/money";
import type { HorizonDays } from "@/lib/types";

const args = process.argv.slice(2);
const horizonArg = args.find((arg) => arg.startsWith("--horizon="));
const merchantArg = args.find((arg) => arg.startsWith("--merchant="));
const horizon: HorizonDays = horizonArg?.endsWith("=7") ? 7 : 30;
const merchantFilter = merchantArg?.split("=")[1];

const database = await readDatabase();
const merchants = database.merchants.filter(
  (merchant) =>
    !merchantFilter ||
    merchant.id === merchantFilter ||
    merchant.profileId === merchantFilter,
);

if (merchants.length === 0) {
  console.error(`No merchant matches "${merchantFilter}".`);
  process.exit(1);
}

for (const merchant of merchants) {
  const transactions = database.transactions.filter(
    (transaction) => transaction.merchantId === merchant.id,
  );
  const events = database.events.filter(
    (event) => event.merchantId === merchant.id,
  );
  const asOf = transactions
    .map((transaction) => transaction.date)
    .sort()
    .at(-1);

  if (!asOf) {
    console.error(`Merchant ${merchant.id} has no transactions.`);
    continue;
  }

  const startedAt = performance.now();
  const result = runForecast({
    merchant,
    transactions,
    events,
    asOf,
    horizonDays: horizon,
    seed: database.meta.seed,
  });
  const elapsedMs = performance.now() - startedAt;

  console.log("");
  console.log(`${merchant.name} — ${horizon}-day closing cash`);
  console.log(
    `  ${result.providerId} · ${result.simulationPaths} paths · seed ${result.seed} · interval p${result.interval.lowerPercentile}–p${result.interval.upperPercentile} (${Math.round(result.interval.nominalCoverage * 100)}%)`,
  );
  console.log(
    `  opening ${formatDzd(result.openingBalanceDzd)} · reserve ${formatDzd(result.reserveDzd)}`,
  );
  console.log(
    `  ${"date".padEnd(12)}${"p10".padStart(12)}${"p50".padStart(12)}${"p90".padStart(12)}${"P(<res)".padStart(10)}`,
  );

  for (const day of result.days) {
    const flag = day.p50Dzd < result.reserveDzd ? " *" : "";
    console.log(
      `  ${day.date.padEnd(12)}${formatDzdValue(day.p10Dzd).padStart(12)}${formatDzdValue(day.p50Dzd).padStart(12)}${formatDzdValue(day.p90Dzd).padStart(12)}${`${(day.breachProbability * 100).toFixed(1)}%`.padStart(10)}${flag}`,
    );
  }

  const summary = result.summary;
  const firstBreach = summary.firstBreachDate
    ? formatHumanDate(summary.firstBreachDate)
    : "none";
  const worstDay = summary.worstDay
    ? `${formatHumanDate(summary.worstDay.date)} (${formatDzd(summary.worstDay.p50Dzd)})`
    : "none";

  console.log(
    `  P(breach) ${(summary.breachProbability * 100).toFixed(1)}% · first breach ${firstBreach} · worst day ${worstDay}`,
  );
  console.log(
    `  days below reserve ${summary.daysBelowReserve} · required cash ${formatDzd(summary.requiredCashDzd)}${summary.requiredCashDate ? ` by ${formatHumanDate(summary.requiredCashDate)}` : ""}`,
  );
  console.log(`  elapsed ${elapsedMs.toFixed(1)} ms`);
}
