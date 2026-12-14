# WEB SPEC - C2 Cash Management Assistant (give this file + app_package.zip to the app builder / AI)

Read README_FOR_APP.md (inside app_package.zip) first for the file list. This file says what to build, page by page.

## 0. Rules that can never be broken
1. Every number shown comes from the files in app_package or from the formulas in section 5. No AI/LLM writes or changes a number.
2. Every page that shows data has a visible label: "Synthetic data - Ami Said is a fictional merchant".
3. Every page has the label: "Advisory only - this tool never pays or transfers money".
4. There is NO button that pays, transfers, sends a cheque or contacts a bank. Not even in the demo. Buttons may only: change a setting, add/edit a row in a table, recompute, download a report.
5. The reserve value used is always shown next to any risk or alert ("reserve used: 60,000 DA").
6. The band is always described as an 80% range (P10-P90), never as a guarantee.

## 1. Stack
Streamlit (Python 3.10+), pandas, numpy, plotly (charts), joblib + scikit-learn only if retraining later.
Run: `streamlit run app.py`. Files: unzip app_package.zip into `data/`.
Layout: `app.py` (sidebar + navigation), `pages/` (one file per page), `core/forecast_tools.py` (all formulas of section 5), `core/texts.py` (all sentences, EN/FR/AR), `data/` (package files).

## 2. Global layout
Top banner (every page): app name "Cash Assistant - by <bank name, fictional>" + the two labels (synthetic, advisory).
Sidebar (every page):
- Merchant: "Ami Said - grocery, Bordj Bou Arreridj (demo)" (only option for now)
- Reserve (number input, DA, default 60,000, step 5,000)
- Horizon: 7 days / 30 days (radio)
- Language: English / Francais / Arabic (Arabic = right-to-left text)
- Small text: "Data up to 2026-12-13 - forecast 2026-12-14 -> 2027-01-12"
Colors: band light blue, P50 dark blue line, reserve red dashed line, scenario orange dashed, alert days light red background. Money format: 122,940 DA. Dates: 2026-12-14 (Mon).

## 3. Pages (in this order in the navigation)

### Page 1 - Overview (first screen of the demo)
- 4 KPI cards: "Today's balance 122,940 DA" | "Lowest expected balance: <worst_p50> DA on <worst_day>" | "Missing to stay above reserve: <missing> DA (likely case)" | "Days at risk (>= 30% chance below reserve): <n> of <horizon>".
- The forecast chart (same as page 2, compact).
- The recommendation sentences (recommendation.json, current language), then the assumptions list.
- If the reserve in the sidebar is changed, cards + sentences recompute (formulas 5.1 and 5.5).

### Page 2 - Forecast
- Chart: x = dates, shaded P10-P90, P50 line, red reserve line with label "reserve <R> DA", markers on days with known payments (hover = payment labels from forecast_30d.csv "known_payments_detail").
- Horizon switch 7 / 30 days = show the first 7 or all 30 columns.
- Table under the chart: date, day, P10, P50, P90, risk below reserve (%), payments of the day. Rows with risk >= 30% highlighted.
- "Flagged dates" list: dates where P50 < reserve, and dates where risk >= 30%.
- Fixed sentence under the chart: "The shaded area is an 80% range: in 8 cases out of 10 we expect the real closing balance inside it. The line is the most likely value (P50)."
- Download button: "Download forecast (CSV)" (this is allowed: it is a file, not a payment).

### Page 3 - Known payments (editable table) - MANDATORY
- st.data_editor on upcoming_payments.csv: label, category, due date, expected date (usual delay), amount (+ in / - out), already late today.
- The user can add a row, edit a date or an amount, delete a row. Button "Recompute forecast".
- Recompute = formula 5.3 applied to every changed row, then redraw chart + KPIs.
- Show next to the table: "Expected date = due date + this type's usual delay (see page 5)".
- Warning text in red for rows already late today.

### Page 4 - Late invoice what-if - MANDATORY
- Select a payment (default: "BC-01 ... +48,000 DA, due 2026-12-28").
- Slider "Paid N days after the due date" (0 to 30) + checkbox "never paid within the horizon".
- Chart redraws with formula 5.3: base forecast (grey) vs scenario (orange), reserve line.
- Result box: "If BC-01 pays on <date>, your lowest balance is <x> DA on <date> (base: <y> DA). Days below the reserve: <a> instead of <b>."
- Also show bc01_scenarios.csv as a small table (the 4 exact scenarios computed in the notebook with the full simulation).
- Sentence: "Past delays of BC-01: 6, 12, 13 days. Advisory only: you may decide to call the customer; the app does nothing by itself."

### Page 5 - Why (explanations)
- "Does it add up?" box: start balance + known payments in - known payments out + everyday money = balance after 30 days (numbers from forecast_30d.csv sums).
- Biggest payments in the window (top 6 of upcoming_payments by amount, late ones marked).
- delay_habits.csv as a table with plain text: "Supplier invoices: paid on time 23% of the time, usually 3 days late".
- model_effects.csv in plain words: "First day of Ramadan: +X DA per day", "Week after Eid al-Adha: -X DA per day", etc. Hide technical names (translate column names to readable names).
- Assumptions list (recommendation.json).

### Page 6 - Model performance - MANDATORY
- model_performance.csv as a table: test, old way day 7, model day 7, old way day 30, model day 30, band coverage.
- Text: "Old way = repeat last week + payments on their paper date. Error = average gap between forecast and real closing balance, in DA."
- Split dates from metrics.json: Learn 2024-01-01..2025-12-31, Check 2026-01-01..2026-09-13, Final exam 2026-09-14..2026-12-13 (opened once).
- Honest note: "On Ami Said, the 30-day error was weaker in the final exam because of two new events not in his past (sales jump in September, competitor opening on 2026-10-04). On a second shop never seen, the same method cut the 30-day error by 43% and the 80% band held 86% of the time."

### Page 7 - Data and input - MANDATORY (opening balance + dated transactions in DZD)
- Demo: button "Load demo merchant (Ami Said)" = uses app_package files.
- Upload: opening balance (number) + transactions CSV with the template columns:
  date (YYYY-MM-DD), amount_dzd (positive), direction (in/out), category, label.
  Download button for an empty template CSV.
- After upload: show the daily totals and the running balance (opening + cumulative in - out) as a chart, plus checks: no missing dates, no negative amounts, duplicates found.
- Text: "Forecasting a new merchant's file uses the same engine (core/forecast_engine.py, next step). Until it is plugged in, the forecast pages use the demo merchant."
- Data card summary: synthetic, generator version, what is invented, no real person.

### Page 8 - Scan a bill (OCR) - PLACEHOLDER NOW, model plugged in later
Purpose: the merchant photographs a supplier invoice or a customer bill instead of typing it.
- st.file_uploader (jpg/png/pdf) + image preview.
- Call `extract_bill(image) -> dict` from `core/ocr.py`. For now it returns {} and the page shows "Automatic reading: coming soon - please fill the fields".
- Form (always shown, pre-filled when OCR works): date, due date (optional), amount (DA), direction (in = customer pays me / out = I pay), counterparty, category (purchases, rent, salaries, taxes, utilities, sales, carnet, other), label.
- The merchant MUST check and confirm the fields (human in the loop) before saving.
- Two buttons only: "Add as past transaction" (adds to the session transactions table) or "Add as known future payment" (adds a row to page 3 and recomputes). No pay button.
- Small text: "Images stay on this computer for the demo; use only fictional bills."
Interface for the future OCR model (keep exactly this so it plugs in without changing the page):
```python
def extract_bill(image_bytes: bytes) -> dict:
    """Return {"date": "YYYY-MM-DD", "due_date": "YYYY-MM-DD" or None, "amount_dzd": float,
    "direction": "in" or "out", "counterparty": str, "category": str, "label": str,
    "confidence": float between 0 and 1}. Return {} if nothing could be read."""
    return {}
```
Show fields with confidence < 0.8 in orange ("please check").

## 4. Navigation for the 2-minute demo
Overview (problem in one screen) -> Forecast (band + reserve, change reserve to 80,000 live) -> Late invoice (move the BC-01 slider) -> Why (it adds up, delay habits) -> Model performance (honest scores) -> Scan a bill (show the flow, say "coming next").

## 5. Formulas (core/forecast_tools.py)
All arrays: paths = np.load("paths_base.npy"), shape (1000, 30); column j = closing balance of day j+1 (j=0 is 2026-12-14).
5.1 Band and risk for any reserve R:
    p10, p50, p90 = np.percentile(paths, [10, 50, 90], axis=0); risk = (paths < R).mean(axis=0)
5.2 Horizon 7 days: use columns 0..6 only.
5.3 Move / add / delete a known payment (amount a, + in / - out):
    old index i0 = day index of its expected date (None if outside the window), new index i1 (None if outside / never).
    new_paths = paths.copy(); if i0 is not None: new_paths[:, i0:] -= a; if i1 is not None: new_paths[:, i1:] += a
    (adding a new payment = only the second step; deleting = only the first step).
    This shifts all 1,000 futures by the same amount from that day on (simple and exact for the amount; the timing randomness of that one payment is ignored, which is fine for a what-if).
5.4 Lowest point: i = argmin(p50); show date, p50[i], p10[i], p90[i].
5.5 Missing to stay above reserve R: likely = max(0, R - min(p50)); bad case = max(0, R - min(p10)).
5.6 Flagged dates: P50 < R, or risk >= 0.30.

## 6. Texts (core/texts.py) - fill numbers by code only
Use the templates of recommendation.json (sentences_en / sentences_ar) and recompute their numbers with 5.4-5.5 when the reserve or a payment changes. French version: same sentences translated once by a human. If an LLM is ever used to rephrase, it may only reword; every number in its output must exist in the computed table, otherwise show the template sentence instead.

## 7. Acceptance checklist (from the challenge guide)
[ ] opening balance + dated transactions in DZD can be entered (page 7)
[ ] known future events shown and editable (page 3)
[ ] daily closing cash for 7 and 30 days with 80% band (pages 1-2)
[ ] reserve value shown + dates below it flagged (pages 1-2)
[ ] each recommendation cites forecast numbers + lists assumptions (pages 1, 5)
[ ] one sentence explaining the band (page 2)
[ ] late-invoice case: chart changes when the payment is late (page 4)
[ ] model performance: held-out dates, day 7 and day 30 error, baseline, coverage (page 6)
[ ] "synthetic data" + "advisory only" on every page; no payment button anywhere
