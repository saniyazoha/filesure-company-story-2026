# FileSure — A Company's Story

A responsive, multi-page financial analytics dashboard built as a take-home internship project for **FileSure**. The application transforms raw company filings (`public/filings.json`) into a normalized, validated, and auditable year-by-year company story—never silently altering suspicious values or inventing missing data.

**Live Deployment:** https://filesure-azure.vercel.app

**Repository:** https://github.com/saniyazoha/filesure-company-story-2026

> **Dataset note:** `public/filings.json` contains synthetic sample filings for **Tarangini Packaging Private Limited** (explicitly marked `"This company and every figure are made up."`).

---

## Project Objectives

- Separate pure data processing, validation, and narrative generation from UI components.
- Normalize heterogeneous filing units (`rupees`, `lakhs`, `crores`, and `*_inr` fields) into canonical **INR lakhs** and dates (`YYYY-MM-DD` and `DD/MM/YYYY`) into ISO format while preserving original raw values.
- Detect and surface data-quality issues—duplicates, revised/superseded accounts, missing financial years, missing annual returns, date contradictions, and suspected unit anomalies—without silently correcting reported numbers.
- Present an accessible, responsive, multi-page financial analytics dashboard with full JSON export capability and an auditable processing trail.

---

## Technologies Used

- **React 19** (`react`, `react-dom`)
- **Vite 7** (`vite`, `@vitejs/plugin-react`)
- **JavaScript (ES Modules)**
- **Custom CSS** (responsive purple & white analytics theme, tabular numerals, CSS custom properties)
- **Custom inline SVG visualizations** (zero external charting or icon libraries)
- **Custom hash router** (`#/dashboard`, `#/financials`, `#/events`, `#/data-quality`, `#/data`) with zero routing dependencies
- **Node.js built-in test runner** (`node --test` with `node:assert/strict`)
- **Vercel** (production deployment)

---

## Implemented Pages & Features

The application uses a fixed left sidebar on desktop and a collapsible slide-over drawer on tablet/mobile:

1. **Dashboard (`#/dashboard`)**
   - Company name, overview metadata, dataset note banner, and top-right **Download JSON** button.
   - Four primary KPI summary cards: Latest Revenue, Latest Profit, Profit Margin, and Data Quality Warnings count (with high-severity count and quick link to Data Quality).
   - Compact **Financial Trend** bar chart (missing FYs shown as hatched gaps; flagged anomalies marked in amber).
   - **Recent Events** preview showing the 4 most recent chronological filings.
   - Compact **Company Snapshot** strip (current directors, latest reported shareholders with FY, and total equity raised).

2. **Financials (`#/financials`)**
   - Highlight cards for peak unflagged revenue, reported vs. missing FY coverage, revised active filings, and flagged years.
   - Interactive **Revenue & Profit Comparison** grouped bar chart (default `Revenue & Profit` view, toggleable to `Profit Focus` for reading net losses and smaller profits) with hover/focus inspection readout.
   - Interactive **Revenue & Profit Trend Lines** chart (`Both`, `Revenue`, `Profit` toggles) that breaks lines cleanly across missing financial years and marks flagged anomalies.
   - Complete **Financial History** table with revenue, profit, margin, YoY growth, raw unit subtitles, explicit missing rows (`—`), asterisk flags on unreliable YoY values, multi-year gap annotations, and expandable row details showing original units, superseded filing deltas, and narrative highlights.

3. **Events (`#/events`)**
   - Complete chronological corporate timeline grouped by calendar year.
   - Category filters (`All` selected by default, `Board & Governance`, `Capital & Debt`, `Annual Returns`).
   - Inline warning callouts for date-inconsistency findings (while preserving original filing dates).

4. **Data Quality (`#/data-quality`)**
   - Category breakdown cards (Duplicate Records, Missing FY Accounts, Revised / Conflicting, Date Issues, Unit / Value Anomalies, Missing Annual Returns).
   - Severity filter pills (`All` selected by default, `High`, `Medium`, `Low`).
   - Structured warning cards displaying severity, plain-English message, affected filing IDs and FY chips, handling decision, and collapsible raw JSON evidence.
   - Collapsible **Processing Audit Trail** panel listing decisions recorded across normalization, validation, and story generation.

5. **Data (`#/data`)**
   - JSON preview explorer with tabs for **Processed Story**, **Warnings**, **Audit Trail**, and **Raw Filings (read-only)**.
   - Live search box and contextual status/severity/stage filters.
   - Byte/line count indicator, **Copy JSON** button, and **Download JSON** button (exports the processed company story JSON).

---

## Data Processing & Validation

The pipeline is invoked through `processCompanyFilings()` in `src/utils/story.js` and keeps `public/filings.json` completely unmodified:

1. **`src/utils/normalize.js`**
   - Converts `rupees`, `lakhs`, `crores`, and all `*_inr` event fields into canonical **INR lakhs**.
   - Parses both ISO `YYYY-MM-DD` and `DD/MM/YYYY` dates with strict calendar validation, and validates consecutive financial years.
   - Preserves original raw values, raw units, and date strings; handles invalid/unknown units, bad numbers, empty inputs, and malformed records safely without throwing.

2. **`src/utils/validate.js`**
   - Collapses exact normalized duplicates (`DUPLICATE_FILING`, preferring ISO date format as canonical) while flagging conflicting duplicate IDs (`CONFLICTING_DUPLICATE_ID`).
   - Resolves multiple `Accounts` filings per FY by choosing explicitly revised accounts as active (`REVISED_ACCOUNTS`, retaining superseded originals with deltas) or flagging unannotated conflicts (`CONFLICTING_ACCOUNTS`).
   - Detects missing financial year accounts (`MISSING_FINANCIAL_YEAR`) and missing annual returns (`MISSING_ANNUAL_RETURN`).
   - Detects inconsistent event dates—including loan repayments dated before matching loan registrations (`INCONSISTENT_EVENT_DATE`), events prior to incorporation, accounts filed before FY start, and out-of-order source arrays.
   - Detects unusual revenue swings (`UNUSUAL_REVENUE_CHANGE`), negative revenue (`NEGATIVE_REVENUE`), and suspected unit mislabels (`SUSPECTED_UNIT_MISMATCH`) **without silently modifying values**.
   - Emits structured warnings with `id`, `code`, `severity`, `category`, `message`, `filingIds`, `financialYears`, `evidence`, and `handlingDecision`.

3. **`src/utils/story.js`**
   - Builds the year-by-year `yearlyStory` covering the full observed FY span, keeping missing years as `null` (`status: "missing"`) rather than `0`.
   - Computes profit margins and single-year YoY growth only across consecutive years (marking comparisons involving anomalies as `isReliable: false` and keeping multi-year gap comparisons separate in `revenueSincePriorReported`).
   - Generates chronologically sorted corporate `events`, `headlineMetrics`, and the combined `auditTrail`.

---

## Project Structure

```text
public/
  filings.json                    # Unmodified source company filings dataset
src/
  components/
    CompanyTimeline.jsx           # Chronological & year-grouped event timeline
    DataQualityPanel.jsx          # Filterable validation warnings & audit trail
    FinancialChart.jsx            # Custom SVG bar chart (compact & full modes)
    FinancialTable.jsx            # Year-wise financial history table with details
    Icons.jsx                     # Reusable inline SVG icon components
    Sidebar.jsx                   # Fixed desktop / collapsible mobile sidebar
    TrendLineChart.jsx            # Custom SVG trend line chart with missing-FY breaks
    Header.jsx                    # Legacy component from initial single-page version
    OverviewCards.jsx             # Legacy component from initial single-page version
  pages/
    DashboardPage.jsx             # Summary overview + top-right Download JSON
    FinancialsPage.jsx            # Full charts & yearly financial table
    EventsPage.jsx                # Complete year-grouped corporate timeline
    DataQualityPage.jsx           # Category breakdown & full validation warnings
    DataPage.jsx                  # Searchable JSON explorer & export tools
  utils/
    normalize.js                  # Unit, date, FY & schema normalization
    validate.js                   # Data-quality checks & structured warnings
    story.js                      # Story builder & processCompanyFilings() pipeline
    format.js                     # Indian-lakh, percentage, date & label formatters
    router.js                     # Lightweight hash-routing hook
  App.jsx                         # App shell, data loader, routing & JSON export
  App.css                         # Purple & white responsive design system
  main.jsx                        # React entry point
tests/
  data-processing.test.js         # Automated unit, integration & scale tests
ai-chats/
  01-project-setup-and-data-analysis.md
  02-data-processing-and-tests.md
  03-dashboard-development.md
  04-sidebar-redesign.md
  05-vercel-setup-and-deployment.md
  README.md                       # Index and export methodology
index.html                        # Vite HTML entry point
package.json                      # Metadata, scripts & dependencies
package-lock.json                 # Locked dependency tree
vite.config.js                    # Vite configuration
.gitignore                        # Git ignore rules
```

*(Note: `Header.jsx` and `OverviewCards.jsx` remain in the repository from the initial single-page dashboard checkpoint and are not mounted by the current multi-page sidebar layout.)*

---

## Local Development

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

---

## Testing

Run the automated test suite (Node.js built-in test runner):

```bash
npm test
```

`tests/data-processing.test.js` covers:
- Currency unit conversions (`rupees`, `lakhs`, `crores`, `INR`)
- Unknown/invalid units and malformed monetary values
- ISO and `DD/MM/YYYY` date parsing and invalid calendar date rejection
- Financial year parsing and validation
- Read-only integration tests against `public/filings.json` (duplicates, revised accounts, missing FY `2020-21`, missing annual returns, loan date contradiction, suspected unit anomaly on `S1239`, YoY reliability flags, chronological events)
- Empty, `null`, and malformed dataset safety
- Conflicting duplicate filing ID handling
- Large-dataset processing (5,000 filings)

---

## Production Build

Build the production bundle into `dist/`:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

---

## AI Conversation Documentation

Verbatim exports of the Antigravity AI session used to analyze the dataset, build the processing layer and dashboard, redesign the multi-page sidebar layout, and deploy to Vercel are documented in the [`ai-chats/`](./ai-chats/) folder:

- [`ai-chats/README.md`](./ai-chats/README.md) — Index and export methodology
- [`01-project-setup-and-data-analysis.md`](./ai-chats/01-project-setup-and-data-analysis.md)
- [`02-data-processing-and-tests.md`](./ai-chats/02-data-processing-and-tests.md)
- [`03-dashboard-development.md`](./ai-chats/03-dashboard-development.md)
- [`04-sidebar-redesign.md`](./ai-chats/04-sidebar-redesign.md)
- [`05-vercel-setup-and-deployment.md`](./ai-chats/05-vercel-setup-and-deployment.md)
