/**
 * Validation helpers for checking normalized company filings before story
 * generation and rendering. Detects data quality issues without silently
 * altering source figures or inventing missing values.
 */

import { normalizeFilings, roundNumber } from './normalize.js';

export const WARNING_SEVERITY = {
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
};

const DEFAULT_OPTIONS = {
  maxRevenueDropPct: -80,
  maxRevenueSpikePct: 500,
  maxGapYearsToEnumerate: 200,
  unitRatioMin: 60,
  unitRatioMax: 160,
  marginSimilarityTolerancePct: 5,
};

function formatFinancialYear(startYear) {
  const endTwoDigits = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endTwoDigits}`;
}

function diffDaysIso(dateA, dateB) {
  if (!dateA || !dateB) return null;
  const a = Date.parse(`${dateA}T00:00:00Z`);
  const b = Date.parse(`${dateB}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.round((a - b) / 86400000);
}

function computeMarginPct(revenue, profit) {
  if (
    typeof revenue !== 'number' ||
    typeof profit !== 'number' ||
    !Number.isFinite(revenue) ||
    !Number.isFinite(profit) ||
    revenue <= 0
  ) {
    return null;
  }
  return roundNumber((profit / revenue) * 100, 2);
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

function getLoanAmountKey(filing) {
  if (typeof filing.amountsLakhs?.amount_inr === 'number') {
    return roundNumber(filing.amountsLakhs.amount_inr, 6);
  }
  return null;
}

function isNormalizedDataset(input) {
  return (
    input !== null &&
    typeof input === 'object' &&
    !Array.isArray(input) &&
    Array.isArray(input.filings) &&
    Array.isArray(input.issues) &&
    input.meta?.targetUnit === 'lakhs'
  );
}

function compareByDateThenIndex(a, b) {
  const dateA = a.filedDate ?? '';
  const dateB = b.filedDate ?? '';
  if (dateA && dateB && dateA !== dateB) {
    return dateA < dateB ? -1 : 1;
  }
  if (dateA && !dateB) return -1;
  if (!dateA && dateB) return 1;
  return a.sourceIndex - b.sourceIndex;
}

function createWarningBuilder() {
  const warnings = [];
  let counter = 1;

  function add({
    code,
    severity,
    category,
    message,
    filingIds = [],
    financialYears = [],
    evidence = {},
    handlingDecision,
  }) {
    const id = `W${String(counter).padStart(3, '0')}`;
    counter += 1;
    const uniqueFilingIds = [...new Set(filingIds.filter(Boolean))];
    const uniqueYears = [...new Set(financialYears.filter(Boolean))];
    warnings.push({
      id,
      code,
      severity,
      category,
      message,
      filingIds: uniqueFilingIds,
      financialYears: uniqueYears,
      evidence,
      handlingDecision,
    });
  }

  return { warnings, add };
}

function categorizeNormalizationCode(code) {
  if (code === 'NON_ISO_DATE' || code === 'INVALID_DATE') return 'date';
  if (code === 'INVALID_OR_UNKNOWN_UNIT' || code === 'INVALID_MONETARY_VALUE') return 'unit';
  if (code === 'INVALID_FINANCIAL_YEAR') return 'financial_year';
  return 'schema';
}

/**
 * Validate a normalized dataset (or raw input, which will be normalized first).
 *
 * @param {object | Array<object>} input
 * @param {Partial<typeof DEFAULT_OPTIONS>} [userOptions]
 */
export function validateFilings(input, userOptions = {}) {
  const options = { ...DEFAULT_OPTIONS, ...userOptions };
  const normalized = isNormalizedDataset(input) ? input : normalizeFilings(input);

  const { warnings, add: addWarning } = createWarningBuilder();
  const auditTrail = [...normalized.auditTrail];

  // 1. Propagate normalization issues into structured warnings
  for (const issue of normalized.issues) {
    addWarning({
      code: issue.code,
      severity: issue.severity ?? WARNING_SEVERITY.MEDIUM,
      category: categorizeNormalizationCode(issue.code),
      message: issue.message,
      filingIds: issue.filingIds ?? [],
      financialYears: issue.financialYears ?? [],
      evidence: issue.evidence ?? {},
      handlingDecision: issue.handlingDecision,
    });
  }

  // 2. Detect exact duplicate filings (after date/unit normalization) and conflicting duplicate IDs
  const bySignature = new Map();
  for (const filing of normalized.filings) {
    const group = bySignature.get(filing.signature);
    if (group) {
      group.push(filing);
    } else {
      bySignature.set(filing.signature, [filing]);
    }
  }

  const deduplicatedFilings = [];
  const duplicateFilings = [];

  for (const group of bySignature.values()) {
    if (group.length === 1) {
      deduplicatedFilings.push(group[0]);
      continue;
    }

    // Prefer a record whose raw date was already ISO YYYY-MM-DD as canonical
    const sorted = [...group].sort((a, b) => {
      const aIso = a.dateInfo?.format === 'iso' && !a.dateInfo?.wasReformatted ? 0 : 1;
      const bIso = b.dateInfo?.format === 'iso' && !b.dateInfo?.wasReformatted ? 0 : 1;
      if (aIso !== bIso) return aIso - bIso;
      return a.sourceIndex - b.sourceIndex;
    });

    const canonical = sorted[0];
    deduplicatedFilings.push(canonical);

    const extras = sorted.slice(1);
    for (const dup of extras) {
      duplicateFilings.push({
        ...dup,
        isDuplicate: true,
        duplicateOfSourceIndex: canonical.sourceIndex,
      });
    }

    const rawDates = [...new Set(group.map((g) => g.rawDate))];
    addWarning({
      code: 'DUPLICATE_FILING',
      severity: WARNING_SEVERITY.HIGH,
      category: 'duplicate',
      message: `Duplicate filing detected for ${canonical.id ?? 'unknown ID'} (${group.length} identical records after normalization).`,
      filingIds: [canonical.id],
      financialYears: canonical.financialYear ? [canonical.financialYear] : [],
      evidence: {
        occurrences: group.length,
        sourceIndices: group.map((g) => g.sourceIndex),
        canonicalSourceIndex: canonical.sourceIndex,
        rawDates,
        normalizedDate: canonical.filedDate,
        form: canonical.form,
      },
      handlingDecision:
        'Collapsed identical records into a single canonical entry (preferring ISO date format) and retained duplicate copies in duplicateFilings and auditTrail.',
    });

    auditTrail.push({
      stage: 'validate',
      action: 'COLLAPSE_DUPLICATE_FILING',
      filingIds: canonical.id ? [canonical.id] : [],
      financialYears: canonical.financialYear ? [canonical.financialYear] : [],
      reason: `Kept sourceIndex ${canonical.sourceIndex}; collapsed ${extras.length} duplicate(s) at sourceIndex [${extras.map((e) => e.sourceIndex).join(', ')}].`,
    });
  }

  // Keep deduplicated filings in original source order initially
  deduplicatedFilings.sort((a, b) => a.sourceIndex - b.sourceIndex);

  // Detect same filing ID appearing with conflicting normalized contents
  const byId = new Map();
  for (const filing of deduplicatedFilings) {
    if (!filing.id) continue;
    const list = byId.get(filing.id);
    if (list) list.push(filing);
    else byId.set(filing.id, [filing]);
  }
  for (const [id, records] of byId.entries()) {
    if (records.length <= 1) continue;
    addWarning({
      code: 'CONFLICTING_DUPLICATE_ID',
      severity: WARNING_SEVERITY.HIGH,
      category: 'duplicate',
      message: `Filing ID "${id}" appears on ${records.length} records with different contents.`,
      filingIds: [id],
      financialYears: records.map((r) => r.financialYear).filter(Boolean),
      evidence: {
        sourceIndices: records.map((r) => r.sourceIndex),
        forms: records.map((r) => r.form),
        dates: records.map((r) => r.filedDate),
      },
      handlingDecision: 'Retained all conflicting records without silently merging or dropping any entry.',
    });
  }

  // 3. Group Accounts filings by FY and resolve revised vs. superseded accounts
  const accountsByYear = new Map();
  for (const filing of deduplicatedFilings) {
    if (filing.formNormalized !== 'accounts' || !filing.financialYear) continue;
    const list = accountsByYear.get(filing.financialYear);
    if (list) list.push(filing);
    else accountsByYear.set(filing.financialYear, [filing]);
  }

  const activeAccountsByYear = {};
  const allAccountsByYear = {};
  const supersededFilings = [];
  const supersededKeys = new Set();

  const sortedAccountYears = [...accountsByYear.keys()].sort((a, b) => {
    return (accountsByYear.get(a)[0].fyStartYear ?? 0) - (accountsByYear.get(b)[0].fyStartYear ?? 0);
  });

  for (const fy of sortedAccountYears) {
    const records = accountsByYear.get(fy);
    allAccountsByYear[fy] = records;

    if (records.length === 1) {
      activeAccountsByYear[fy] = records[0];
      continue;
    }

    const hasExplicitRevision = records.some((r) => r.isExplicitlyRevised);
    const ranked = [...records].sort((a, b) => {
      if (hasExplicitRevision && a.isExplicitlyRevised !== b.isExplicitlyRevised) {
        return a.isExplicitlyRevised ? 1 : -1;
      }
      return compareByDateThenIndex(a, b);
    });

    const active = ranked[ranked.length - 1];
    const superseded = ranked.slice(0, -1);

    activeAccountsByYear[fy] = active;
    for (const prev of superseded) {
      supersededKeys.add(prev.sourceIndex);
      supersededFilings.push({
        ...prev,
        isSuperseded: true,
        supersededBy: active.id,
      });
    }

    const comparison = superseded.map((prev) => ({
      supersededId: prev.id,
      supersededDate: prev.filedDate,
      supersededRevenueLakhs: prev.revenueLakhs,
      supersededProfitLakhs: prev.profitLakhs,
      activeId: active.id,
      activeDate: active.filedDate,
      activeRevenueLakhs: active.revenueLakhs,
      activeProfitLakhs: active.profitLakhs,
      revenueDeltaLakhs:
        prev.revenueLakhs !== null && active.revenueLakhs !== null
          ? roundNumber(active.revenueLakhs - prev.revenueLakhs, 6)
          : null,
      revenueDeltaPct: computePctChange(prev.revenueLakhs, active.revenueLakhs),
      profitDeltaLakhs:
        prev.profitLakhs !== null && active.profitLakhs !== null
          ? roundNumber(active.profitLakhs - prev.profitLakhs, 6)
          : null,
      profitDeltaPct: computePctChange(prev.profitLakhs, active.profitLakhs),
    }));

    addWarning({
      code: hasExplicitRevision ? 'REVISED_ACCOUNTS' : 'CONFLICTING_ACCOUNTS',
      severity: hasExplicitRevision ? WARNING_SEVERITY.MEDIUM : WARNING_SEVERITY.HIGH,
      category: 'revision',
      message: hasExplicitRevision
        ? `FY ${fy} has revised accounts: ${active.id ?? 'unknown'} supersedes ${superseded.map((s) => s.id ?? 'unknown').join(', ')}.`
        : `FY ${fy} has ${records.length} conflicting Accounts filings without an explicit revision note; selected latest filed record (${active.id ?? 'unknown'}).`,
      filingIds: [...superseded.map((s) => s.id), active.id],
      financialYears: [fy],
      evidence: {
        hasExplicitRevision,
        activeNote: active.note,
        comparisons: comparison,
      },
      handlingDecision: hasExplicitRevision
        ? `Selected explicitly revised filing ${active.id ?? 'unknown'} as active for FY ${fy}; preserved superseded record(s) in audit history.`
        : `Selected most recently filed record ${active.id ?? 'unknown'} as active for FY ${fy}; preserved all conflicting records and flagged for manual confirmation.`,
    });

    auditTrail.push({
      stage: 'validate',
      action: hasExplicitRevision ? 'SELECT_REVISED_ACCOUNTS' : 'SELECT_LATEST_CONFLICTING_ACCOUNTS',
      filingIds: [...superseded.map((s) => s.id), active.id].filter(Boolean),
      financialYears: [fy],
      reason: `Active filing: ${active.id ?? active.sourceIndex} (${active.filedDate}); superseded: ${superseded.map((s) => `${s.id ?? s.sourceIndex} (${s.filedDate})`).join(', ')}.`,
    });
  }

  const activeFilings = deduplicatedFilings.filter((f) => !supersededKeys.has(f.sourceIndex));

  // 4. Detect missing financial years (Accounts gaps) and missing Annual returns
  const allStartYears = deduplicatedFilings
    .map((f) => f.fyStartYear)
    .filter((y) => typeof y === 'number' && Number.isFinite(y));
  const accountStartYears = Object.values(activeAccountsByYear)
    .map((f) => f.fyStartYear)
    .filter((y) => typeof y === 'number' && Number.isFinite(y));

  const missingFinancialYears = [];
  const missingAnnualReturnYears = [];

  if (accountStartYears.length > 0) {
    const minAccYear = Math.min(...accountStartYears);
    const maxAccYear = Math.max(...accountStartYears);
    if (maxAccYear - minAccYear <= options.maxGapYearsToEnumerate) {
      for (let y = minAccYear; y <= maxAccYear; y += 1) {
        const fy = formatFinancialYear(y);
        if (!activeAccountsByYear[fy]) {
          missingFinancialYears.push(fy);
          addWarning({
            code: 'MISSING_FINANCIAL_YEAR',
            severity: WARNING_SEVERITY.MEDIUM,
            category: 'completeness',
            message: `No Accounts filing found for FY ${fy}.`,
            filingIds: [],
            financialYears: [fy],
            evidence: {
              missingYear: fy,
              previousAvailableFY: activeAccountsByYear[formatFinancialYear(y - 1)] ? formatFinancialYear(y - 1) : null,
              nextAvailableFY: activeAccountsByYear[formatFinancialYear(y + 1)] ? formatFinancialYear(y + 1) : null,
            },
            handlingDecision: 'Left FY gap explicitly missing; did not interpolate, carry forward, or treat as zero.',
          });
          auditTrail.push({
            stage: 'validate',
            action: 'FLAG_MISSING_FINANCIAL_YEAR',
            filingIds: [],
            financialYears: [fy],
            reason: `FY ${fy} is absent between ${formatFinancialYear(minAccYear)} and ${formatFinancialYear(maxAccYear)}.`,
          });
        }
      }
    } else {
      addWarning({
        code: 'INVALID_YEAR_SPAN',
        severity: WARNING_SEVERITY.HIGH,
        category: 'financial_year',
        message: `Financial year span (${minAccYear} to ${maxAccYear}) exceeds safe enumeration limit (${options.maxGapYearsToEnumerate} years).`,
        filingIds: [],
        financialYears: [],
        evidence: { minYear: minAccYear, maxYear: maxAccYear, span: maxAccYear - minAccYear },
        handlingDecision: 'Skipped missing-year enumeration to prevent unbounded iteration; inspect financial_year values.',
      });
    }
  }

  if (allStartYears.length > 0) {
    const minYear = Math.min(...allStartYears);
    const maxYear = Math.max(...allStartYears);
    const annualReturnYears = new Set(
      deduplicatedFilings
        .filter((f) => f.formNormalized === 'annual return' && f.financialYear)
        .map((f) => f.financialYear)
    );

    if (maxYear - minYear <= options.maxGapYearsToEnumerate) {
      for (let y = minYear; y <= maxYear; y += 1) {
        const fy = formatFinancialYear(y);
        if (!annualReturnYears.has(fy)) {
          missingAnnualReturnYears.push(fy);
        }
      }

      if (missingAnnualReturnYears.length > 0) {
        addWarning({
          code: 'MISSING_ANNUAL_RETURN',
          severity: WARNING_SEVERITY.LOW,
          category: 'completeness',
          message: `Annual return filings are missing for ${missingAnnualReturnYears.length} financial year(s): ${missingAnnualReturnYears.join(', ')}.`,
          filingIds: [],
          financialYears: missingAnnualReturnYears,
          evidence: {
            missingYears: missingAnnualReturnYears,
            reportedAnnualReturnYears: [...annualReturnYears].sort(),
            coveredSpan: `${formatFinancialYear(minYear)} to ${formatFinancialYear(maxYear)}`,
          },
          handlingDecision: 'Shareholder counts are displayed only for years with an Annual return filing; unfiled years are not assumed flat.',
        });
      }
    }
  }

  // 5. Detect inconsistent event dates
  // 5a. Array order vs chronological filed date
  let outOfOrderCount = 0;
  let lastValidDate = null;
  for (const filing of deduplicatedFilings) {
    if (!filing.filedDate) continue;
    if (lastValidDate && filing.filedDate < lastValidDate) {
      outOfOrderCount += 1;
    } else {
      lastValidDate = filing.filedDate;
    }
  }
  if (outOfOrderCount > 0) {
    addWarning({
      code: 'OUT_OF_ORDER_FILINGS',
      severity: WARNING_SEVERITY.LOW,
      category: 'date',
      message: `${outOfOrderCount} filing(s) appear out of chronological order in the source array.`,
      filingIds: [],
      financialYears: [],
      evidence: { outOfOrderCount },
      handlingDecision: 'Sorted all timelines explicitly by normalized ISO filed date instead of array order or ID sequence.',
    });
  }

  // 5b. Events filed prior to incorporation date
  const incorporationFiling = deduplicatedFilings
    .filter((f) => f.formNormalized === 'incorporation' && f.filedDate)
    .sort(compareByDateThenIndex)[0];
  if (incorporationFiling) {
    for (const filing of deduplicatedFilings) {
      if (filing.sourceIndex === incorporationFiling.sourceIndex || !filing.filedDate) continue;
      if (filing.filedDate < incorporationFiling.filedDate) {
        addWarning({
          code: 'EVENT_BEFORE_INCORPORATION',
          severity: WARNING_SEVERITY.HIGH,
          category: 'date',
          message: `Filing ${filing.id ?? 'unknown'} (${filing.form}) is dated ${filing.filedDate}, before incorporation date ${incorporationFiling.filedDate}.`,
          filingIds: [filing.id, incorporationFiling.id],
          financialYears: filing.financialYear ? [filing.financialYear] : [],
          evidence: {
            eventDate: filing.filedDate,
            incorporationDate: incorporationFiling.filedDate,
            daysBeforeIncorporation: diffDaysIso(incorporationFiling.filedDate, filing.filedDate),
          },
          handlingDecision: 'Preserved original dates without modification and flagged chronological inconsistency.',
        });
      }
    }
  }

  // 5c. Loan repaid before loan registered (matched by lender + amount)
  const loanRegistrationsByKey = new Map();
  const loanRepayments = [];
  for (const filing of deduplicatedFilings) {
    const lenderKey = filing.lender ? filing.lender.toLowerCase() : null;
    const amountLakhs = getLoanAmountKey(filing);
    if (!lenderKey || amountLakhs === null) continue;
    const pairKey = `${lenderKey}::${amountLakhs}`;

    if (filing.formNormalized === 'loan registered') {
      const list = loanRegistrationsByKey.get(pairKey);
      if (list) list.push(filing);
      else loanRegistrationsByKey.set(pairKey, [filing]);
    } else if (filing.formNormalized === 'loan repaid') {
      loanRepayments.push({ pairKey, filing });
    }
  }

  for (const { pairKey, filing: repayment } of loanRepayments) {
    const registrations = loanRegistrationsByKey.get(pairKey);
    if (!registrations || registrations.length === 0 || !repayment.filedDate) continue;

    // Pair with the earliest matching registration that has a valid date
    const sortedRegs = [...registrations].filter((r) => r.filedDate).sort(compareByDateThenIndex);
    if (sortedRegs.length === 0) continue;

    const validPriorReg = sortedRegs.find((r) => r.filedDate <= repayment.filedDate);
    if (validPriorReg) continue;

    const earliestReg = sortedRegs[0];
    const daysBefore = diffDaysIso(earliestReg.filedDate, repayment.filedDate);
    addWarning({
      code: 'INCONSISTENT_EVENT_DATE',
      severity: WARNING_SEVERITY.HIGH,
      category: 'date',
      message: `Loan repayment ${repayment.id ?? 'unknown'} (${repayment.filedDate}) is dated ${daysBefore} day(s) before loan registration ${earliestReg.id ?? 'unknown'} (${earliestReg.filedDate}) for ${repayment.lender}.`,
      filingIds: [repayment.id, earliestReg.id],
      financialYears: [],
      evidence: {
        lender: repayment.lender,
        amountLakhs: getLoanAmountKey(repayment),
        amountInr: repayment.amountsInr?.amount_inr ?? null,
        repaymentId: repayment.id,
        repaymentDate: repayment.filedDate,
        registrationId: earliestReg.id,
        registrationDate: earliestReg.filedDate,
        daysBeforeRegistration: daysBefore,
      },
      handlingDecision: 'Preserved original dates without modifying either record; displayed chronologically with an inconsistency warning.',
    });

    auditTrail.push({
      stage: 'validate',
      action: 'FLAG_LOAN_DATE_CONTRADICTION',
      filingIds: [repayment.id, earliestReg.id].filter(Boolean),
      financialYears: [],
      reason: `Repayment date ${repayment.filedDate} precedes registration date ${earliestReg.filedDate} by ${daysBefore} day(s).`,
    });
  }

  // 5d. Accounts filed before the start of their financial year
  for (const filing of Object.values(activeAccountsByYear)) {
    if (!filing.filedDate || filing.fyStartYear === null) continue;
    const fyStartIso = `${filing.fyStartYear}-04-01`;
    if (filing.filedDate < fyStartIso) {
      addWarning({
        code: 'INCONSISTENT_EVENT_DATE',
        severity: WARNING_SEVERITY.HIGH,
        category: 'date',
        message: `Accounts filing ${filing.id ?? 'unknown'} for FY ${filing.financialYear} has filed date ${filing.filedDate}, before the financial year start (${fyStartIso}).`,
        filingIds: [filing.id],
        financialYears: [filing.financialYear],
        evidence: { filedDate: filing.filedDate, expectedAfter: fyStartIso },
        handlingDecision: 'Preserved original filed date without correction and flagged for review.',
      });
    }
  }

  // 6. Detect unusual revenue values and suspected unit mismatches (never silently corrected)
  const orderedActiveAccounts = Object.values(activeAccountsByYear).sort(
    (a, b) => (a.fyStartYear ?? 0) - (b.fyStartYear ?? 0)
  );

  for (let i = 0; i < orderedActiveAccounts.length; i += 1) {
    const curr = orderedActiveAccounts[i];
    if (curr.revenueLakhs === null) continue;

    if (curr.revenueLakhs < 0) {
      addWarning({
        code: 'NEGATIVE_REVENUE',
        severity: WARNING_SEVERITY.HIGH,
        category: 'anomaly',
        message: `FY ${curr.financialYear} (${curr.id ?? 'unknown'}) reports negative revenue (${curr.revenueLakhs} lakhs).`,
        filingIds: [curr.id],
        financialYears: [curr.financialYear],
        evidence: { rawRevenue: curr.rawValues.revenue, rawUnit: curr.rawUnit, revenueLakhs: curr.revenueLakhs },
        handlingDecision: 'Preserved as-reported figure without modification and flagged for review.',
      });
    }

    const prev = i > 0 ? orderedActiveAccounts[i - 1] : null;
    const next = i < orderedActiveAccounts.length - 1 ? orderedActiveAccounts[i + 1] : null;

    const isPrevConsecutive = prev && prev.fyStartYear === curr.fyStartYear - 1 && prev.revenueLakhs > 0;
    const isNextConsecutive = next && next.fyStartYear === curr.fyStartYear + 1 && next.revenueLakhs > 0;

    const dropFromPrevPct = isPrevConsecutive ? computePctChange(prev.revenueLakhs, curr.revenueLakhs) : null;
    const nextReboundPct = isNextConsecutive && curr.revenueLakhs > 0
      ? computePctChange(curr.revenueLakhs, next.revenueLakhs)
      : null;

    const isExtremeDrop = dropFromPrevPct !== null && dropFromPrevPct <= options.maxRevenueDropPct;
    const isExtremeSpike = dropFromPrevPct !== null && dropFromPrevPct >= options.maxRevenueSpikePct;
    const isExtremeReboundNext = nextReboundPct !== null && nextReboundPct >= options.maxRevenueSpikePct;

    // Check whether multiplying by 100 (lakhs -> crores mislabel) aligns with consecutive neighbor(s)
    const currRatioToPrev = isPrevConsecutive && curr.revenueLakhs > 0
      ? prev.revenueLakhs / curr.revenueLakhs
      : null;
    const nextRatioToCurr = isNextConsecutive && curr.revenueLakhs > 0
      ? next.revenueLakhs / curr.revenueLakhs
      : null;

    const looksLikeHundredFoldDrop =
      curr.unit === 'lakhs' &&
      currRatioToPrev !== null &&
      currRatioToPrev >= options.unitRatioMin * 0.5 &&
      currRatioToPrev <= options.unitRatioMax * 1.5 &&
      (nextRatioToCurr === null ||
        (nextRatioToCurr >= options.unitRatioMin && nextRatioToCurr <= options.unitRatioMax));

    if (looksLikeHundredFoldDrop && (isExtremeDrop || isExtremeReboundNext)) {
      const currMargin = computeMarginPct(curr.revenueLakhs, curr.profitLakhs);
      const prevMargin = prev ? computeMarginPct(prev.revenueLakhs, prev.profitLakhs) : null;
      const nextMargin = next ? computeMarginPct(next.revenueLakhs, next.profitLakhs) : null;

      const marginAlignedWithPrev =
        currMargin !== null && prevMargin !== null
          ? Math.abs(currMargin - prevMargin) <= options.marginSimilarityTolerancePct
          : null;
      const marginAlignedWithNext =
        currMargin !== null && nextMargin !== null
          ? Math.abs(currMargin - nextMargin) <= options.marginSimilarityTolerancePct
          : null;

      const hypotheticalLakhsIfCrores = roundNumber(curr.revenueLakhs * 100, 6);
      const hypotheticalProfitIfCrores = curr.profitLakhs !== null ? roundNumber(curr.profitLakhs * 100, 6) : null;
      const hypotheticalYoYFromPrev = prev
        ? computePctChange(prev.revenueLakhs, hypotheticalLakhsIfCrores)
        : null;
      const hypotheticalYoYToNext = next
        ? computePctChange(hypotheticalLakhsIfCrores, next.revenueLakhs)
        : null;

      addWarning({
        code: 'SUSPECTED_UNIT_MISMATCH',
        severity: WARNING_SEVERITY.HIGH,
        category: 'anomaly',
        message: `FY ${curr.financialYear} (${curr.id ?? 'unknown'}) shows a ${dropFromPrevPct}% drop from FY ${prev.financialYear}${nextReboundPct !== null ? ` followed by a +${nextReboundPct}% jump to FY ${next.financialYear}` : ''}; stated unit "${curr.rawUnit}" may be mislabeled (suspected crores vs. lakhs).`,
        filingIds: [curr.id, prev?.id, next?.id].filter(Boolean),
        financialYears: [prev?.financialYear, curr.financialYear, next?.financialYear].filter(Boolean),
        evidence: {
          statedUnit: curr.rawUnit,
          rawRevenue: curr.rawValues.revenue,
          rawProfit: curr.rawValues.profit,
          asReportedRevenueLakhs: curr.revenueLakhs,
          asReportedProfitLakhs: curr.profitLakhs,
          previousFY: prev?.financialYear ?? null,
          previousRevenueLakhs: prev?.revenueLakhs ?? null,
          previousUnit: prev?.rawUnit ?? null,
          nextFY: next?.financialYear ?? null,
          nextRevenueLakhs: next?.revenueLakhs ?? null,
          nextUnit: next?.rawUnit ?? null,
          yoyFromPrevPct: dropFromPrevPct,
          yoyToNextPct: nextReboundPct,
          profitMarginsPct: { previous: prevMargin, current: currMargin, next: nextMargin },
          marginAlignedWithPrev,
          marginAlignedWithNext,
          hypotheticalIfCrores_NOT_APPLIED: {
            revenueLakhs: hypotheticalLakhsIfCrores,
            profitLakhs: hypotheticalProfitIfCrores,
            yoyFromPrevPct: hypotheticalYoYFromPrev,
            yoyToNextPct: hypotheticalYoYToNext,
          },
        },
        handlingDecision:
          'Retained as-reported unit and value without silent correction; flagged as a high-severity anomaly for manual verification.',
      });

      auditTrail.push({
        stage: 'validate',
        action: 'FLAG_SUSPECTED_UNIT_MISMATCH',
        filingIds: [curr.id].filter(Boolean),
        financialYears: [curr.financialYear],
        reason: `As-reported ${curr.revenueLakhs} lakhs creates ${dropFromPrevPct}% drop from ${prev.revenueLakhs} lakhs; hypothetical crores interpretation was NOT applied.`,
      });
      continue;
    }

    // General unusual single-year revenue change (avoid double-flagging rebound caused by a flagged prior year)
    const prevWasSuspectedMismatch = prev
      ? warnings.some((w) => w.code === 'SUSPECTED_UNIT_MISMATCH' && w.financialYears.includes(prev.financialYear) && w.filingIds.includes(prev.id))
      : false;

    if ((isExtremeDrop || isExtremeSpike) && !prevWasSuspectedMismatch) {
      addWarning({
        code: 'UNUSUAL_REVENUE_CHANGE',
        severity: WARNING_SEVERITY.MEDIUM,
        category: 'anomaly',
        message: `FY ${curr.financialYear} (${curr.id ?? 'unknown'}) shows a ${dropFromPrevPct > 0 ? '+' : ''}${dropFromPrevPct}% single-year revenue change from FY ${prev.financialYear}.`,
        filingIds: [prev.id, curr.id],
        financialYears: [prev.financialYear, curr.financialYear],
        evidence: {
          previousFY: prev.financialYear,
          previousRevenueLakhs: prev.revenueLakhs,
          currentFY: curr.financialYear,
          currentRevenueLakhs: curr.revenueLakhs,
          yoyChangePct: dropFromPrevPct,
          thresholdDropPct: options.maxRevenueDropPct,
          thresholdSpikePct: options.maxRevenueSpikePct,
        },
        handlingDecision: 'Retained as-reported figures without modification and surfaced as an unusual change warning.',
      });
    }
  }

  // Summarize warning counts
  const bySeverity = { high: 0, medium: 0, low: 0 };
  const byCode = {};
  for (const w of warnings) {
    bySeverity[w.severity] = (bySeverity[w.severity] ?? 0) + 1;
    byCode[w.code] = (byCode[w.code] ?? 0) + 1;
  }

  return {
    activeFilings,
    activeAccountsByYear,
    allAccountsByYear,
    supersededFilings,
    duplicateFilings,
    missingFinancialYears,
    missingAnnualReturnYears,
    warnings,
    auditTrail,
    summary: {
      totalWarnings: warnings.length,
      bySeverity,
      byCode,
    },
  };
}
