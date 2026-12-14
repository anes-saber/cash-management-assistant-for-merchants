# BankTech AI & Deep Tech Hackathon — What This Project Is

> Working understanding of the challenge, written before any code.
> Sources: `participant-guide_ENG_FINAL.md` (official full guide, C1–C4) and
> `C2_Participant_Guide.md` (the same event, extracted to C2 only).
>
> Nothing below is invented. Where I infer rather than quote, I say so.

---

## 1. The event

| Item | Detail |
|---|---|
| Name | BankTech AI & Deep Tech Hackathon |
| Dates | 13–15 December 2026 (48 hours, in-person) |
| Venue | University of Constantine 2, Faculty of NTIC |
| Team size | Two students per team |
| Challenge selection | Exactly **one** of C1, C2, C3, C4 — no mixing |
| Deliverable | A **working website or web application** |
| Stack | Free choice |
| Language | English guide; Algerian context is the default for every challenge |

The guide's closing line is the grading philosophy stated plainly:

> *"Build something useful, test it honestly, and make its limits clear."*

Combined with *"A small, reliable, well-tested solution is better than a broad feature set that fails during the demo"*, the scoring clearly rewards **working, verifiable, honest** over **ambitious and broken**. Complexity is not the goal.

---

## 2. The four challenges (context, not our lane)

| | Problem area | Technical direction |
|---|---|---|
| **C1** | Instant QR payment fraud detection | Supervised learning + business rules, three-way decision (approve / review / block), analyst queue |
| **C2** | Cash management assistant for merchants | **Statistical forecasting + clear explanations** ← our challenge |
| **C3** | Multilingual banking assistant | Retrieval from a trusted knowledge base, citations, refusal, human handoff |
| **C4** | Data protection before AI use | Detection + pseudonymization of Algerian identifiers, measured utility loss |

Common thread across all four: **human-in-the-loop** design is expected. AI assists; a person decides. C1 has an analyst, C2 is advisory-only, C3 hands off, C4 keeps the mapping away from the model.

---

## 3. C2 in plain words

**Mission.** Help an Algerian merchant see a cash shortage *before* it happens — with a 7-day and a 30-day outlook — and explain the outlook in a way the merchant can act on. The system **advises only**. It must not execute payments or transfers, even in the demo.

### The five required behaviours — this is the actual grading checklist

1. Accept an **opening cash balance** and **dated income and expense transactions**, amounts in **DZD**.
2. Represent **known future events**: rent, salaries, supplier invoices, expected customer payments.
3. Show **daily projected closing cash** for **7 and 30 days**, with an **uncertainty range**.
4. **Flag dates** where projected cash falls below a **stated minimum reserve**, and show the reserve value used.
5. **Explain each recommendation** using figures taken from the forecast, and name the **assumptions** behind it.

### The four completion tests

6. Test on a **later period held out** from model fitting; report forecast error for **both** horizons.
7. Explain what the **uncertainty band means** — an 80% prediction interval (p10–p90) is the suggested comparable choice; anything else must be stated.
8. Include a case where an **expected invoice is paid late**, and show how the forecast changes.
9. Remain **advisory only**, with no automatic transfer or payment execution.

### The methodological constraint that decides the architecture

> *"Forecast with a statistical method; do not ask an LLM to invent balances or predictions."*

An LLM is permitted only to convert already-computed numbers into plain language. So **the numbers must come from deterministic, inspectable code**, and the LLM must never be on the critical path of a number.

---

## 4. Data rules (heavily policed)

- **No public, labelled, transaction-level Algerian dataset exists** for merchant cash flow. The guide says so explicitly, for both C1 and C2.
- Therefore **clearly labelled synthetic Algerian history in DZD** is the expected and correct choice.
- Aggregate public sources (GIE Monétique, Bank of Algeria, ONS, ONCA) may **inform assumptions** only. They are not merchant ledgers and must not be presented as proof of how an individual merchant behaves.
- **ONCA (Plan comptable)** is legitimately usable as a *category vocabulary* — it gives our ledger locally meaningful account categories, which is a cheap and honest "Algerian context" win.
- For every dataset we must state: **origin, date/version, license/usage conditions, preprocessing, and which fields are synthetic**.
- **Never use real customer or personal data.** No real identity, banking, or customer records.
- *"Do not claim that a system represents Algerian merchants merely because its interface uses DZD or Arabic."* That sentence is aimed at teams who localise the UI and nothing else.

---

## 5. Technical freedom, with strings attached

- Web application is mandatory; stack is free.
- Local models or external APIs are both allowed, **but** we must check data handling, privacy terms, limits, and cost before sending input, and never send real personal data.
- Own laptops / permitted compute only.
- **No API keys or credentials in code or version history.**
- Offline-first is therefore not just safe engineering here — it aligns with the rules.

---

## 6. What separates a strong C2 submission

Reading the guide as a rubric, these are the signals that earn marks:

1. **The forecast is a real statistical method**, not a chat model doing arithmetic. Named method, stated parameters, stated interval definition.
2. **An honest holdout evaluation**, with a **naive baseline** to compare against, and errors reported separately for day 7 and day 30.
3. **Scheduled events handled explicitly**, not blended into a daily average — because the whole point is that rent lands on the 5th and salaries on the 30th.
4. **The uncertainty band is explained in plain words**, and its coverage is measured, not asserted.
5. **The late-invoice scenario demonstrably changes the output**, with the delta visible rather than described.
6. **Every recommendation is traceable to figures** the engine produced, with assumptions listed.
7. **Provenance made explicit on screen**, not buried in a README — synthetic labels, generator version, sources.
8. **No money-moving action anywhere in the product.**

---

## 7. Traps we design against

- Letting an LLM produce or round numbers, then presenting them as forecast output.
- Double counting scheduled events: counting rent both in the historical daily series *and* as a future event.
- Reporting evaluation on the fitting period, or a single lucky origin instead of several.
- A band asserted as "80%" that is never coverage-tested.
- Over-building the demo with login, multi-user, notifications, PDF export — all of which dilute the graded behaviours.
- A demo that depends on two processes (e.g. a separate Python model server) and dies if one is not running.
- Claiming Algerian representativeness from UI localisation alone.

---

## 8. Scope note on "merchant" — any merchant, any scale

The official C2 text says **small merchant**, and the required behaviours are written around a single merchant's ledger. That is the persona we must *demonstrate*, but it is not a limit on the product: **the engine must be sector-agnostic and scale-agnostic.** Any dated DZD ledger with an opening balance, scheduled obligations, and a reserve target is a valid input — a corner grocery, a café, a pharmacy, a hardware store, a wholesaler, or a company with dozens of employees.

The brief's "small merchant" is the primary tested persona because that is what judges look for. The product's claim is broader: the same model serves any Algerian merchant whose cash flow is a dated ledger in DZD.

Concretely, the software must never hardcode a sector, a transaction cadence, a ticket size, or a payroll day — those are **profile parameters**, and adding a new merchant type must be a data change, not a code change.

What is *constant* across all merchants, and therefore the real product:

- an opening balance and dated inflows/outflows in DZD
- obligations that land on known dates (rent, salaries, supplier invoices, taxes)
- expected but uncertain inflows (customer payments)
- a minimum reserve the owner refuses to go below
- the need for a range, not a single number

What *varies* is only parameterisation: cadence, ticket size, weekday pattern, salary cycle, supplier rhythm, seasonality, fixed-cost weight.

**Honest framing for judges:**

> "The product targets any Algerian merchant with a cash ledger in DZD. We demonstrate it on several profiles of different sizes. We do not claim that our synthetic data is representative of the Algerian merchant population."

---

## 9. Definition of done for us

- All five required behaviours and all four completion tests are demonstrable on a laptop, offline, in under three minutes.
- The forecast is reproducible from the same inputs, with a fixed seed.
- Every number on screen traces back to code, not to prose.
- The limits of the system are stated by the interface itself, not only by us in a pitch.
