import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  convertToLakhs,
  normalizeDate,
  parseFinancialYear,
  normalizeFilings,
} from '../src/utils/normalize.js';
import { validateFilings } from '../src/utils/validate.js';
import { buildCompanyStory, processCompanyFilings } from '../src/utils/story.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const filingsPath = path.resolve(__dirname, '../public/filings.json');
const realFilingsRaw = JSON.parse(fs.readFileSync(filingsPath, 'utf8'));

test('normalize: converts rupees, lakhs, and crores to INR lakhs accurately', () => {
  assert.equal(convertToLakhs(1840000, 'rupees').valueLakhs, 18.4);
  assert.equal(convertToLakhs(-310000, 'rupees').valueLakhs, -3.1);
  assert.equal(convertToLakhs(96.4, 'lakhs').valueLakhs, 96.4);
  assert.equal(convertToLakhs(6.38, 'crores').valueLakhs, 638);
  assert.equal(convertToLakhs(0.54, 'CRORES').valueLakhs, 54);
  assert.equal(convertToLakhs(100000, 'INR').valueLakhs, 1);
});

test('normalize: handles invalid and unknown units safely without throwing', () => {
  const unknown = convertToLakhs(100, 'millions');
  assert.equal(unknown.ok, false);
  assert.equal(unknown.valueLakhs, null);
  assert.equal(unknown.error, 'UNKNOWN_UNIT');

  const missing = convertToLakhs(100, '');
  assert.equal(missing.ok, false);
  assert.equal(missing.error, 'MISSING_UNIT');

  const invalidNum = convertToLakhs('100', 'lakhs');
  assert.equal(invalidNum.ok, false);
  assert.equal(invalidNum.error, 'INVALID_MONETARY_VALUE');
});

test('normalize: normalizes ISO and DD/MM/YYYY dates and rejects invalid calendar dates', () => {
  const iso = normalizeDate('2019-10-29');
  assert.equal(iso.ok, true);
  assert.equal(iso.isoDate, '2019-10-29');
  assert.equal(iso.wasReformatted, false);

  const dmy = normalizeDate('29/10/2019');
  assert.equal(dmy.ok, true);
  assert.equal(dmy.isoDate, '2019-10-29');
  assert.equal(dmy.format, 'dmy');
  assert.equal(dmy.wasReformatted, true);

  assert.equal(normalizeDate('31/02/2020').ok, false);
  assert.equal(normalizeDate('2020-13-01').ok, false);
  assert.equal(normalizeDate('10-29-2019').ok, false);
  assert.equal(normalizeDate(null).ok, false);
});

test('normalize: parses valid financial years and rejects malformed ones', () => {
  assert.deepEqual(parseFinancialYear('2016-17'), {
    ok: true,
    label: '2016-17',
    startYear: 2016,
    endYear: 2017,
    raw: '2016-17',
    error: null,
  });
  assert.equal(parseFinancialYear('2020-2021').label, '2020-21');
  assert.equal(parseFinancialYear(null), null);
  assert.equal(parseFinancialYear('2020-22').ok, false);
  assert.equal(parseFinancialYear('FY20').ok, false);
});

test('integration: processes public/filings.json without mutating source data', () => {
  const beforeSnapshot = JSON.stringify(realFilingsRaw);
  const { normalized, validation, story } = processCompanyFilings(realFilingsRaw);
  assert.equal(JSON.stringify(realFilingsRaw), beforeSnapshot);

  assert.equal(normalized.company, 'Tarangini Packaging Private Limited');
  assert.equal(normalized.meta.totalInputRecords, 19);
  assert.equal(normalized.meta.validRecords, 19);
  assert.equal(normalized.meta.malformedRecords, 0);
  assert.deepEqual(normalized.meta.unitsEncountered, ['crores', 'lakhs', 'rupees']);

  // Duplicate S1081 collapsed
  const dupWarnings = validation.warnings.filter((w) => w.code === 'DUPLICATE_FILING');
  assert.equal(dupWarnings.length, 1);
  assert.deepEqual(dupWarnings[0].filingIds, ['S1081']);
  assert.equal(validation.duplicateFilings.length, 1);

  // Non-ISO date warning on S1081
  const nonIsoWarnings = validation.warnings.filter((w) => w.code === 'NON_ISO_DATE');
  assert.equal(nonIsoWarnings.length, 1);
  assert.deepEqual(nonIsoWarnings[0].filingIds, ['S1081']);

  // Revised FY 2021-22: S1171 active, S1166 superseded
  const revisedWarnings = validation.warnings.filter((w) => w.code === 'REVISED_ACCOUNTS');
  assert.equal(revisedWarnings.length, 1);
  assert.equal(validation.activeAccountsByYear['2021-22'].id, 'S1171');
  assert.equal(validation.supersededFilings.length, 1);
  assert.equal(validation.supersededFilings[0].id, 'S1166');

  // Missing FY 2020-21
  assert.deepEqual(validation.missingFinancialYears, ['2020-21']);
  assert.equal(
    validation.warnings.filter((w) => w.code === 'MISSING_FINANCIAL_YEAR').length,
    1
  );

  // Missing Annual returns (6 FYs)
  assert.deepEqual(validation.missingAnnualReturnYears, [
    '2018-19',
    '2019-20',
    '2020-21',
    '2021-22',
    '2023-24',
    '2024-25',
  ]);

  // Loan repayment before registration
  const loanDateWarnings = validation.warnings.filter((w) => w.code === 'INCONSISTENT_EVENT_DATE');
  assert.equal(loanDateWarnings.length, 1);
  assert.ok(loanDateWarnings[0].filingIds.includes('S1190'));
  assert.ok(loanDateWarnings[0].filingIds.includes('S1102'));
  assert.equal(loanDateWarnings[0].evidence.daysBeforeRegistration, 204);

  // Suspected unit mismatch on S1239 — MUST NOT silently correct values
  const mismatchWarnings = validation.warnings.filter((w) => w.code === 'SUSPECTED_UNIT_MISMATCH');
  assert.equal(mismatchWarnings.length, 1);
  assert.equal(mismatchWarnings[0].severity, 'high');
  assert.equal(mismatchWarnings[0].filingIds[0], 'S1239');
  assert.equal(validation.activeAccountsByYear['2023-24'].revenueLakhs, 8.91);
  assert.equal(validation.activeAccountsByYear['2023-24'].profitLakhs, 0.77);
  assert.equal(validation.activeAccountsByYear['2023-24'].rawUnit, 'lakhs');

  // Story assertions
  assert.equal(story.isEmpty, false);
  assert.equal(story.yearlyStory.length, 9); // 2016-17 through 2024-25
  assert.deepEqual(story.headlineMetrics.currentDirectors, ['Meera Joshi', 'Farah Khan']);
  assert.equal(story.headlineMetrics.latestShareholders.shareholders, 5);
  assert.equal(story.headlineMetrics.totalEquityRaisedLakhs, 45);

  const fy2016 = story.yearlyStory.find((y) => y.financialYear === '2016-17');
  assert.equal(fy2016.revenueLakhs, 18.4);
  assert.equal(fy2016.profitLakhs, -3.1);
  assert.equal(fy2016.profitMarginPct, -16.85);

  const fy2019 = story.yearlyStory.find((y) => y.financialYear === '2019-20');
  assert.equal(fy2019.profitYoY.transition, 'profit_to_loss');

  const fy2020 = story.yearlyStory.find((y) => y.financialYear === '2020-21');
  assert.equal(fy2020.status, 'missing');
  assert.equal(fy2020.revenueLakhs, null);
  assert.equal(fy2020.profitLakhs, null);

  const fy2021 = story.yearlyStory.find((y) => y.financialYear === '2021-22');
  assert.equal(fy2021.activeFilingId, 'S1171');
  assert.equal(fy2021.isRevised, true);
  assert.equal(fy2021.revenueLakhs, 412.9);
  assert.equal(fy2021.profitLakhs, 29.8);
  assert.equal(fy2021.revenueYoY.basis, 'unavailable');
  assert.equal(fy2021.revenueSincePriorReported.comparedToFY, '2019-20');
  assert.equal(fy2021.revenueSincePriorReported.spanYears, 2);

  const fy2022 = story.yearlyStory.find((y) => y.financialYear === '2022-23');
  assert.equal(fy2022.revenueLakhs, 638);
  assert.equal(fy2022.profitLakhs, 54);
  assert.equal(fy2022.revenueYoY.basis, 'single_year');
  assert.equal(fy2022.revenueYoY.isReliable, true);

  const fy2023 = story.yearlyStory.find((y) => y.financialYear === '2023-24');
  assert.equal(fy2023.status, 'flagged');
  assert.equal(fy2023.hasAnomaly, true);
  assert.equal(fy2023.revenueLakhs, 8.91);
  assert.equal(fy2023.revenueYoY.isReliable, false);

  const fy2024 = story.yearlyStory.find((y) => y.financialYear === '2024-25');
  assert.equal(fy2024.revenueLakhs, 1124.6);
  assert.equal(fy2024.revenueYoY.isReliable, false);

  // Events sorted chronologically by ISO date
  for (let i = 1; i < story.events.length; i += 1) {
    assert.ok(story.events[i - 1].filedDate <= story.events[i].filedDate);
  }
  assert.ok(story.auditTrail.length > 0);
});

test('edge cases: empty, null, and malformed datasets do not throw', () => {
  for (const input of [null, undefined, '', 42, {}, { filings: 'bad' }, { filings: [] }]) {
    const { story, validation } = processCompanyFilings(input);
    assert.equal(story.isEmpty, true);
    assert.deepEqual(story.yearlyStory, []);
    assert.deepEqual(story.events, []);
    assert.ok(Array.isArray(validation.warnings));
  }

  const mixed = processCompanyFilings({
    company: 'Test Co',
    filings: [
      null,
      'not-an-object',
      { id: 'X1', form: 'Accounts', filed: 'bad-date', financial_year: '2022-23', unit: 'usd', revenue: 50, profit: 5 },
      { id: 'X2', form: 'Accounts', filed: '2023-10-01', financial_year: '2022-23', unit: 'lakhs', revenue: 100, profit: 10 },
    ],
  });
  assert.equal(mixed.normalized.meta.malformedRecords, 2);
  assert.ok(mixed.validation.warnings.some((w) => w.code === 'MALFORMED_RECORD'));
  assert.ok(mixed.validation.warnings.some((w) => w.code === 'INVALID_DATE'));
  assert.ok(mixed.validation.warnings.some((w) => w.code === 'INVALID_OR_UNKNOWN_UNIT'));
  assert.ok(mixed.validation.warnings.some((w) => w.code === 'CONFLICTING_ACCOUNTS'));
});

test('edge cases: conflicting duplicate IDs are flagged and not collapsed', () => {
  const { validation } = processCompanyFilings([
    { id: 'D1', form: 'Accounts', filed: '2023-10-01', financial_year: '2022-23', unit: 'lakhs', revenue: 100, profit: 10 },
    { id: 'D1', form: 'Accounts', filed: '2023-10-01', financial_year: '2022-23', unit: 'lakhs', revenue: 120, profit: 15 },
  ]);
  assert.equal(validation.duplicateFilings.length, 0);
  assert.ok(validation.warnings.some((w) => w.code === 'CONFLICTING_DUPLICATE_ID'));
});

test('scale: handles a large dataset (5,000 filings) safely and quickly', () => {
  const largeFilings = [];
  for (let i = 0; i < 5000; i += 1) {
    const year = 2000 + (i % 25);
    largeFilings.push({
      id: `L${String(i).padStart(5, '0')}`,
      form: i % 5 === 0 ? 'Annual return' : 'Share allotment',
      filed: `${year}-05-10`,
      financial_year: `${year}-${String((year + 1) % 100).padStart(2, '0')}`,
      shareholders: 10,
      shares: 100,
      raised_inr: 100000,
    });
  }

  const normalized = normalizeFilings({ company: 'Scale Test Co', filings: largeFilings });
  const validation = validateFilings(normalized);
  const story = buildCompanyStory(normalized, validation);

  assert.equal(normalized.meta.validRecords, 5000);
  assert.equal(story.events.length, 5000);
});
