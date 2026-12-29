/**
 * Normalization helpers for raw company filings loaded from public/filings.json.
 * Pure, data-driven functions that convert monetary values to INR lakhs and
 * dates to ISO YYYY-MM-DD while preserving original source values and units.
 */

const UNIT_CONVERTERS_TO_LAKHS = {
  rupees: { canonical: 'rupees', convert: (value) => value / 100000 },
  rupee: { canonical: 'rupees', convert: (value) => value / 100000 },
  inr: { canonical: 'rupees', convert: (value) => value / 100000 },
  lakhs: { canonical: 'lakhs', convert: (value) => value },
  lakh: { canonical: 'lakhs', convert: (value) => value },
  crores: { canonical: 'crores', convert: (value) => value * 100 },
  crore: { canonical: 'crores', convert: (value) => value * 100 },
};

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DMY_DATE_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const FY_SHORT_PATTERN = /^(\d{4})-(\d{2})$/;
const FY_LONG_PATTERN = /^(\d{4})-(\d{4})$/;

/**
 * Round to a fixed number of decimal places for normal magnitudes to suppress
 * binary floating-point noise without truncating huge values.
 * @param {number} value
 * @param {number} [decimals=6]
 * @returns {number}
 */
export function roundNumber(value, decimals = 6) {
  if (!Number.isFinite(value)) return value;
  if (Math.abs(value) >= 1e9) return value;
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isValidCalendarDate(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function pad2(num) {
  return String(num).padStart(2, '0');
}

/**
 * Convert a monetary value from rupees, lakhs, or crores into INR lakhs.
 * Never mutates inputs or guesses unknown units.
 *
 * @param {unknown} value
 * @param {unknown} unit
 * @returns {{
 *   ok: boolean,
 *   valueLakhs: number | null,
 *   canonicalUnit: string | null,
 *   rawValue: unknown,
 *   rawUnit: unknown,
 *   error: string | null,
 * }}
 */
export function convertToLakhs(value, unit) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return {
      ok: false,
      valueLakhs: null,
      canonicalUnit: null,
      rawValue: value,
      rawUnit: unit,
      error: 'INVALID_MONETARY_VALUE',
    };
  }

  if (typeof unit !== 'string' || unit.trim() === '') {
    return {
      ok: false,
      valueLakhs: null,
      canonicalUnit: null,
      rawValue: value,
      rawUnit: unit,
      error: 'MISSING_UNIT',
    };
  }

  const normalizedKey = unit.trim().toLowerCase();
  const converter = UNIT_CONVERTERS_TO_LAKHS[normalizedKey];

  if (!converter) {
    return {
      ok: false,
      valueLakhs: null,
      canonicalUnit: null,
      rawValue: value,
      rawUnit: unit,
      error: 'UNKNOWN_UNIT',
    };
  }

  const converted = converter.convert(value);
  if (!Number.isFinite(converted)) {
    return {
      ok: false,
      valueLakhs: null,
      canonicalUnit: converter.canonical,
      rawValue: value,
      rawUnit: unit,
      error: 'CONVERSION_OVERFLOW',
    };
  }

  return {
    ok: true,
    valueLakhs: roundNumber(converted, 6),
    canonicalUnit: converter.canonical,
    rawValue: value,
    rawUnit: unit,
    error: null,
  };
}

/**
 * Normalize an ISO (YYYY-MM-DD) or DD/MM/YYYY date string to ISO YYYY-MM-DD.
 * Strictly checks calendar validity (e.g. rejects 31/02/2020 or 2020-13-01).
 *
 * @param {unknown} rawDate
 * @returns {{
 *   ok: boolean,
 *   isoDate: string | null,
 *   rawDate: unknown,
 *   format: 'iso' | 'dmy' | null,
 *   wasReformatted: boolean,
 *   error: string | null,
 * }}
 */
export function normalizeDate(rawDate) {
  if (typeof rawDate !== 'string' || rawDate.trim() === '') {
    return {
      ok: false,
      isoDate: null,
      rawDate,
      format: null,
      wasReformatted: false,
      error: 'MISSING_DATE',
    };
  }

  const trimmed = rawDate.trim();
  const isoMatch = ISO_DATE_PATTERN.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return {
        ok: false,
        isoDate: null,
        rawDate,
        format: 'iso',
        wasReformatted: false,
        error: 'INVALID_CALENDAR_DATE',
      };
    }
    return {
      ok: true,
      isoDate: `${year}-${pad2(month)}-${pad2(day)}`,
      rawDate,
      format: 'iso',
      wasReformatted: trimmed !== rawDate,
      error: null,
    };
  }

  const dmyMatch = DMY_DATE_PATTERN.exec(trimmed);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return {
        ok: false,
        isoDate: null,
        rawDate,
        format: 'dmy',
        wasReformatted: false,
        error: 'INVALID_CALENDAR_DATE',
      };
    }
    return {
      ok: true,
      isoDate: `${year}-${pad2(month)}-${pad2(day)}`,
      rawDate,
      format: 'dmy',
      wasReformatted: true,
      error: null,
    };
  }

  return {
    ok: false,
    isoDate: null,
    rawDate,
    format: null,
    wasReformatted: false,
    error: 'UNSUPPORTED_DATE_FORMAT',
  };
}

/**
 * Parse a financial year string such as "2016-17" or "2016-2017".
 * Returns null if the field is intentionally absent (null/undefined).
 *
 * @param {unknown} rawFinancialYear
 * @returns {null | {
 *   ok: boolean,
 *   label: string | null,
 *   startYear: number | null,
 *   endYear: number | null,
 *   raw: unknown,
 *   error: string | null,
 * }}
 */
export function parseFinancialYear(rawFinancialYear) {
  if (rawFinancialYear === null || rawFinancialYear === undefined) {
    return null;
  }

  if (typeof rawFinancialYear !== 'string' || rawFinancialYear.trim() === '') {
    return {
      ok: false,
      label: null,
      startYear: null,
      endYear: null,
      raw: rawFinancialYear,
      error: 'INVALID_FINANCIAL_YEAR',
    };
  }

  const trimmed = rawFinancialYear.trim();
  const shortMatch = FY_SHORT_PATTERN.exec(trimmed);
  if (shortMatch) {
    const startYear = Number(shortMatch[1]);
    const endTwoDigits = Number(shortMatch[2]);
    const expectedEndTwoDigits = (startYear + 1) % 100;
    if (endTwoDigits !== expectedEndTwoDigits) {
      return {
        ok: false,
        label: null,
        startYear,
        endYear: null,
        raw: rawFinancialYear,
        error: 'NON_CONSECUTIVE_FINANCIAL_YEAR',
      };
    }
    return {
      ok: true,
      label: `${startYear}-${pad2(expectedEndTwoDigits)}`,
      startYear,
      endYear: startYear + 1,
      raw: rawFinancialYear,
      error: null,
    };
  }

  const longMatch = FY_LONG_PATTERN.exec(trimmed);
  if (longMatch) {
    const startYear = Number(longMatch[1]);
    const endYear = Number(longMatch[2]);
    if (endYear !== startYear + 1) {
      return {
        ok: false,
        label: null,
        startYear,
        endYear,
        raw: rawFinancialYear,
        error: 'NON_CONSECUTIVE_FINANCIAL_YEAR',
      };
    }
    return {
      ok: true,
      label: `${startYear}-${pad2(endYear % 100)}`,
      startYear,
      endYear,
      raw: rawFinancialYear,
      error: null,
    };
  }

  return {
    ok: false,
    label: null,
    startYear: null,
    endYear: null,
    raw: rawFinancialYear,
    error: 'INVALID_FINANCIAL_YEAR',
  };
}

/**
 * Build a deterministic content signature from normalized filing values so
 * duplicates that differ only by date formatting can be matched in O(1).
 * @param {object} filing
 * @returns {string}
 */
function buildNormalizedSignature(filing) {
  const sortedAmountKeys = Object.keys(filing.amountsInr).sort();
  const sortedAmounts = {};
  for (const key of sortedAmountKeys) {
    sortedAmounts[key] = filing.amountsInr[key];
  }

  const directors = Array.isArray(filing.directors)
    ? [...filing.directors].map((d) => String(d).trim().toLowerCase()).sort()
    : null;

  return JSON.stringify({
    id: filing.id,
    form: filing.formNormalized,
    filed: filing.filedDate,
    fy: filing.financialYear,
    unit: filing.unit,
    revenueLakhs: filing.revenueLakhs,
    profitLakhs: filing.profitLakhs,
    shareholders: filing.shareholders,
    shares: filing.shares,
    lender: typeof filing.lender === 'string' ? filing.lender.trim().toLowerCase() : filing.lender,
    name: typeof filing.name === 'string' ? filing.name.trim().toLowerCase() : filing.name,
    directors,
    note: typeof filing.note === 'string' ? filing.note.trim().toLowerCase() : filing.note,
    amountsInr: sortedAmounts,
  });
}

/**
 * Normalize a single filing entry without mutating the source object.
 * @param {unknown} rawFiling
 * @param {number} sourceIndex
 */
export function normalizeFiling(rawFiling, sourceIndex) {
  const issues = [];
  const audit = [];

  if (!isPlainObject(rawFiling)) {
    issues.push({
      code: 'MALFORMED_RECORD',
      severity: 'high',
      sourceIndex,
      filingIds: [],
      financialYears: [],
      message: `Filing entry at index ${sourceIndex} is not a valid object.`,
      evidence: { sourceIndex, valueType: Array.isArray(rawFiling) ? 'array' : typeof rawFiling },
      handlingDecision: 'Excluded malformed record from downstream calculations and recorded in audit trail.',
    });
    audit.push({
      stage: 'normalize',
      action: 'SKIP_MALFORMED_RECORD',
      sourceIndex,
      filingIds: [],
      reason: 'Entry is not a plain object.',
    });
    return { record: null, issues, audit };
  }

  // Shallow clone to preserve original values and units without mutating raw input
  const rawSnapshot = { ...rawFiling };
  if (Array.isArray(rawFiling.directors)) {
    rawSnapshot.directors = [...rawFiling.directors];
  }

  const id = typeof rawFiling.id === 'string' && rawFiling.id.trim() !== ''
    ? rawFiling.id.trim()
    : null;
  if (!id) {
    issues.push({
      code: 'MISSING_FILING_ID',
      severity: 'high',
      sourceIndex,
      filingIds: [],
      financialYears: [],
      message: `Filing entry at index ${sourceIndex} is missing a valid filing ID.`,
      evidence: { sourceIndex, rawId: rawFiling.id },
      handlingDecision: 'Assigned null ID and flagged for review; record retained for auditability.',
    });
  }

  const filingIds = id ? [id] : [];
  const form = typeof rawFiling.form === 'string' && rawFiling.form.trim() !== ''
    ? rawFiling.form.trim()
    : null;
  const formNormalized = form ? form.toLowerCase() : null;
  if (!form) {
    issues.push({
      code: 'MISSING_FORM_TYPE',
      severity: 'medium',
      sourceIndex,
      filingIds,
      financialYears: [],
      message: `Filing ${id ?? `(index ${sourceIndex})`} is missing a valid form type.`,
      evidence: { sourceIndex, rawForm: rawFiling.form },
      handlingDecision: 'Retained record with null form type and flagged for review.',
    });
  }

  const dateInfo = normalizeDate(rawFiling.filed);
  if (!dateInfo.ok) {
    issues.push({
      code: 'INVALID_DATE',
      severity: 'high',
      sourceIndex,
      filingIds,
      financialYears: [],
      message: `Filing ${id ?? `(index ${sourceIndex})`} has an invalid filed date: ${String(rawFiling.filed)}.`,
      evidence: { rawDate: rawFiling.filed, error: dateInfo.error },
      handlingDecision: 'Stored filedDate as null while preserving rawDate; did not guess a replacement date.',
    });
    audit.push({
      stage: 'normalize',
      action: 'FLAG_INVALID_DATE',
      sourceIndex,
      filingIds,
      reason: `${dateInfo.error}: ${String(rawFiling.filed)}`,
    });
  } else if (dateInfo.wasReformatted) {
    issues.push({
      code: 'NON_ISO_DATE',
      severity: 'low',
      sourceIndex,
      filingIds,
      financialYears: [],
      message: `Filing ${id ?? `(index ${sourceIndex})`} used non-ISO date format "${dateInfo.rawDate}" (normalized to "${dateInfo.isoDate}").`,
      evidence: { rawDate: dateInfo.rawDate, normalizedDate: dateInfo.isoDate, detectedFormat: dateInfo.format },
      handlingDecision: 'Normalized date to ISO YYYY-MM-DD while preserving the original raw string.',
    });
    audit.push({
      stage: 'normalize',
      action: 'NORMALIZE_DATE_FORMAT',
      sourceIndex,
      filingIds,
      reason: `Converted "${dateInfo.rawDate}" (${dateInfo.format}) to "${dateInfo.isoDate}".`,
    });
  }

  const fyInfo = parseFinancialYear(rawFiling.financial_year);
  let financialYear = null;
  let fyStartYear = null;
  let fyEndYear = null;
  if (fyInfo !== null) {
    if (fyInfo.ok) {
      financialYear = fyInfo.label;
      fyStartYear = fyInfo.startYear;
      fyEndYear = fyInfo.endYear;
    } else {
      issues.push({
        code: 'INVALID_FINANCIAL_YEAR',
        severity: 'high',
        sourceIndex,
        filingIds,
        financialYears: [],
        message: `Filing ${id ?? `(index ${sourceIndex})`} has an invalid financial_year: ${String(rawFiling.financial_year)}.`,
        evidence: { rawFinancialYear: rawFiling.financial_year, error: fyInfo.error },
        handlingDecision: 'Stored financialYear as null while preserving original value.',
      });
    }
  }

  const financialYears = financialYear ? [financialYear] : [];

  // Normalize Accounts monetary fields (or any filing carrying revenue/profit/unit)
  const hasFinancialFigures =
    formNormalized === 'accounts' ||
    'revenue' in rawFiling ||
    'profit' in rawFiling ||
    'unit' in rawFiling;

  let canonicalUnit = null;
  let revenueLakhs = null;
  let profitLakhs = null;
  let unitError = null;

  if (hasFinancialFigures) {
    const revResult = convertToLakhs(rawFiling.revenue, rawFiling.unit);
    const profResult = convertToLakhs(rawFiling.profit, rawFiling.unit);

    canonicalUnit = revResult.canonicalUnit ?? profResult.canonicalUnit ?? null;

    if (revResult.ok) {
      revenueLakhs = revResult.valueLakhs;
    } else {
      unitError = unitError ?? revResult.error;
      issues.push({
        code: revResult.error === 'INVALID_MONETARY_VALUE' ? 'INVALID_MONETARY_VALUE' : 'INVALID_OR_UNKNOWN_UNIT',
        severity: 'high',
        sourceIndex,
        filingIds,
        financialYears,
        message: `Filing ${id ?? `(index ${sourceIndex})`} revenue could not be normalized (${revResult.error}).`,
        evidence: { field: 'revenue', rawValue: rawFiling.revenue, rawUnit: rawFiling.unit, error: revResult.error },
        handlingDecision: 'Left normalized revenueLakhs as null and preserved raw value/unit without guessing.',
      });
    }

    if (profResult.ok) {
      profitLakhs = profResult.valueLakhs;
    } else {
      unitError = unitError ?? profResult.error;
      issues.push({
        code: profResult.error === 'INVALID_MONETARY_VALUE' ? 'INVALID_MONETARY_VALUE' : 'INVALID_OR_UNKNOWN_UNIT',
        severity: 'high',
        sourceIndex,
        filingIds,
        financialYears,
        message: `Filing ${id ?? `(index ${sourceIndex})`} profit could not be normalized (${profResult.error}).`,
        evidence: { field: 'profit', rawValue: rawFiling.profit, rawUnit: rawFiling.unit, error: profResult.error },
        handlingDecision: 'Left normalized profitLakhs as null and preserved raw value/unit without guessing.',
      });
    }

    if (revResult.ok && profResult.ok && canonicalUnit && canonicalUnit !== 'lakhs') {
      audit.push({
        stage: 'normalize',
        action: 'CONVERT_UNIT_TO_LAKHS',
        sourceIndex,
        filingIds,
        financialYears,
        reason: `Converted ${canonicalUnit} to lakhs (revenue: ${rawFiling.revenue} -> ${revenueLakhs}, profit: ${rawFiling.profit} -> ${profitLakhs}).`,
      });
    }
  }

  // Normalize all *_inr monetary fields dynamically (e.g. capital_inr, raised_inr, amount_inr)
  const amountsInr = {};
  const amountsLakhs = {};
  for (const [key, value] of Object.entries(rawFiling)) {
    if (!key.endsWith('_inr')) continue;
    amountsInr[key] = value;
    const converted = convertToLakhs(value, 'rupees');
    if (converted.ok) {
      amountsLakhs[key] = converted.valueLakhs;
      audit.push({
        stage: 'normalize',
        action: 'CONVERT_INR_FIELD_TO_LAKHS',
        sourceIndex,
        filingIds,
        financialYears,
        reason: `Converted ${key}: ${value} INR -> ${converted.valueLakhs} lakhs.`,
      });
    } else {
      amountsLakhs[key] = null;
      issues.push({
        code: 'INVALID_MONETARY_VALUE',
        severity: 'high',
        sourceIndex,
        filingIds,
        financialYears,
        message: `Filing ${id ?? `(index ${sourceIndex})`} has invalid INR amount in "${key}".`,
        evidence: { field: key, rawValue: value, error: converted.error },
        handlingDecision: 'Stored normalized amount as null while preserving raw value.',
      });
    }
  }

  const note = typeof rawFiling.note === 'string' && rawFiling.note.trim() !== ''
    ? rawFiling.note.trim()
    : null;
  const isExplicitlyRevised = note !== null && /\brevis(ed|ion)\b/i.test(note);

  const normalized = {
    sourceIndex,
    id,
    form,
    formNormalized,
    filedDate: dateInfo.isoDate,
    rawDate: rawFiling.filed ?? null,
    dateInfo,
    financialYear,
    fyStartYear,
    fyEndYear,
    rawUnit: rawFiling.unit ?? null,
    unit: canonicalUnit,
    unitError,
    revenueLakhs,
    profitLakhs,
    rawValues: {
      revenue: 'revenue' in rawFiling ? rawFiling.revenue : null,
      profit: 'profit' in rawFiling ? rawFiling.profit : null,
      unit: 'unit' in rawFiling ? rawFiling.unit : null,
      amountsInr: { ...amountsInr },
    },
    amountsInr,
    amountsLakhs,
    shareholders: typeof rawFiling.shareholders === 'number' && Number.isFinite(rawFiling.shareholders)
      ? rawFiling.shareholders
      : null,
    shares: typeof rawFiling.shares === 'number' && Number.isFinite(rawFiling.shares)
      ? rawFiling.shares
      : null,
    lender: typeof rawFiling.lender === 'string' && rawFiling.lender.trim() !== ''
      ? rawFiling.lender.trim()
      : null,
    name: typeof rawFiling.name === 'string' && rawFiling.name.trim() !== ''
      ? rawFiling.name.trim()
      : null,
    directors: Array.isArray(rawFiling.directors)
      ? rawFiling.directors.filter((d) => typeof d === 'string' && d.trim() !== '').map((d) => d.trim())
      : null,
    note,
    isExplicitlyRevised,
    raw: rawSnapshot,
    signature: '',
  };

  normalized.signature = buildNormalizedSignature(normalized);

  // Backfill financialYears on any date/meta issues discovered before fyInfo ran
  if (financialYears.length > 0) {
    for (const issue of issues) {
      if (issue.financialYears.length === 0) {
        issue.financialYears = [...financialYears];
      }
    }
  }

  return { record: normalized, issues, audit };
}

/**
 * Normalize a full filings dataset object (`{ company, note, filings }`) or a
 * standalone array of filing objects. Handles empty and malformed inputs safely.
 *
 * @param {unknown} rawData
 * @returns {{
 *   company: string | null,
 *   datasetNote: string | null,
 *   filings: Array<object>,
 *   issues: Array<object>,
 *   auditTrail: Array<object>,
 *   meta: {
 *     totalInputRecords: number,
 *     validRecords: number,
 *     malformedRecords: number,
 *     targetUnit: 'lakhs',
 *     unitsEncountered: string[],
 *   },
 * }}
 */
export function normalizeFilings(rawData) {
  const issues = [];
  const auditTrail = [];

  let company = null;
  let datasetNote = null;
  let rawFilings = [];

  if (Array.isArray(rawData)) {
    rawFilings = rawData;
  } else if (isPlainObject(rawData)) {
    company = typeof rawData.company === 'string' && rawData.company.trim() !== ''
      ? rawData.company.trim()
      : null;
    datasetNote = typeof rawData.note === 'string' && rawData.note.trim() !== ''
      ? rawData.note.trim()
      : null;

    if (Array.isArray(rawData.filings)) {
      rawFilings = rawData.filings;
    } else if (rawData.filings !== undefined) {
      issues.push({
        code: 'MALFORMED_DATASET',
        severity: 'high',
        sourceIndex: -1,
        filingIds: [],
        financialYears: [],
        message: 'Dataset "filings" field must be an array.',
        evidence: { filingsType: rawData.filings === null ? 'null' : typeof rawData.filings },
        handlingDecision: 'Treated filings as empty array and logged dataset error.',
      });
    }
  } else if (rawData !== null && rawData !== undefined) {
    issues.push({
      code: 'MALFORMED_DATASET',
      severity: 'high',
      sourceIndex: -1,
      filingIds: [],
      financialYears: [],
      message: 'Input dataset must be an object containing a "filings" array or an array of filings.',
      evidence: { inputType: typeof rawData },
      handlingDecision: 'Returned empty normalized dataset without throwing.',
    });
  }

  const filings = [];
  const unitsSet = new Set();
  let malformedRecords = 0;

  for (let i = 0; i < rawFilings.length; i += 1) {
    const { record, issues: recordIssues, audit } = normalizeFiling(rawFilings[i], i);
    for (const issue of recordIssues) issues.push(issue);
    for (const entry of audit) auditTrail.push(entry);

    if (record) {
      filings.push(record);
      if (record.unit) {
        unitsSet.add(record.unit);
      }
      if (Object.keys(record.amountsInr).length > 0) {
        unitsSet.add('rupees');
      }
    } else {
      malformedRecords += 1;
    }
  }

  return {
    company,
    datasetNote,
    filings,
    issues,
    auditTrail,
    meta: {
      totalInputRecords: rawFilings.length,
      validRecords: filings.length,
      malformedRecords,
      targetUnit: 'lakhs',
      unitsEncountered: [...unitsSet].sort(),
    },
  };
}
