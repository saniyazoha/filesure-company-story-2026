# AI Chats

This directory contains verbatim Markdown exports of the actual Antigravity AI conversation (`aba9ca2b-f819-4d17-8440-b9121f78592a`) used to scaffold, analyze, build, redesign, and deploy the **FileSure — A Company's Story** project.

## Included Conversation Files

| File | User Turns | Scope |
|---|---:|---|
| [`01-project-setup-and-data-analysis.md`](./01-project-setup-and-data-analysis.md) | 2 | Initial React + Vite project setup on `feature/company-story` and complete read-only analysis of `public/filings.json` (company events, mixed units, duplicates, revised accounts, missing FY `2020-21`, date contradiction, and suspected unit anomaly on `S1239`). |
| [`02-data-processing-and-tests.md`](./02-data-processing-and-tests.md) | 1 | Implementation of `src/utils/normalize.js`, `src/utils/validate.js`, `src/utils/story.js`, and automated Node tests (`tests/data-processing.test.js`) with audit trail preservation and zero silent corrections. |
| [`03-dashboard-development.md`](./03-dashboard-development.md) | 2 | First version of the Company Story Dashboard UI (overview KPI cards, custom SVG charts, financial history table, timeline, data quality warnings, JSON download) and full-width layout refinements. |
| [`04-sidebar-redesign.md`](./04-sidebar-redesign.md) | 1 | Redesign into a responsive multi-page purple & white financial analytics dashboard (Dashboard, Financials, Events, Data Quality, Data) with fixed left sidebar, hash routing, trend line chart, and rollback instructions. |
| [`05-vercel-setup-and-deployment.md`](./05-vercel-setup-and-deployment.md) | 6 | Vercel CLI onboarding, Vercel plugin & MCP verification, creating project `filesure` under team `filesure3`, diagnosing GitHub App linking, direct CLI production deployment to `https://filesure-azure.vercel.app`, and public access verification. |

## Export Method

- Exported programmatically from Antigravity's local full transcript log (`transcript_full.jsonl`).
- All **original user prompts** and **substantive assistant responses** are preserved verbatim with UTC timestamps—nothing was fabricated, summarized, or rewritten.
- For readability, internal tool-call logs, reasoning traces, raw command outputs, background task notifications, XML wrapper tags (`<USER_REQUEST>`, `<ADDITIONAL_METADATA>`), and trivial polling status pings (such as `"Waiting for ..."` or `"All steps complete."`) were omitted.
- No credentials, API keys, tokens, or private email addresses appear in the exported files.
