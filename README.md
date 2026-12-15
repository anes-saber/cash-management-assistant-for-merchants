# Cash Management Assistant for Merchants

> **A DZD cash-flow advisor that helps merchants see potential cash shortfalls
> before they happen.**

This is a Next.js prototype for the cash-management challenge (C2) at the
BankTech AI & Deep Tech Hackathon. It models recent trading activity alongside
known future events, then shows a seeded 7- or 30-day cash projection with an
80% nominal prediction interval. The demo uses locally generated synthetic
data; it does not connect to banks or execute payments.

**Status:** working prototype, not a production financial service. Some
challenge requirements are still incomplete; the feature table below describes
the application as it exists today.

## Project presentation

### The problem

Merchants can know their current balance and still be surprised by a cash
shortfall: rent, payroll, supplier invoices, or delayed customer payments may
arrive before enough cash comes in. A single balance or monthly total does not
show *when* pressure may occur.

### The solution

The assistant combines a dated ledger with scheduled obligations and expected
payments. It projects daily closing cash, compares that projection with a
merchant-set reserve, and lets the user explore how a late invoice could affect
the outlook. It is decision support only: the merchant remains responsible for
any action.

### 30-second pitch

> Cash Management Assistant helps merchants anticipate low-cash days instead
> of reacting after they happen. It turns a dated DZD ledger and upcoming
> obligations into 7- and 30-day cash projections, shows an uncertainty range
> and reserve risks, and lets a merchant test a late-payment scenario. The
> figures come from a deterministic statistical model—not a language model—and
> the app never moves money.

### Intended users

- **Initial demo audience:** owner-managed Algerian merchants who track cash
  income, expenses, and upcoming obligations in DZD.
- **Demonstration profiles:** synthetic grocery and larger-business examples.
- **Longer-term product hypothesis:** the same ledger-based approach may suit
  other sectors and business sizes, but the synthetic examples do not establish
  that the model represents Algerian merchants.

## Business Model Canvas — hypothesis, not validated

This canvas is a starting point for customer discovery. The project has no
customers, pricing, commercial partnerships, or revenue today.

| Canvas block | Current hypothesis |
|---|---|
| **Customer segments** | Micro and small merchants who need visibility into near-term cash timing; later, accountants or merchant-support organizations serving them. |
| **Value proposition** | Explain *when* cash may fall below a chosen reserve, show the scheduled events and assumptions behind the outlook, and make uncertainty visible. |
| **Channels** | Direct web access, merchant associations, accountants, and financial-inclusion or entrepreneurship programs are possible routes to test; none is an active distribution channel. |
| **Customer relationships** | A future product could be self-serve with clear onboarding and human support. The current prototype has no accounts, support operation, or multi-user relationship model. |
| **Revenue streams** | No revenue model is selected. A per-merchant subscription or partner-sponsored access could be tested only after validating demand, trust, and willingness to pay. |
| **Key resources** | The forecasting and ledger code, usable merchant workflows, validated representative data (not yet available), secure persistent storage, and domain expertise. |
| **Key activities** | Validate the problem with merchants; improve and backtest forecasts; maintain secure data handling; explain model limitations; support users. |
| **Key partners** | Potential partners to explore include accountants, merchant associations, banks, and payment providers. There are no live integrations or formal partnerships. |
| **Cost structure** | Product engineering, hosting and persistent storage, security and privacy work, testing and monitoring, customer support, and any future integration or compliance costs. |

**Validation questions:** Do merchants currently experience this timing problem?
Which events and inputs are reliable enough to forecast? Would the explanation
change a decision? What storage and privacy practices would users trust? Who
would pay, and for what measurable benefit?

## What the prototype does today

| Area | Current status |
|---|---|
| Dashboard | Shows a selected synthetic merchant’s balance, reserve, 30-day cash fan chart, projected breach information, and upcoming scheduled outflows. |
| Forecast | Displays 7- and 30-day daily closing-cash percentiles (p10, p50, p90), the reserve, and risk summaries. |
| Ledger | Supports dated transaction entry/editing and CSV import. The opening balance is seeded; there is not yet a form to edit it. |
| Schedule | Displays one-off and recurring future event rules and their projected occurrences. Creating or editing schedule rules in the UI is not implemented. |
| Late-payment scenario | Lets the user shift a selected event and compare the resulting forecast without changing the saved ledger. |
| Recommendations | **Incomplete.** Explanation helpers exist in `lib/forecast/`, but the recommendations page is a placeholder rather than a working recommendation view. |
| Evaluation | **Incomplete.** The evaluation page is a placeholder. There is no implemented rolling holdout backtest or measured empirical interval coverage. |
| AI integration | No LLM, external AI API, bank API, or payment integration is used. |

Do not present the incomplete recommendations or evaluation pages as delivered
features. The nominal p10–p90 range is designed as an 80% interval; its real
coverage has not yet been established by the missing backtest.

## How the forecast works

1. The ledger is split into everyday trading flows and scheduled transactions
   to avoid counting obligations twice.
2. The model estimates income and expense patterns separately, including
   weekday weights, a recent exponentially weighted level (21-day half-life),
   and a pool of recent residuals (up to 90 days).
3. A seeded Monte Carlo simulation generates 2,000 possible paths. Scheduled
   outflows land on their due dates; expected inflows use their configured late
   probabilities.
4. For each day, the app summarizes closing cash at p10, p50, and p90 and
   derives reserve-breach summaries from those paths.

The simulation is deterministic for the same input and seed. The p10–p90 band
is a **nominal** 80% interval, not a guarantee or a demonstrated 80% empirical
hit rate. The app does not use a language model to calculate balances or
forecasts.

## Application structure

```text
app/                    Next.js routes and server actions
  page.tsx              Dashboard
  forecast/             Forecast detail
  ledger/               Transactions and CSV import
  schedule/             Known future events
  scenario/             Late-payment what-if
  recommendations/      Incomplete recommendation view
  evaluation/           Incomplete backtest/evaluation view
  about/                Product explanation and limitations
components/
  forecast/              Cash fan chart
  ledger/                Transaction form
  shell/                 Navigation, merchant selector, reserve and notices
  ui/                    Shared display components
lib/
  db.ts                  Local JSON persistence
  schemas.ts             Zod data validation
  ledger.ts              Ledger operations
  events/                 Recurrence expansion
  forecast/               Model, simulation, scenarios, and explanations
  seed/                   Synthetic merchant profiles and generator
data/
  imports/                Synthetic CSV example
  db.json                 Generated local store (ignored by Git)
scripts/                  Seed, forecast, and CSV utilities
tests/                    Vitest unit and behavior tests
.github/                  CI, CodeQL, Dependabot, and PR template
SECURITY.md               Vulnerability reporting and data-handling policy
AGENTS.md                 Next.js/tooling guidance for coding agents
```

### Request and data flow

```text
Browser
  └─ Next.js App Router pages
       ├─ read demo data through lib/db.ts
       ├─ validate and transform data through lib/schemas.ts and lib/*
       ├─ calculate projections through lib/forecast/*
       └─ update the local ledger through app/actions.ts
             └─ data/db.json (local filesystem)
```

There are no `/api/*` routes or separate backend service. Pages use Next.js
server rendering and server actions. `npm run seed` creates the local demo
store from the deterministic generator.

## Technology

- Next.js App Router, React, and TypeScript
- Tailwind CSS and a custom SVG cash-flow chart
- Zod for runtime data validation
- JSON file persistence for the local demo
- Vitest and ESLint
- No external service is required to run the prototype

## Run locally

### Requirements

- Node.js 22 or later
- npm

### Start the demo

```sh
npm ci
npm run seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). `data/db.json` is created
locally and ignored by Git. Run `npm run seed` to regenerate the synthetic
dataset.

### Available checks and utilities

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run forecast
npm run import:csv
```

## Suggested demo flow

1. Open the dashboard and introduce the merchant’s closing balance and reserve.
2. Open Forecast and explain the p10–p90 range and the reserve line.
3. Open Schedule to point out dated obligations that are not averaged into
   daily trading.
4. Open Scenario and shift an invoice to compare the before/after projection.
5. Show the ledger import path and close by stating that the data is synthetic
   and the app is advisory only.

Do not claim measured forecast accuracy or empirical interval coverage until
the evaluation page and its tests are implemented.

## Data, safety, and production limits

- Demo data is synthetic and generated locally. It is not evidence that the
  forecasts represent the Algerian merchant population.
- Do not enter real merchant ledgers, customer information, account details,
  credentials, or other sensitive data.
- The editable store is a local JSON file. The app has no authentication,
  authorization, tenant isolation, or durable shared database.
- Anyone who can access a running instance may be able to view or change its
  demo data. Do not expose it to untrusted users.
- This repository is source-hosted on GitHub; that does **not** make the app
  safely deployed for public use. Production use would require a security
  review, authentication and authorization, isolated durable storage,
  concurrency controls, backups, monitoring, and appropriate privacy and
  compliance review.
- The app is decision support, not financial advice, and never initiates
  payments or transfers.

See [SECURITY.md](./SECURITY.md) for private vulnerability reporting and
security policy.

## Repository controls

This repository enables secret scanning and push protection, private
vulnerability reporting, and Dependabot alerts/security updates. The `main`
branch requires pull requests and passing CI and CodeQL checks. Reviews are not
mandatory; teams should require an independent review when appropriate.

## License

No license has been assigned. Do not assume permission to reuse the code.
