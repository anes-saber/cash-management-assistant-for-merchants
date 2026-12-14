# C2 — Cash Management Assistant for Merchants
## Software Roadmap

> Living document. Owner: software side. AI/data side: teammate.
> Event: 13–15 December 2026, University of Constantine 2. Demo: localhost.

---

## 1. Product statement

A web application that tells **any Algerian merchant** — a corner shop, a café, a pharmacy, a wholesaler, a small company — **how much cash they will have each day for the next 7 and next 30 days**, when that cash is likely to fall below the reserve they set, and **why**, using figures from the forecast.

It advises. It never moves money.

**Framing for judges.** The engine is sector-agnostic: any dated DZD ledger with an opening balance, scheduled obligations, and a reserve target is a valid input. We demonstrate several profiles of different sizes. We do **not** claim our synthetic data is representative of the Algerian merchant population.

---

## 2. Design principles

1. **Numbers come from code, sentences come from templates.** No LLM on the critical path of any figure.
2. **Scheduled events are first-class**, never averaged into the daily series.
3. **One process, offline, deterministic.** No second server, no network dependency during the demo.
4. **Every claim on screen is reproducible** — same input, same chart, same numbers.
5. **Honest metrics over pretty metrics.** A naive baseline is printed next to our result.
6. **Merchant profile is data, not code.** Scale and sector must never require a rewrite.

---

## 3. Merchant profiles

A profile is a preset that seeds data and biases assumptions. Nothing in the engine branches on profile type.

| Preset | Cadence | Ticket | Cycle shape | Typical burden |
|---|---|---|---|---|
| Épicerie / grocery | daily, high count | small | weekday-steady, weekend bump | rent, 1–2 salaries, supplier deliveries |
| Café / snack | daily | very small | strong weekend + academic calendar | rent, salaries, milk/bread suppliers |
| Clothing / textile | 3–5 days/week | medium | weekend-heavy, seasonal | rent, salaries, seasonal stock buys |
| Pharmacy | daily | small–medium | flat, month-start spike | rent, salaries, wholesaler invoices |
| Hardware / building | weekly-ish | large | weather/season driven | rent, salaries, big supplier invoices |
| Wholesaler / distributor | daily | large | flat with credit terms | rent, payroll, supplier terms, receivables |
| Small company / services | weekly | large | invoice-driven | payroll, rent, taxes, subcontractors |

Profile fields: `id`, `label`, `sector`, `scale` (micro/small/medium), `dailyTxCount`, `avgTicketDzd`, `weekdayWeights[7]`, `monthlySeasonality[12]`, `fixedCosts[]`, `payrollDay`, `supplierCadenceDays`, `receivableLagDays`, `cashVsDigital`.

**Profile fields shape data, they do not drive the forecast.** Every field above — `monthlySeasonality[12]` included — is consumed only by the synthetic generator (`lib/seed/generate.ts`) to produce a plausible history. The forecast engine never reads profile fields directly: it estimates weekday weights, level, and residuals from the resulting history alone. So a profile field can change the forecast only by changing the data it generates, and a profile that is not used by the generator has no effect at all.

**Ship at least two demo profiles**: one micro (grocery or café) and one noticeably larger (wholesaler or small company), to prove scale independence live.

---

## 4. Architecture

```
Browser (Next.js App Router, React, Tailwind, Recharts)
        │
        ├── /api/forecast     POST  → full projection payload
        ├── /api/scenario     POST  → same, with event overrides
        ├── /api/ledger       GET/POST/PATCH
        └── /api/events       GET/POST/PATCH
                │
        lib/db.ts            JSON file store (data/db.json)
                │
        lib/forecast/
          provider.ts        ForecastProvider interface (swappable)
          engine.ts          orchestration: series → model → simulate → percentiles
          series.ts          ledger → daily net flow, event separation
          seasonality.ts     weekday weights, level (EWMA), residual pool
          simulate.ts        seeded Monte Carlo, 2,000 paths
          metrics.ts         MAE, MASE, coverage, breach probability
        lib/explain/
          templates.ts       number-grounded sentence generation
          llm.ts             OPTIONAL adapter, off by default
        lib/seed/
          generate.ts        synthetic merchant generator (profile-driven)
```

**Stack decisions and why**

- **Next.js + TypeScript** — one process, one command; API routes replace a backend.
- **JSON file store** — the demo has two merchants; a database server adds install risk for zero benefit.
- **Recharts** — native stacked areas give us the fan-chart band without fighting the library.
- **Seeded RNG** (mulberry32) — identical output every run, essential for demo reliability.
- **No auth, no multi-user, no PDF export, no notifications** — out of scope by design.

---

## 5. Data model

### Entities

```
Merchant    id, name, profileId, sector, scale, openingBalanceDzd, reserveDzd,
            currency='DZD', createdAt, dataProvenance

Transaction id, merchantId, date, type('income'|'expense'), category(onca),
            label, amountDzd, method('cash'|'card'|'qr'|'transfer'),
            isScheduledEvent(bool), eventId?

Event       id, merchantId, dueDate, direction('in'|'out'),
            category('rent'|'salary'|'supplier_invoice'|'customer_payment'|'tax'|'other'),
            amountDzd, recurrence('none'|'weekly'|'monthly'), lateProbability,
            status('expected'|'paid'|'late')

Scenario    id, merchantId, type('late_invoice'|'extra_expense'|'payment_delay'),
            targetEventId, shiftDays, amountDzd?
```

### CSV contract with the AI/data teammate

```
transactions.csv
date,type,category,label,amount_dzd,method

events.csv
due_date,direction,category,amount_dzd,recurrence,late_probability
```

Rules: ≥ 150 days of history (derivation in §7), realistic DZD magnitudes, one row per transaction, dates `YYYY-MM-DD`, no thousands separators inside amounts. Our generator emits exactly this shape, so his file is a drop-in replacement.

### Provenance record (must appear on screen)

`origin`, `generatorVersion`, `generatedAt`, `fieldsSynthetic[]`, `license`, `preprocessing`, `notes`. Displayed on the Evaluation page and in the footer.

---

## 6. Forecast engine specification

### Step 1 — Separate the ledger

Split history into:

- **Trading flow**: everyday sales and small purchases.
- **Scheduled flow**: anything tied to an event id or to categories `rent`, `salary`, `supplier_invoice`, `tax`.

Scheduled history is used **only to estimate cadence and amount**, never re-added to the daily series. This is the double-counting guard.

### Step 2 — Model trading flow

For each day `t` in history:

```
observed_t = level_t * weekdayWeight[dayOfWeek(t)] + residual_t
```

- `level_t`: exponentially weighted moving average of de-seasonalised flow, half-life ≈ 21 days.
- `weekdayWeight[d]`: ratio of mean flow on weekday `d` to overall mean, shrunk toward 1.0 when data is thin.
- `residual_t`: pool of the last 90 days, kept separately for income and expense.

### Step 3 — Simulate

2,000 paths, fixed seed. For each future day:

```
income_t  = level_in * weekdayWeight[day] * (1 + sample(residualPool_in))
          + sum(expected customer payments arriving today)
expense_t = level_out * weekdayWeight[day] * (1 + sample(residualPool_out))
          + sum(scheduled outflows due today)
closing_t = closing_{t-1} + income_t - expense_t
```

Expected customer payments are Bernoulli arrivals using `lateProbability`. Scheduled outflows land exactly on their due date.

### Step 4 — Summarise

Per day: **p10 / p50 / p90** of `closing_t`. The band is the p10–p90 range, i.e. an **80% prediction interval**, as the guide suggests. From the same paths also compute:

- `P(min closing over horizon < reserve)` — breach probability, likely the most compelling number in the demo.
- First breach date, worst day, shortfall in DZD.

### Step 5 — Calibrate the band

One calibration run = fit on a 90-day window, then score the following 30 days. This run is repeated at each evaluation origin in §7; 90 + 30 is therefore *not* the total history length. Measure empirical coverage of p10–p90. If coverage is materially off 80%, apply **one documented width factor** and report both raw and calibrated coverage. No silent tuning.

### Step 6 — Provider seam

```ts
interface ForecastProvider {
  id: string
  forecast(input: ForecastInput): ForecastResult
}
```

The teammate's model becomes a second implementation. The UI stays untouched.

### Complexity boundary

Deliberately ~500 lines of plain TypeScript. No training, no GPU, no Python, sub-50 ms per run.

---

## 7. Evaluation specification

**Minimum history required by this design:** `90 (fit window) + 3 × 7 (spacing of 4 origins) + 30 (longest horizon) = 141 days`. The last origin's day-30 forecast is scored on day 141, so anything shorter silently drops that origin. We therefore request **150 days**, a 9-day margin past the last scored day, with origins at days 90, 97, 104 and 111. That is the number in the handoff checklist (§16) and in the CSV contract (§5).

- **Origins**: rolling at 7-day spacing — at least 4 origins, the first on the last day of the fit window.
- **Horizons**: day 7 and day 30, reported separately, never averaged together.
- **Metrics**:
  - MAE of closing balance at horizon (DZD)
  - MAPE where the balance is not zero
  - **MASE against a naive baseline** (last observed week / same weekday)
  - **Interval coverage** (share of actuals inside p10–p90; target ≈ 80%)
  - Pinball loss if time allows
- **Baseline**: naive "repeat last observed week" — printed alongside, always.
- **Presentation**: a table plus one sentence of interpretation, including where the model is weak (e.g. month-end payroll spikes).

---

## 8. Scenario engine

Required by the brief: **expected invoice paid late**.

- UI control: pick a supplier invoice event, shift it by N days (default 12), re-run.
- Output: before/after side by side; delta in first breach date, minimum projected cash, breach probability, and required cash on the critical date.
- Second scenario if time allows: an unplanned expense of X DZD, or a customer payment delayed — same machinery, free.

Scenarios are **overrides on a copy** of the input. The stored ledger is never mutated. Nothing is ever "paid".

---

## 9. Explanation layer

### Template narrator (primary, always on)

Each breach produces a structured object:

```
{ date, projectedDzd, reserveDzd, shortfallDzd,
  drivers: [{ label, amountDzd, date }],
  assumptions: [...],
  confidence: 'p10' | 'p50',
  requiredCashBy: { date, amountDzd } }
```

Rendered as: what happens, why (with amounts), what it would take to avoid it, and what we assumed.

> Closing cash on 21 Dec is projected at 12,400 DZD, 7,600 DZD below your 20,000 DZD reserve. Drivers: 45,000 DZD rent on 20 Dec; 28,500 DZD supplier invoice on 18 Dec; Tuesday sales normally ≈ 18,000 DZD. To stay above reserve you would need ≈ 7,600 DZD available by 21 Dec. Assumes no late customer payments and no unplanned expense above 5,000 DZD.

### Guardrails

- Numbers are interpolated from the payload, never generated.
- If an optional LLM adapter is ever enabled, its output is validated: every numeric token must exist in the payload, otherwise the template output is used instead. LLM failure is invisible to the user.
- Assumptions are a required field on every recommendation — no recommendation without them.

---

## 10. Pages

| Route | Purpose | Key elements |
|---|---|---|
| `/` Dashboard | 10-second read of the situation | opening balance, reserve, next breach, 30-day fan chart, risk chips, advisory badge |
| `/forecast` | Detail | 7/30 toggle, daily table with p10/p50/p90, reserve line, band explainer |
| `/ledger` | Input | transaction table, add/edit, CSV upload, provenance banner |
| `/schedule` | Future events | event table, recurrence, late probability, **scenario toggle** |
| `/scenario` | Late invoice | before/after chart, delta cards, narrative |
| `/recommendations` | Actionable advice | per-breach cards, drivers with amounts, assumptions, required cash |
| `/evaluation` | Credibility | holdout metrics for day 7 and 30, baseline row, coverage, methodology, provenance |
| `/about` | Limits | synthetic-data statement, advisory-only statement, method in plain words |

Global: advisory-only badge, provenance chip, merchant switcher, reserve editor.

---

## 11. Requirements traceability

### Guide requirements (graded)

Items 1–5 are the guide's five required behaviours; items 6–10 are its four completion tests plus provenance.

| # | Guide requirement | Implementation | Acceptance check |
|---|---|---|---|
| 1 | Opening balance + dated DZD transactions | `/ledger`, store, import | Add 3 transactions, balance updates |
| 2 | Known future events | `/schedule` | Rent recurs monthly and lands on the right dates |
| 3 | Daily closing cash, 7 and 30 days, with range | `/forecast` | 30 rows, 3 percentiles each; 7-day view matches the first 7 rows |
| 4 | Flag below reserve, show reserve | Dashboard + forecast | Reserve editable; flags move accordingly |
| 5 | Explain with figures + assumptions | `/recommendations` | Every card cites amounts traceable to the payload |
| 6 | Holdout test, both horizons | `/evaluation` | 4 origins × 2 horizons, baseline shown |
| 7 | Band definition stated | `/forecast`, `/evaluation` | Text says p10–p90 / 80%; coverage measured |
| 8 | Late invoice scenario | `/schedule` → `/scenario` | Forecast visibly changes; delta shown |
| 9 | Advisory only | Global | No endpoint mutates money; no pay/transfer button exists |
| 10 | Provenance | `/evaluation`, footer | Origin, version, synthetic fields, license listed |

### Our own differentiator (not in the guide's rubric)

| Claim | Implementation | Acceptance check |
|---|---|---|
| Merchant-agnostic across sectors and scales | Profile presets: sector, cadence, ticket size and payroll day are data, not code | Switching profile changes the data and the numbers, never the code path |

---

## 12. Roadmap

| Phase | Deliverable | Acceptance | Est. |
|---|---|---|---|
| 0 | Scaffold, Tailwind, layout, store, types | `npm run dev` renders the shell | 45 m |
| 1 | Synthetic generator + 2 profiles + seed script | `npm run seed` writes `data/db.json` | 1.5 h |
| 2 | Engine: series, seasonality, simulation, percentiles | CLI prints a plausible 30-day p10/p50/p90 | 2.5 h |
| 3 | Dashboard + Forecast page + fan chart | Chart matches the CLI output | 2 h |
| 4 | Ledger + Schedule pages + CSV import | Edits re-run the forecast live | 2 h |
| 5 | Scenario engine + before/after diff | Invoice shifted 12 days, delta visible | 1.5 h |
| 6 | Recommendations narrator | 3 breach cards with drivers and assumptions | 1.5 h |
| 7 | Evaluation page + metrics + baseline | Numbers generated, not hardcoded | 1.5 h |
| 8 | Hard-case data, README, demo script, polish | 3-minute run-through passes twice | 1.5 h |

Phase 2 is the only real risk; everything after it is presentation. If time collapses, the priority order is:

**1 → 2 → 3 → 4 → 5 → 7 → 6 → 8**

Requirement 6 (evaluation) outranks pretty explanations.

---

## 13. Demo script (3 minutes)

1. **0:00** Dashboard: "This is a grocery. 240,000 DZD in hand, 20,000 DZD reserve. Here is the next 30 days, with an 80% range."
2. **0:40** Click the red date: "Cash is likely to dip below reserve on the 21st. Here is why, in DZD, and what it would take to stay safe."
3. **1:20** Switch profile: "Same engine, a wholesaler. Scale changes the numbers, not the logic."
4. **1:50** Late invoice: "My main supplier pays 12 days late. Watch the breach date move and the risk probability rise."
5. **2:30** Evaluation: "Day-7 error, day-30 error, and how often reality actually landed inside our band — next to a naive baseline. We report where we are weak."
6. **2:50** Close: "Synthetic data, advisory only, no transfers. And the method is reproducible."

---

## 14. Risk register

| Risk | Mitigation |
|---|---|
| Teammate's dataset late or incompatible | Own generator; CSV schema fixed now; drop-in swap |
| Simulation looks unstatistical to judges | Named method, stated parameters, coverage measured |
| Double counting scheduled events | Event separation in Step 1, unit-tested |
| Demo network unavailable | Fully local, no external calls |
| Chart library fights the band rendering | Stacked-area technique; fallback to two line series |
| Scope creep (auth, exports, i18n) | Non-goals list, enforced |
| Over-claiming Algerian representativeness | Provenance card + explicit disclaimer |

---

## 15. Non-goals

Login, multi-user, roles, notifications/email, PDF export, bank API integration, real payment execution, mobile app, cloud database, vector search, model training, Arabic RTL (strings prepared, no toggle shipped).

---

## 16. Handoff checklist with the AI/data teammate

- [ ] Confirms the two CSV schemas above
- [ ] ≥ 150 days of history (design minimum is 141 = 90 fit + 3×7 origin spacing + 30-day horizon; see §7)
- [ ] ≥ 1 recurring rent, ≥ 1 monthly payroll, ≥ 3 supplier invoices, ≥ 2 expected customer payments
- [ ] One deliberately tight month so a breach exists (otherwise the demo has nothing to show)
- [ ] One event with `late_probability > 0` for the scenario
- [ ] One paragraph describing his generator for the provenance card
- [ ] Written agreement that our engine is the default and his model is optional behind `ForecastProvider`
