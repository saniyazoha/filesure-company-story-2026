# 02 — Data Processing Layer & Automated Tests

> **Source:** Verbatim export from Antigravity conversation `aba9ca2b-f819-4d17-8440-b9121f78592a` (steps 43–59).
> **Summary:** Implementation of src/utils/normalize.js, src/utils/validate.js, src/utils/story.js, and tests/data-processing.test.js with audit trail preservation and zero silent corrections.
> **Export note:** Original user prompts and substantive assistant responses are preserved verbatim. Internal tool-call logs, thinking traces, system task notifications, XML wrapper tags, and brief polling status pings (such as `"Waiting for ..."` / `"All steps complete."`) are omitted for readability.

---
## Turn 1 — User

*Timestamp (UTC): `2026-12-29T07:34:15Z`*

Based on your previous analysis of public/filings.json, implement the data processing layer.

For this step, work only on data processing and validation. Do not build the dashboard UI yet.

Implement the following:

1. normalize.js
- Normalize monetary values into INR lakhs.
- Support rupees, lakhs and crores.
- Normalize both ISO and DD/MM/YYYY dates.
- Preserve original values and units.
- Handle invalid or unknown units safely.

2. validate.js
- Detect duplicate filings.
- Detect missing financial years.
- Detect revised and superseded accounts.
- Detect inconsistent event dates.
- Detect unusual revenue changes.
- Detect missing annual returns.
- Return structured warnings with severity, filing IDs, evidence and handling decisions.

3. story.js
- Generate a year-by-year company story from processed data.
- Calculate revenue, profit, profit margin and year-over-year growth where valid.
- Handle missing years without treating them as zero.
- Generate chronological corporate events.
- Use explicitly revised accounts as the active figures.

Important requirements:
- Never modify the original filings.json.
- Never silently correct suspicious financial values.
- Never invent missing information.
- Keep all calculations data-driven.
- Do not hardcode company-specific filing IDs or financial values.
- Preserve an audit trail for all processing decisions.
- Handle empty, malformed and large datasets safely.
- Add automated tests for the main processing rules.

Work only on the current feature/company-story branch.
Do not commit, push, merge or switch branches.

Before implementing, briefly explain your approach.
After implementation, run the tests and build, and report the results.

---

### Assistant

*Timestamp (UTC): `2026-12-29T07:34:15Z`*

I will implement the data processing layer as a three-stage, pure, zero-hardcoding pipeline that preserves raw source values and records an audit trail at every step:

1. **`src/utils/normalize.js`** — Converts monetary values (`rupees`, `lakhs`, `crores`, plus `*_inr` event fields) into canonical **INR lakhs**, parses both `YYYY-MM-DD` and `DD/MM/YYYY` dates with strict calendar validation, preserves all original values/units/fields, and flags unknown units, invalid numbers, or malformed records safely without throwing.
2. **`src/utils/validate.js`** — Runs a single-pass / grouped validation suite over normalized filings to detect duplicates (collapsing exact normalized matches while flagging conflicting duplicate IDs), revised/superseded accounts, missing financial years and annual returns, inconsistent event dates (loan repayment before registration, events before incorporation, out-of-order inputs), and unusual revenue swings / suspected unit mismatches. Returns structured warnings (`severity`, `code`, `filingIds`, `financialYears`, `evidence`, `handlingDecision`) without silently altering suspicious values.
3. **`src/utils/story.js`** — Builds a year-by-year company story covering every FY across the observed span (keeping missing years as `null`, never `0`), uses explicitly revised accounts as active figures, computes margins and single-year YoY growth only where valid (keeping multi-year gap comparisons separate), tracks board/shareholder facts strictly as filed, and emits chronological corporate events plus the combined audit trail.
4. **`tests/data-processing.test.js`** — Automated tests via Node's built-in `node:test` runner verifying normalization, validation, story generation, empty/malformed inputs, edge cases, large-dataset handling, and full integration against `public/filings.json` (read-only).

Implementing these files now.

---

### Assistant

*Timestamp (UTC): `2026-12-29T07:36:37Z`*

All 8 automated tests passed. Waiting for the Vite production build and git status check to finish.

---

### Assistant

*Timestamp (UTC): `2026-12-29T07:36:44Z`*

The data processing layer and automated tests are implemented and verified.

### What Was Implemented

1. **[normalize.js](file:///c:/Users/Saniya%20Zoha/Documents/GitHub/filesure-company-story/src/utils/normalize.js)**
   - Converts `rupees` (`rupee`, `inr`), `lakhs` (`lakh`), and `crores` (`crore`) into canonical **INR lakhs** (`convertToLakhs`), plus dynamically converts all `*_inr` event fields (`capital_inr`, `raised_inr`, `amount_inr`, etc.).
   - Parses both ISO `YYYY-MM-DD` and `DD/MM/YYYY` dates with strict calendar validation (`normalizeDate`) and validates consecutive financial years (`parseFinancialYear`).
   - Preserves original values, raw date strings, raw units, and shallow snapshots in `raw` / `rawValues` without mutating inputs.
   - Safely handles invalid/unknown units, bad numbers, empty/malformed inputs, and appends conversion/error entries to `auditTrail`.

2. **[validate.js](file:///c:/Users/Saniya%20Zoha/Documents/GitHub/filesure-company-story/src/utils/validate.js)**
   - Propagates normalization warnings (`NON_ISO_DATE`, `INVALID_DATE`, `INVALID_OR_UNKNOWN_UNIT`, `INVALID_MONETARY_VALUE`, `MALFORMED_RECORD`, etc.).
   - Detects exact duplicate filings post-normalization (`DUPLICATE_FILING`, preferring ISO date format as canonical) and separately flags conflicting duplicate IDs (`CONFLICTING_DUPLICATE_ID`) without silently dropping them.
   - Resolves multiple `Accounts` filings per FY: selects explicitly revised filings as active (`REVISED_ACCOUNTS`, preserving superseded originals with exact deltas) or flags unannotated conflicts (`CONFLICTING_ACCOUNTS`).
   - Detects missing FY `Accounts` (`MISSING_FINANCIAL_YEAR`, with safe year-span guard) and missing `Annual return` years (`MISSING_ANNUAL_RETURN`).
   - Detects inconsistent dates: loan repayments dated before matching loan registrations (`INCONSISTENT_EVENT_DATE`), events before incorporation (`EVENT_BEFORE_INCORPORATION`), accounts filed before FY start, and out-of-order source arrays (`OUT_OF_ORDER_FILINGS`).
   - Detects unusual revenue swings (`UNUSUAL_REVENUE_CHANGE`), negative revenue (`NEGATIVE_REVENUE`), and suspected `lakhs`-vs-`crores` unit mislabels (`SUSPECTED_UNIT_MISMATCH`) — **never silently correcting reported values**.
   - Returns structured warnings (`id`, `code`, `severity`, `category`, `message`, `filingIds`, `financialYears`, `evidence`, `handlingDecision`) plus `auditTrail` and `summary`.

3. **[story.js](file:///c:/Users/Saniya%20Zoha/Documents/GitHub/filesure-company-story/src/utils/story.js)**
   - Generates a year-by-year `yearlyStory` covering every FY in the observed span, leaving missing years as `null` (`status: 'missing'`) rather than `0`.
   - Uses explicitly revised accounts as active figures and attaches `supersededFilings` with deltas.
   - Calculates `revenueLakhs`, `profitLakhs`, `profitMarginPct`, single-year `revenueYoY` / `profitYoY` (only when consecutive prior FY exists, flagging `isReliable: false` when either year has an anomaly), and keeps multi-year gap comparisons separate (`revenueSincePriorReported`).
   - Produces chronologically sorted `events` (corporate filings, board transitions, equity allotments, loans, annual returns), `headlineMetrics` (current directors, latest reported shareholders, total equity raised, latest reported/unflagged FY, peak unflagged revenue), and combined `auditTrail`.
   - Exports `processCompanyFilings(rawData, options)` as an end-to-end helper.

4. **[data-processing.test.js](file:///c:/Users/Saniya%20Zoha/Documents/GitHub/filesure-company-story/tests/data-processing.test.js)** & **[package.json](file:///c:/Users/Saniya%20Zoha/Documents/GitHub/filesure-company-story/package.json)**
   - Added `"test": "node --test"` using Node's built-in test runner (no extra packages).
   - Covers unit conversions, unknown/invalid units, date/FY parsing, full read-only integration against [filings.json](file:///c:/Users/Saniya%20Zoha/Documents/GitHub/filesure-company-story/public/filings.json), empty/null/malformed datasets, conflicting duplicate IDs, and a 5,000-filing scale test.

### Verification Results

- **`npm test`**: **8/8 passed** (0 failed, 868.7ms total; 5,000-filing test completed in 122.6ms).
- **`npm run build`**: Succeeded (`vite build` — 29 modules transformed, built in 4.64s).
- **Git state**: Still on `feature/company-story`. [filings.json](file:///c:/Users/Saniya%20Zoha/Documents/GitHub/filesure-company-story/public/filings.json) was not modified. No commits, pushes, merges, or branch switches were performed.

*(No dashboard UI was built yet — ready whenever you want to move on to the UI layer.)*
