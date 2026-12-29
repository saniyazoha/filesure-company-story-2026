# 01 — Project Setup & Filings Data Analysis

> **Source:** Verbatim export from Antigravity conversation `aba9ca2b-f819-4d17-8440-b9121f78592a` (steps 0–42).
> **Summary:** Initial React + Vite project scaffolding on feature/company-story, followed by a complete read-only analysis of public/filings.json (company events, units, duplicates, revised accounts, missing FY, date contradictions, and suspected unit anomaly).
> **Export note:** Original user prompts and substantive assistant responses are preserved verbatim. Internal tool-call logs, thinking traces, system task notifications, XML wrapper tags, and brief polling status pings (such as `"Waiting for ..."` / `"All steps complete."`) are omitted for readability.

---
## Turn 1 — User

*Timestamp (UTC): `2026-12-29T07:23:19Z`*

We are building a take-home internship project for FileSure called "A Company's Story".

The goal is to turn company filings into a clear, responsive business intelligence dashboard.

Use React, Vite, JavaScript and CSS.

For now, ONLY create the basic project structure and initialize the application.

Create the following structure:

public/
  filings.json

src/
  components/
  utils/
    normalize.js
    validate.js
    story.js
  App.jsx
  App.css
  main.jsx

ai-chats/
  README.md

README.md
package.json
.gitignore
index.html

Requirements:
- Keep the architecture simple and modular.
- Separate data processing from UI components.
- Do not invent or hardcode financial data.
- Do not build the dashboard yet.
- Do not modify the main branch.
- Work only on the current feature/company-story branch.
- Do not commit or push automatically.
- Explain which files you created.
- Make sure the project can run using npm run dev.

First inspect the existing folder before making changes.
Avoid overwriting existing files unnecessarily.

---

### Assistant

*Timestamp (UTC): `2026-12-29T07:23:58Z`*

I created the project structure and starter files while preserving the existing `.gitignore` and `.gitattributes`. Next, I'll install the dependencies and verify that the app builds and serves cleanly.

---

### Assistant

*Timestamp (UTC): `2026-12-29T07:28:55Z`*

The sandboxed `npm install` couldn't reach the npm registry, so I'm retrying it with network access to install the dependencies.

---

## Turn 2 — User

*Timestamp (UTC): `2026-12-29T07:31:15Z`*

Read the complete public/filings.json file.

For now, only analyze the data. Do not modify any files.

Identify:
1. Company details and important events.
2. Revenue and profit for each financial year.
3. Duplicate filings.
4. Revised or conflicting accounts.
5. Missing financial years.
6. Different financial units.
7. Inconsistent dates.
8. Unusual financial values.

For every issue, mention the filing ID, the evidence,
and how you recommend handling it.

Do not invent missing data or silently correct values.
Do not commit, push, or switch branches.

---

### Assistant

*Timestamp (UTC): `2026-12-29T07:31:26Z`*

Here is the complete analysis of [filings.json](file:///c:/Users/Saniya%20Zoha/Documents/GitHub/filesure-company-story/public/filings.json) (19 entries across 18 unique filing IDs). No files were modified, and no commits, pushes, or branch switches were made.

*(Note from the previous turn: `npm install` and `npm run build` succeeded; the temporary dev-server probe task was stopped when this request arrived.)*

---

### 1. Company Details & Important Events

- **Company:** Tarangini Packaging Private Limited
- **Dataset note:** `"This company and every figure are made up."`
- **Filing span:** `2016-07-11` to `2025-10-30` (19 records; 10 `Accounts`, 3 `Annual return`, 6 corporate/event filings).

| Date (`filed`) | ID | Event | Key Details |
|---|---|---|---|
| `2016-07-11` | `S1001` | Incorporation | Initial directors: **Meera Joshi**, **Arvind Rao**; initial capital: `capital_inr: 100000` (₹1.00 lakh) |
| `2017-11-26` | `S1015` | Annual return (FY 2016-17) | `shareholders: 2` |
| `2018-11-29` | `S1043` | Annual return (FY 2017-18) | `shareholders: 2` |
| `2019-02-15` | `S1077` | Share allotment | `15,000` shares, `raised_inr: 4500000` (₹45.00 lakhs; implied ₹300/share) |
| `2019-06-30` | `S1190` | Loan repaid | Lender: **Sample Bank**, `amount_inr: 12000000` (₹1.20 crores) — **date precedes loan registration (see §7)** |
| `2020-01-20` | `S1102` | Loan registered | Lender: **Sample Bank**, `amount_inr: 12000000` (₹1.20 crores) |
| `2020-12-02` | `S1130` | Director left | **Arvind Rao** |
| `2020-12-02` | `S1131` | Director joined | **Farah Khan** (same-day transition; implied current board: Meera Joshi, Farah Khan) |
| `2023-11-28` | `S1205` | Annual return (FY 2022-23) | `shareholders: 5` (up from `2` in FY 2017-18) |

---

### 2. Revenue & Profit by Financial Year

Conversions use Indian numbering (`1 lakh = 100,000 INR`, `1 crore = 100 lakhs = 10,000,000 INR`). Values are **as reported** — no suspected errors have been corrected.

| FY | Filing ID(s) | Raw Unit | Raw Revenue | Raw Profit | Normalized Revenue (Lakhs) | Normalized Profit (Lakhs) | Profit Margin | Status / Notes |
|---|---|---|---:|---:|---:|---:|---:|---|
| `2016-17` | `S1014` | `rupees` | 1,840,000 | -310,000 | 18.40 | -3.10 | -16.85% | First (partial) FY post-incorporation |
| `2017-18` | `S1042` | `lakhs` | 96.4 | 4.1 | 96.40 | 4.10 | 4.25% | First full FY |
| `2018-19` | `S1081` (×2) | `lakhs` | 214.7 | 18.2 | 214.70 | 18.20 | 8.48% | **Duplicate entry** & mixed date format |
| `2019-20` | `S1129` | `lakhs` | 198.3 | -22.6 | 198.30 | -22.60 | -11.40% | Loss year; filed late (`2021-01-12`) |
| `2020-21` | — | — | — | — | — | — | — | **Missing** |
| `2021-22` | `S1166` | `lakhs` | 402.9 | 31.5 | 402.90 | 31.50 | 7.82% | Superseded original (`2022-10-27`) |
| `2021-22` | `S1171` | `lakhs` | 412.9 | 29.8 | 412.90 | 29.80 | 7.22% | **Revised** (`2022-12-15`, `note: "Revised"`) |
| `2022-23` | `S1204` | `crores` | 6.38 | 0.54 | 638.00 | 54.00 | 8.46% | Unit switches to `crores` |
| `2023-24` | `S1239` | `lakhs` | 8.91 | 0.77 | 8.91 | 0.77 | 8.64% | **Flagged anomaly** — suspected unit error (see §8) |
| `2024-25` | `S1266` | `lakhs` | 1,124.6 | 102.3 | 1,124.60 | 102.30 | 9.10% | Latest filing |

---

### 3. Duplicate Filings

- **Filing ID:** `S1081` ([filings.json](file:///c:/Users/Saniya%20Zoha/Documents/GitHub/filesure-company-story/public/filings.json#L55-L70))
- **Evidence:** Appears twice consecutively with identical `id` (`"S1081"`), `form` (`"Accounts"`), `financial_year` (`"2018-19"`), `unit` (`"lakhs"`), `revenue` (`214.7`), and `profit` (`18.2`). The only difference is the `filed` date format: `"29/10/2019"` vs. `"2019-10-29"` (same calendar date).
- **Recommended handling:** Normalize dates to ISO `YYYY-MM-DD` *before* deduplicating. Collapse exact matches on normalized `(id, form, financial_year, filed, unit, revenue, profit)` into one active record, prefer the ISO-formatted entry as canonical, and emit a data-quality warning recording that a duplicate entry was removed.

---

### 4. Revised or Conflicting Accounts

- **Filing IDs:** `S1166` and `S1171` ([filings.json](file:///c:/Users/Saniya%20Zoha/Documents/GitHub/filesure-company-story/public/filings.json#L95-L114))
- **Evidence:** Both are `form: "Accounts"` for `financial_year: "2021-22"` in `lakhs`, with different numbers:
  - `S1166` (filed `2022-10-27`): revenue `402.9`, profit `31.5` (no `note`).
  - `S1171` (filed `2022-12-15`, `note: "Revised"`): revenue `412.9`, profit `29.8`.
  - Difference (revised − original): revenue **`+10.0` lakhs (`+2.48%`)**, profit **`-1.7` lakhs (`-5.40%`)**.
- **Recommended handling:** Use `S1171` as the active figure for FY 2021-22 metrics and charts (explicitly marked `"Revised"` and filed later). Do **not** discard `S1166`: retain it in the audit trail/filing history as `"Superseded by S1171"`, flag FY 2021-22 with a "Revised filing" indicator, and show the original vs. revised delta in details.

---

### 5. Missing Financial Years (and Missing Annual Returns)

- **Missing Accounts & Annual return:**
  - **FY `2020-21`** (no filing ID)
  - **Evidence:** No entry has `"financial_year": "2020-21"`. Accounts jump directly from `S1129` (`2019-20`) to `S1166`/`S1171` (`2021-22`).
  - **Recommended handling:** Do not interpolate, carry forward, or fill with `0`. Render an explicit gap / `"Missing — not filed"` indicator in charts and tables, and avoid presenting `2019-20 → 2021-22` as a single-year YoY change (label it as a 2-year span if compared).
- **Incomplete Annual return coverage (secondary observation):**
  - Only `S1015` (`2016-17`), `S1043` (`2017-18`), and `S1205` (`2022-23`) exist. Annual returns are absent for `2018-19`, `2019-20`, `2020-21`, `2021-22`, `2023-24`, and `2024-25`.
  - **Recommended handling:** Display shareholder counts only for years explicitly reported; do not assume the count remained constant in unfiled years.

---

### 6. Different Financial Units

- **`Accounts` filings use 3 different units:**
  - `rupees`: `S1014` (FY 2016-17)
  - `lakhs`: `S1042` (FY 2017-18), `S1081` ×2 (FY 2018-19), `S1129` (FY 2019-20), `S1166` & `S1171` (FY 2021-22), `S1239` (FY 2023-24), `S1266` (FY 2024-25)
  - `crores`: `S1204` (FY 2022-23)
- **Corporate event filings use fixed INR fields (no `unit` key):**
  - `S1001`: `capital_inr: 100000`
  - `S1077`: `raised_inr: 4500000`
  - `S1102`: `amount_inr: 12000000`
  - `S1190`: `amount_inr: 12000000`
- **Recommended handling:** Convert all monetary values to a single canonical unit (e.g., INR or lakhs) inside `normalize.js` using explicit multipliers (`rupees: 1`, `lakhs: 100000`, `crores: 10000000`), and fail/flag any unrecognized unit. Preserve both the raw value/unit and the normalized value so the UI can show the exact source figures on inspection.

---

### 7. Inconsistent Dates & Ordering Anomalies

1. **Inconsistent date format**
   - **Filing ID:** `S1081` (first occurrence, [filings.json](file:///c:/Users/Saniya%20Zoha/Documents/GitHub/filesure-company-story/public/filings.json#L55-L62))
   - **Evidence:** `"filed": "29/10/2019"` (`DD/MM/YYYY`), while all other 18 entries — including the second `S1081` (`"2019-10-29"`) — use ISO `YYYY-MM-DD`.
   - **Recommended handling:** Parse both `YYYY-MM-DD` and `DD/MM/YYYY` explicitly into normalized ISO `YYYY-MM-DD`, retain the raw string for auditability, and flag non-ISO dates as a formatting inconsistency.

2. **Loan repaid before loan registered (chronological contradiction)**
   - **Filing IDs:** `S1190` and `S1102` ([filings.json](file:///c:/Users/Saniya%20Zoha/Documents/GitHub/filesure-company-story/public/filings.json#L71-L78), [filings.json](file:///c:/Users/Saniya%20Zoha/Documents/GitHub/filesure-company-story/public/filings.json#L115-L122))
   - **Evidence:** `S1190` (`Loan repaid`, lender `"Sample Bank"`, `amount_inr: 12000000`) has `"filed": "2019-06-30"`, which is **204 days (nearly 7 months) earlier** than `S1102` (`Loan registered`, same lender `"Sample Bank"`, same `amount_inr: 12000000`) with `"filed": "2020-01-20"`. In addition, `S1190`'s ID and array position sit between `S1171` (`2022-12-15`) and `S1204` (`2023-10-29`), suggesting the filing date may have a year typo — though this cannot be assumed.
   - **Recommended handling:** Do **not** alter either date. Sort timelines chronologically by parsed `filed` date, and attach a high-severity validation warning linking `S1190` and `S1102` explaining that the repayment date precedes the registration date.

3. **Array order / late filing observations (non-error)**
   - **Filing ID:** `S1129` (FY 2019-20 `Accounts`, filed `"2021-01-12"`) appears in the JSON array *before* `S1130` and `S1131` (both filed `"2020-12-02"`). It was also filed in January rather than the usual late-October window (`S1014`, `S1042`, `S1081`, `S1166`, `S1204`, `S1239`, `S1266`).
   - **Recommended handling:** Never rely on JSON array order or numeric filing IDs for sequencing; sort explicitly by normalized `filed` date (with deterministic tie-breaking on `id` for same-day events like `S1130` and `S1131`). Note the delayed FY 2019-20 filing date as contextual detail.

---

### 8. Unusual Financial Values

1. **Suspected unit mislabel (`lakhs` instead of `crores`)**
   - **Filing ID:** `S1239` (FY 2023-24 `Accounts`, [filings.json](file:///c:/Users/Saniya%20Zoha/Documents/GitHub/filesure-company-story/public/filings.json#L139-L147))
   - **Evidence:** Reported as `unit: "lakhs"`, `revenue: 8.91`, `profit: 0.77` — which implies:
     - A **−98.60%** revenue collapse from FY 2022-23 (`638.00` lakhs / `6.38` crores in `S1204`), followed by a **+12,521.8% (`126.2×`)** surge to FY 2024-25 (`1,124.60` lakhs in `S1266`).
     - Meanwhile, `profit / revenue` is **`8.64%`**, nearly identical to FY 2022-23 (`8.46%`) and FY 2024-25 (`9.10%`).
     - The immediately preceding `Accounts` filing (`S1204`) was reported in `"crores"`. If `S1239` were actually in crores (`891` lakhs / `77` lakhs), revenue growth would be smooth: `638 → 891 (+39.7%) → 1,124.6 (+26.2%)` lakhs.
   - **Recommended handling:** Do **not** silently change `unit` to `"crores"` or multiply by 100. Keep the as-reported unit/value in the normalized data, flag `S1239` as a suspected unit mismatch (`>90%` drop-and-rebound anomaly), visually isolate or badge it in charts (so it does not distort scale without explanation), and optionally provide a clearly labeled non-destructive note or user toggle showing `"as reported"` vs. `"if unit were crores (unverified)"`.

2. **Notable real-world swings (not necessarily data errors)**
   - **`S1014` (FY 2016-17):** Net loss of `-₹3.10 lakhs` (`-16.85%` margin) on `₹18.40 lakhs` revenue — expected for a partial first year post-incorporation (`2016-07-11`).
   - **`S1042` (FY 2017-18):** Revenue jump from `₹18.40` lakhs to `₹96.40` lakhs (`+423.9%` / `5.24×`) — consistent with first full year of operations.
   - **`S1129` (FY 2019-20):** Revenue dipped `−7.64%` (`₹214.7` → `₹198.3` lakhs) with a swing from `+₹18.2` lakhs profit to `−₹22.6` lakhs loss (`-11.40%` margin), filed late in January 2021 — plausible operational/macro downturn worth highlighting in the narrative, not flagging as corrupted data.

---

### Summary of Data-Quality Issues Found

| Issue | Filing ID(s) | Severity |
|---|---|---|
| Duplicate filing + `DD/MM/YYYY` date format | `S1081` (×2) | High |
| Loan repaid before loan registered | `S1190`, `S1102` | High |
| Suspected `lakhs` vs `crores` unit mislabel | `S1239` | High |
| Revised accounts conflicting with original | `S1166`, `S1171` | Medium |
| Missing financial year (FY 2020-21) | — | Medium |
| Mixed monetary units (`rupees`, `lakhs`, `crores`, `*_inr`) | All `Accounts` + `S1001`, `S1077`, `S1102`, `S1190` | Medium |
| Missing annual returns (6 FYs) | — | Low |
| Array order not chronological (`S1129` after `S1102`, before `S1130`) | `S1129`, `S1130`, `S1131` | Low |
