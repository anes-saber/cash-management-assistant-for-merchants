import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "About" };

const DOES = [
  "Projects daily closing cash for the next 7 and 30 days.",
  "Shows an 80% prediction interval (p10–p90), not a single guess.",
  "Flags the first day cash is projected below the merchant's reserve, and the shortfall in DZD.",
  "Explains each flag with figures from the forecast and lists its assumptions.",
  "Tests the model on held-out days and prints a naive baseline next to it.",
];

const DOES_NOT = [
  "No payments, transfers, or bank connections. There is no button that moves money.",
  "No login, multi-user roles, notifications, or exports.",
  "No claim that the synthetic demo data represents the Algerian merchant population.",
  "No language model on the path of any number. Numbers come from code; sentences come from templates.",
];

const METHOD = [
  "Separate the ledger into everyday trading flow and scheduled obligations, so rent is never counted twice.",
  "Estimate a weekday pattern, a recent level, and a pool of residuals from the observed history alone.",
  "Simulate 2,000 possible futures with a fixed seed. Scheduled events land on their due dates; expected customer payments arrive with their stated probability.",
  "Report the 10th, 50th and 90th percentile of closing cash for each day. The band is an 80% prediction interval.",
  "Score the method on a later period held out from fitting, at day 7 and day 30, and measure how often reality landed inside the band.",
];

export default function AboutPage() {
  return (
    <>
      <PageHeader
        eyebrow="About"
        title="What Cash Management Assistant for Merchants is — and is not"
        description="An advisory cash-flow assistant for Algerian merchants. It projects closing cash and explains what puts it at risk, in DZD."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="surface p-5">
          <h2 className="text-sm font-semibold text-slate-900">What it does</h2>
          <ul className="mt-3 space-y-2">
            {DOES.map((item) => (
              <li key={item} className="flex gap-2 text-sm leading-relaxed text-slate-600">
                <span aria-hidden className="mt-1 size-1.5 shrink-0 rounded-full bg-emerald-500" />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="surface p-5">
          <h2 className="text-sm font-semibold text-slate-900">What it does not do</h2>
          <ul className="mt-3 space-y-2">
            {DOES_NOT.map((item) => (
              <li key={item} className="flex gap-2 text-sm leading-relaxed text-slate-600">
                <span aria-hidden className="mt-1 size-1.5 shrink-0 rounded-full bg-slate-300" />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="surface p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-900">
            The method in plain words
          </h2>
          <ol className="mt-3 space-y-2">
            {METHOD.map((item, index) => (
              <li key={item} className="flex gap-3 text-sm leading-relaxed text-slate-600">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600">
                  {index + 1}
                </span>
                {item}
              </li>
            ))}
          </ol>
        </section>

        <section className="surface p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-900">Data and limits</h2>
          <div className="mt-3 space-y-2 text-sm leading-relaxed text-slate-600">
            <p>
              All demo data is synthetic and generated locally in DZD. It is not
              collected from a real merchant, and it is not representative of the
              Algerian merchant population. Account categories follow the ONCA
              chart of accounts as a locally meaningful vocabulary.
            </p>
            <p>
              The full provenance record — origin, generator version, generation
              date, synthetic fields, license, and preprocessing — lives on the
              Evaluation page once the dataset is seeded. The same data and the
              same seed always produce the same forecast.
            </p>
            <p className="text-slate-500">
              Working prototype for challenge C2 at the BankTech AI &amp; Deep Tech
              Hackathon, University of Constantine 2, December 2026.
            </p>
          </div>
        </section>
      </div>
    </>
  );
}
