/**
 * Story generation helpers for turning validated company filings into a
 * structured, year-by-year narrative and chronological corporate timeline.
 * Strictly data-driven: never invents missing years or silently alters figures.
 */

import { normalizeFilings, roundNumber } from './normalize.js';
import { validateFilings } from './validate.js';

const EVENT_SORT_PRIORITY = {
  incorporation: 0,
  'director left': 1,
  'director joined': 2,
  'share allotment': 3,
  'loan registered': 4,
  'loan repaid': 5,
  'annual return': 6,
};

function formatFinancialYear(startYear) {
  const endTwoDigits = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endTwoDigits}`;
}

function computeMarginPct(revenueLakhs, profitLakhs) {
  if (
    typeof revenueLakhs !== 'number' ||
    typeof profitLakhs !== 'number' ||
    !Number.isFinite(revenueLakhs) ||
    !Number.isFinite(profitLakhs) ||
    revenueLakhs <= 0
  ) {
    return null;
  }
  return roundNumber((profitLakhs / revenueLakhs) * 100, 2);
}

function computePctChange(previous, current) {
  if (
    typeof previous !== 'number' ||
    typeof current !== 'number' ||
    !Number.isFinite(previous) ||
    !Number.isFinite(current) ||
    previous === 0
  ) {
    return null;
  }
  return roundNumber(((current - previous) / Math.abs(previous)) * 100, 2);
}

function formatLakhs(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'N/A';
  return `${roundNumber(value, 2)} lakhs`;
}

function classifyProfitTransition(prevProfit, currProfit) {
  if (prevProfit === null || currProfit === null) return null;
  if (prevProfit < 0 && currProfit >= 0) return 'loss_to_profit';
  if (prevProfit >= 0 && currProfit < 0) return 'profit_to_loss';
  if (prevProfit < 0 && currProfit < 0) return 'loss_to_loss';
  return 'profit_to_profit';
}

function summarizeCorporateEvent(filing) {
  switch (filing.formNormalized) {
    case 'incorporation': {
      const directorCount = filing.directors?.length ?? 0;
      const capital = filing.amountsLakhs?.capital_inr;
      return `Company incorporated with ${directorCount} initial director(s)${capital !== null && capital !== undefined ? ` and ${formatLakhs(capital)} initial capital` : ''}.`;
    }
    case 'share allotment': {
      const raised = filing.amountsLakhs?.raised_inr;
      const pricePerShare =
        filing.shares && filing.shares > 0 && typeof filing.amountsInr?.raised_inr === 'number'
          ? roundNumber(filing.amountsInr.raised_inr / filing.shares, 2)
          : null;
      return `Allotted ${filing.shares ?? 'unknown'} shares${raised !== null && raised !== undefined ? `, raising ${formatLakhs(raised)}` : ''}${pricePerShare !== null ? ` (${pricePerShare} INR/share implied)` : ''}.`;
    }
    case 'loan registered': {
      const amount = filing.amountsLakhs?.amount_inr;
      return `Loan registered with ${filing.lender ?? 'unknown lender'}${amount !== null && amount !== undefined ? ` for ${formatLakhs(amount)}` : ''}.`;
    }
    case 'loan repaid': {
      const amount = filing.amountsLakhs?.amount_inr;
      return `Loan repaid to ${filing.lender ?? 'unknown lender'}${amount !== null && amount !== undefined ? ` for ${formatLakhs(amount)}` : ''}.`;
    }
    case 'director left':
      return `Director ${filing.name ?? 'unknown'} departed the board.`;
    case 'director joined':
      return `Director ${filing.name ?? 'unknown'} joined the board.`;
    case 'annual return':
      return `Annual return filed for FY ${filing.financialYear ?? 'unknown'}${filing.shareholders !== null ? ` (${filing.shareholders} shareholders)` : ''}.`;
    default:
      return `${filing.form ?? 'Filing'} recorded.`;
  }
}

function compareEventsChronologically(a, b) {
  if (a.filedDate && b.filedDate && a.filedDate !== b.filedDate) {
    return a.filedDate < b.filedDate ? -1 : 1;
  }
  if (a.filedDate && !b.filedDate) return -1;
  if (!a.filedDate && b.filedDate) return 1;

  const prioA = EVENT_SORT_PRIORITY[a.formNormalized] ?? 99;
  const prioB = EVENT_SORT_PRIORITY[b.formNormalized] ?? 99;
  if (prioA !== prioB) return prioA - prioB;

  const idA = a.id ?? '';
  const idB = b.id ?? '';
  if (idA !== idB) return idA < idB ? -1 : 1;

  return a.sourceIndex - b.sourceIndex;
}

function buildWarningsByYear(warnings) {
  const map = new Map();
  for (const warning of warnings) {
    for (const fy of warning.financialYears) {
      const list = map.get(fy);
      if (list) list.push(warning);
      else map.set(fy, [warning]);
    }
  }
  return map;
}

function buildWarningsByFilingId(warnings) {
  const map = new Map();
  for (const warning of warnings) {
    for (const id of warning.filingIds) {
      const list = map.get(id);
      if (list) list.push(warning);
      else map.set(id, [warning]);
    }
  }
  return map;
}

function buildCurrentDirectors(events) {
  const directors = new Set();
  for (const event of events) {
    if (event.formNormalized === 'incorporation' && Array.isArray(event.details.directors)) {
      for (const name of event.details.directors) {
        directors.add(name);
      }
    } else if (event.formNormalized === 'director joined' && event.details.name) {
      directors.add(event.details.name);
    } else if (event.formNormalized === 'director left' && event.details.name) {
      directors.delete(event.details.name);
    }
  }
  return [...directors];
}

function isNormalizedDataset(input) {
  return (
    input !== null &&
    typeof input === 'object' &&
    !Array.isArray(input) &&
    Array.isArray(input.filings) &&
    input.meta?.targetUnit === 'lakhs'
  );
}

/**
 * Generate a structured, year-by-year company story from normalized and validated
 * filings. Also accepts raw dataset input as a convenience.
 *
 * @param {object | Array<object>} normalizedOrRaw
 * @param {object} [validationResult]
 */
export function buildCompanyStory(normalizedOrRaw, validationResult) {
  const normalized = isNormalizedDataset(normalizedOrRaw)
    ? normalizedOrRaw
    : normalizeFilings(normalizedOrRaw);
  const validation = validationResult ?? validateFilings(normalized);

  const auditTrail = [
    ...validation.auditTrail,
    {
      stage: 'story',
      action: 'BUILD_COMPANY_STORY',
      filingIds: [],
      financialYears: [],
      reason: `Generated story from ${validation.activeFilings.length} active filing(s) with ${validation.warnings.length} warning(s).`,
    },
  ];

  const warningsByYear = buildWarningsByYear(validation.warnings);
  const warningsByFilingId = buildWarningsByFilingId(validation.warnings);

  // Build chronological corporate events (non-Accounts active filings)
  const rawEvents = validation.activeFilings.filter((f) => f.formNormalized !== 'accounts');
  const events = rawEvents
    .map((filing) => {
      const filingWarnings = filing.id ? (warningsByFilingId.get(filing.id) ?? []) : [];
      const isDateFlagged = filingWarnings.some(
        (w) =>
          w.code === 'INCONSISTENT_EVENT_DATE' ||
          w.code === 'EVENT_BEFORE_INCORPORATION' ||
          w.code === 'INVALID_DATE'
      );

      return {
        id: filing.id,
        form: filing.form,
        formNormalized: filing.formNormalized,
        filedDate: filing.filedDate,
        rawDate: filing.rawDate,
        financialYear: filing.financialYear,
        summary: summarizeCorporateEvent(filing),
        details: {
          directors: filing.directors,
          name: filing.name,
          lender: filing.lender,
          shares: filing.shares,
          shareholders: filing.shareholders,
          amountsInr: filing.amountsInr,
          amountsLakhs: filing.amountsLakhs,
        },
        warnings: filingWarnings,
        isDateFlagged,
        sourceIndex: filing.sourceIndex,
      };
    })
    .sort(compareEventsChronologically);

  // Map Annual return filings by FY
  const annualReturnByYear = new Map();
  for (const filing of validation.activeFilings) {
    if (filing.formNormalized === 'annual return' && filing.financialYear) {
      annualReturnByYear.set(filing.financialYear, {
        filingId: filing.id,
        filedDate: filing.filedDate,
        shareholders: filing.shareholders,
      });
    }
  }

  // Determine FY span to emit (never invent data for missing years)
  const accountStartYears = Object.values(validation.activeAccountsByYear)
    .map((f) => f.fyStartYear)
    .filter((y) => typeof y === 'number' && Number.isFinite(y));

  const allStartYears = validation.activeFilings
    .map((f) => f.fyStartYear)
    .filter((y) => typeof y === 'number' && Number.isFinite(y));

  const spanYearsSource = accountStartYears.length > 0 ? accountStartYears : allStartYears;
  const hasInvalidYearSpan = validation.warnings.some((w) => w.code === 'INVALID_YEAR_SPAN');

  const yearlyStory = [];
  if (spanYearsSource.length > 0 && !hasInvalidYearSpan) {
    const minYear = Math.min(...spanYearsSource);
    const maxYear = Math.max(...spanYearsSource);

    let lastReportedEntry = null;

    for (let y = minYear; y <= maxYear; y += 1) {
      const fy = formatFinancialYear(y);
      const account = validation.activeAccountsByYear[fy] ?? null;
      const yearWarnings = warningsByYear.get(fy) ?? [];
      const annualReturn = annualReturnByYear.get(fy) ?? null;

      if (!account) {
        yearlyStory.push({
          financialYear: fy,
          startYear: y,
          endYear: y + 1,
          status: 'missing',
          isMissing: true,
          isRevised: false,
          hasAnomaly: false,
          activeFilingId: null,
          filedDate: null,
          rawUnit: null,
          rawRevenue: null,
          rawProfit: null,
          revenueLakhs: null,
          profitLakhs: null,
          profitMarginPct: null,
          revenueYoY: {
            pct: null,
            deltaLakhs: null,
            basis: 'unavailable',
            comparedToFY: null,
            spanYears: null,
            isReliable: false,
          },
          revenueSincePriorReported: null,
          profitYoY: {
            pct: null,
            deltaLakhs: null,
            basis: 'unavailable',
            comparedToFY: null,
            spanYears: null,
            transition: null,
            isReliable: false,
          },
          supersededFilings: [],
          annualReturn,
          warnings: yearWarnings,
          highlights: [`No Accounts filing available for FY ${fy}; values intentionally left blank.`],
        });
        continue;
      }

      const accountWarnings = account.id ? (warningsByFilingId.get(account.id) ?? []) : [];
      const hasSuspectedMismatch = accountWarnings.some(
        (w) => w.code === 'SUSPECTED_UNIT_MISMATCH' && w.financialYears[1] === fy
          ? true
          : w.code === 'SUSPECTED_UNIT_MISMATCH' && w.filingIds[0] === account.id
      );
      const hasUnitError = account.unitError !== null;
      const hasAnomaly = hasSuspectedMismatch || hasUnitError || (account.revenueLakhs !== null && account.revenueLakhs < 0);

      const allForYear = validation.allAccountsByYear[fy] ?? [account];
      const supersededForYear = allForYear
        .filter((f) => f.sourceIndex !== account.sourceIndex)
        .map((prev) => ({
          filingId: prev.id,
          filedDate: prev.filedDate,
          rawUnit: prev.rawUnit,
          rawRevenue: prev.rawValues.revenue,
          rawProfit: prev.rawValues.profit,
          revenueLakhs: prev.revenueLakhs,
          profitLakhs: prev.profitLakhs,
          note: prev.note,
          deltaFromActive: {
            revenueLakhs:
              prev.revenueLakhs !== null && account.revenueLakhs !== null
                ? roundNumber(account.revenueLakhs - prev.revenueLakhs, 6)
                : null,
            profitLakhs:
              prev.profitLakhs !== null && account.profitLakhs !== null
                ? roundNumber(account.profitLakhs - prev.profitLakhs, 6)
                : null,
          },
        }));

      const isRevised = supersededForYear.length > 0 && account.isExplicitlyRevised;
      const profitMarginPct = computeMarginPct(account.revenueLakhs, account.profitLakhs);

      // Compute single-year YoY only when the immediately preceding FY exists and has revenue
      const prevYearEntry = yearlyStory.length > 0 ? yearlyStory[yearlyStory.length - 1] : null;
      const isPrevConsecutiveReported =
        prevYearEntry !== null &&
        !prevYearEntry.isMissing &&
        prevYearEntry.startYear === y - 1;

      const revenueYoY = isPrevConsecutiveReported &&
        prevYearEntry.revenueLakhs !== null &&
        account.revenueLakhs !== null
        ? {
            pct: prevYearEntry.revenueLakhs > 0
              ? computePctChange(prevYearEntry.revenueLakhs, account.revenueLakhs)
              : null,
            deltaLakhs: roundNumber(account.revenueLakhs - prevYearEntry.revenueLakhs, 6),
            basis: 'single_year',
            comparedToFY: prevYearEntry.financialYear,
            spanYears: 1,
            isReliable: !prevYearEntry.hasAnomaly && !hasAnomaly,
          }
        : {
            pct: null,
            deltaLakhs: null,
            basis: 'unavailable',
            comparedToFY: null,
            spanYears: null,
            isReliable: false,
          };

      const revenueSincePriorReported =
        !isPrevConsecutiveReported &&
        lastReportedEntry !== null &&
        lastReportedEntry.revenueLakhs !== null &&
        account.revenueLakhs !== null
          ? {
              comparedToFY: lastReportedEntry.financialYear,
              spanYears: y - lastReportedEntry.startYear,
              deltaLakhs: roundNumber(account.revenueLakhs - lastReportedEntry.revenueLakhs, 6),
              pct: lastReportedEntry.revenueLakhs > 0
                ? computePctChange(lastReportedEntry.revenueLakhs, account.revenueLakhs)
                : null,
              isReliable: !lastReportedEntry.hasAnomaly && !hasAnomaly,
            }
          : null;

      const profitYoY = isPrevConsecutiveReported &&
        prevYearEntry.profitLakhs !== null &&
        account.profitLakhs !== null
        ? {
            pct: prevYearEntry.profitLakhs > 0 && account.profitLakhs >= 0
              ? computePctChange(prevYearEntry.profitLakhs, account.profitLakhs)
              : null,
            deltaLakhs: roundNumber(account.profitLakhs - prevYearEntry.profitLakhs, 6),
            basis: 'single_year',
            comparedToFY: prevYearEntry.financialYear,
            spanYears: 1,
            transition: classifyProfitTransition(prevYearEntry.profitLakhs, account.profitLakhs),
            isReliable: !prevYearEntry.hasAnomaly && !hasAnomaly,
          }
        : {
            pct: null,
            deltaLakhs: null,
            basis: 'unavailable',
            comparedToFY: null,
            spanYears: null,
            transition: null,
            isReliable: false,
          };

      const highlights = [];
      if (isRevised) {
        highlights.push(
          `Active figures come from revised filing ${account.id ?? 'unknown'} (superseding ${supersededForYear.map((s) => s.filingId ?? 'unknown').join(', ')}).`
        );
      } else if (supersededForYear.length > 0) {
        highlights.push(
          `Multiple conflicting filings found; displaying latest filed (${account.id ?? 'unknown'}).`
        );
      }
      if (hasSuspectedMismatch) {
        highlights.push(
          `Suspected unit mismatch on filing ${account.id ?? 'unknown'} ("${account.rawUnit}"); displayed as reported without silent correction.`
        );
      }
      if (profitYoY.transition === 'loss_to_profit') {
        highlights.push('Turned profitable compared with the prior financial year.');
      } else if (profitYoY.transition === 'profit_to_loss') {
        highlights.push('Swung from profit to a net loss compared with the prior financial year.');
      }
      if (!isPrevConsecutiveReported && lastReportedEntry !== null) {
        highlights.push(
          `Single-year YoY unavailable due to missing prior FY; spans ${y - lastReportedEntry.startYear} year(s) since FY ${lastReportedEntry.financialYear}.`
        );
      }
      if (account.rawUnit && account.unit && account.unit !== 'lakhs') {
        highlights.push(`Normalized from ${account.rawUnit} to INR lakhs.`);
      }

      const status = hasAnomaly ? 'flagged' : isRevised ? 'revised' : 'reported';

      const entry = {
        financialYear: fy,
        startYear: y,
        endYear: y + 1,
        status,
        isMissing: false,
        isRevised,
        hasAnomaly,
        activeFilingId: account.id,
        filedDate: account.filedDate,
        rawUnit: account.rawUnit,
        rawRevenue: account.rawValues.revenue,
        rawProfit: account.rawValues.profit,
        revenueLakhs: account.revenueLakhs,
        profitLakhs: account.profitLakhs,
        profitMarginPct,
        revenueYoY,
        revenueSincePriorReported,
        profitYoY,
        supersededFilings: supersededForYear,
        annualReturn,
        warnings: yearWarnings,
        highlights,
      };

      yearlyStory.push(entry);
      lastReportedEntry = entry;
    }
  }

  const reportedEntries = yearlyStory.filter((y) => !y.isMissing);
  const unflaggedEntries = reportedEntries.filter((y) => !y.hasAnomaly && y.revenueLakhs !== null);
  const latestReported = reportedEntries.length > 0 ? reportedEntries[reportedEntries.length - 1] : null;
  const latestUnflagged = unflaggedEntries.length > 0 ? unflaggedEntries[unflaggedEntries.length - 1] : null;

  let peakRevenue = null;
  for (const entry of unflaggedEntries) {
    if (!peakRevenue || entry.revenueLakhs > peakRevenue.revenueLakhs) {
      peakRevenue = {
        financialYear: entry.financialYear,
        filingId: entry.activeFilingId,
        revenueLakhs: entry.revenueLakhs,
      };
    }
  }

  const annualReturnEvents = [...annualReturnByYear.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([fy, info]) => ({ financialYear: fy, ...info }));
  const latestShareholders = annualReturnEvents.length > 0
    ? annualReturnEvents[annualReturnEvents.length - 1]
    : null;

  const equityAllotments = events.filter(
    (e) => e.formNormalized === 'share allotment' && typeof e.details.amountsLakhs?.raised_inr === 'number'
  );
  const totalEquityRaisedLakhs = equityAllotments.length > 0
    ? roundNumber(equityAllotments.reduce((sum, e) => sum + e.details.amountsLakhs.raised_inr, 0), 6)
    : null;

  const allDates = validation.activeFilings
    .map((f) => f.filedDate)
    .filter(Boolean)
    .sort();

  const isEmpty = normalized.filings.length === 0;

  return {
    isEmpty,
    company: normalized.company,
    datasetNote: normalized.datasetNote,
    unit: 'lakhs',
    coverage: {
      firstFinancialYear: yearlyStory.length > 0 ? yearlyStory[0].financialYear : null,
      lastFinancialYear: yearlyStory.length > 0 ? yearlyStory[yearlyStory.length - 1].financialYear : null,
      expectedYearCount: yearlyStory.length,
      reportedYearCount: reportedEntries.length,
      missingYears: validation.missingFinancialYears,
      missingAnnualReturnYears: validation.missingAnnualReturnYears,
      latestFilingDate: allDates.length > 0 ? allDates[allDates.length - 1] : null,
    },
    headlineMetrics: {
      latestReportedFY: latestReported?.financialYear ?? null,
      latestRevenueLakhs: latestReported?.revenueLakhs ?? null,
      latestProfitLakhs: latestReported?.profitLakhs ?? null,
      latestProfitMarginPct: latestReported?.profitMarginPct ?? null,
      latestHasAnomaly: latestReported?.hasAnomaly ?? false,
      latestUnflaggedFY: latestUnflagged?.financialYear ?? null,
      peakRevenue,
      currentDirectors: buildCurrentDirectors(events),
      latestShareholders,
      totalEquityRaisedLakhs,
    },
    yearlyStory,
    events,
    warnings: validation.warnings,
    warningSummary: validation.summary,
    duplicateFilings: validation.duplicateFilings,
    supersededFilings: validation.supersededFilings,
    auditTrail,
  };
}

/**
 * End-to-end convenience pipeline: normalize -> validate -> build story.
 *
 * @param {unknown} rawData
 * @param {object} [options]
 */
export function processCompanyFilings(rawData, options = {}) {
  const normalized = normalizeFilings(rawData);
  const validation = validateFilings(normalized, options);
  const story = buildCompanyStory(normalized, validation);
  return { normalized, validation, story };
}
