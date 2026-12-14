import { DEMO_SEED } from "@/lib/constants";
import { addDays } from "@/lib/dates";
import { DB_PATH, writeDatabase } from "@/lib/db";
import { expandEvents } from "@/lib/events/expand";
import { formatDzd } from "@/lib/money";
import { DEMO_AS_OF, generateDemoDatabase } from "@/lib/seed/generate";

const database = generateDemoDatabase({ seed: DEMO_SEED });
await writeDatabase(database);

const dates = database.transactions.map((transaction) => transaction.date).sort();
const firstDate = dates[0] ?? "?";
const lastDate = dates[dates.length - 1] ?? "?";
const windowEnd = addDays(DEMO_AS_OF, 30);

console.log(`Seeded ${database.merchants.length} merchants into ${DB_PATH}`);
console.log(
  `  history ${firstDate} → ${lastDate}, ${database.transactions.length} transactions, ${database.events.length} event rows`,
);

for (const merchant of database.merchants) {
  const transactions = database.transactions.filter(
    (transaction) => transaction.merchantId === merchant.id,
  );
  const scheduled = transactions.filter(
    (transaction) => transaction.isScheduledEvent,
  ).length;
  const income = transactions.filter(
    (transaction) => transaction.type === "income",
  ).length;

  let net = 0;
  for (const transaction of transactions) {
    net +=
      transaction.type === "income"
        ? transaction.amountDzd
        : -transaction.amountDzd;
  }
  const closing = merchant.openingBalanceDzd + net;

  const upcoming = expandEvents(
    database.events.filter((event) => event.merchantId === merchant.id),
    addDays(DEMO_AS_OF, 1),
    windowEnd,
  );
  let upcomingOut = 0;
  for (const event of upcoming) {
    if (event.direction === "out") upcomingOut += event.amountDzd;
  }

  console.log(`  ${merchant.name} — ${merchant.scale} ${merchant.sector}`);
  console.log(
    `    ${transactions.length} transactions (${income} income, ${scheduled} scheduled), ${upcoming.length} occurrences in the next 30 days`,
  );
  console.log(
    `    opening ${formatDzd(merchant.openingBalanceDzd)} → closing ${formatDzd(closing)}, reserve ${formatDzd(merchant.reserveDzd)}`,
  );
  console.log(
    `    scheduled outflows in the next 30 days: ${formatDzd(upcomingOut)}`,
  );
}
