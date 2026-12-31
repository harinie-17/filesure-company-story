import { describe, expect, it } from 'vitest';
import { GROWTH_SUPPRESSION_REASONS } from '@/constants/dataset';
import { deduplicateFilings } from '@/utils/filingDeduplication';
import { normalizeAllAccountUnits } from '@/utils/financialNormalization';
import { resolveRevisedFilings } from '@/utils/revisedFilings';
import {
  buildFinancialSeries,
  buildS1239WhatIfComparison,
  calculateProfitMarginPct,
} from '@/utils/financialCalculations';

const sampleAccounts = [
  { id: 'S1014', form: 'Accounts', filed: '2017-10-28', financial_year: '2016-17', unit: 'rupees', revenue: 1840000, profit: -310000 },
  { id: 'S1042', form: 'Accounts', filed: '2018-10-30', financial_year: '2017-18', unit: 'lakhs', revenue: 96.4, profit: 4.1 },
  { id: 'S1081', form: 'Accounts', filed: '2019-10-29', financial_year: '2018-19', unit: 'lakhs', revenue: 214.7, profit: 18.2 },
  { id: 'S1129', form: 'Accounts', filed: '2021-01-12', financial_year: '2019-20', unit: 'lakhs', revenue: 198.3, profit: -22.6 },
  { id: 'S1171', form: 'Accounts', filed: '2022-12-15', financial_year: '2021-22', unit: 'lakhs', revenue: 412.9, profit: 29.8, note: 'Revised' },
  { id: 'S1204', form: 'Accounts', filed: '2023-10-29', financial_year: '2022-23', unit: 'crores', revenue: 6.38, profit: 0.54 },
  { id: 'S1239', form: 'Accounts', filed: '2024-10-30', financial_year: '2023-24', unit: 'lakhs', revenue: 8.91, profit: 0.77 },
  { id: 'S1266', form: 'Accounts', filed: '2025-10-30', financial_year: '2024-25', unit: 'lakhs', revenue: 1124.6, profit: 102.3 },
];

function buildTestSeries() {
  const { deduplicatedRecords } = deduplicateFilings(sampleAccounts);
  const normalized = normalizeAllAccountUnits(deduplicatedRecords);
  const { primaryByFinancialYear, resolvedRecords } = resolveRevisedFilings(normalized);
  return buildFinancialSeries(primaryByFinancialYear, resolvedRecords);
}

describe('financialCalculations', () => {
  it('inserts missing FY 2020-21 as null and suppresses 2021-22 YoY growth', () => {
    const series = buildTestSeries();
    const missingFy = series.find((p) => p.financialYear === '2020-21');
    const fy2122 = series.find((p) => p.financialYear === '2021-22');

    expect(missingFy).toBeDefined();
    expect(missingFy.isMissing).toBe(true);
    expect(missingFy.revenueInr).toBeNull();
    expect(missingFy.profitInr).toBeNull();

    expect(fy2122.revenueGrowthPct).toBeNull();
    expect(fy2122.revenueGrowthSuppressedReason).toBe(GROWTH_SUPPRESSION_REASONS.MISSING_PRIOR_YEAR);
    expect(fy2122.profitGrowthPct).toBeNull();
    expect(fy2122.profitGrowthSuppressedReason).toBe(GROWTH_SUPPRESSION_REASONS.MISSING_PRIOR_YEAR);
  });

  it('suppresses percentage profit growth on loss-to-profit and profit-to-loss transitions', () => {
    const series = buildTestSeries();
    const fy1718 = series.find((p) => p.financialYear === '2017-18');
    const fy1819 = series.find((p) => p.financialYear === '2018-19');
    const fy1920 = series.find((p) => p.financialYear === '2019-20');

    expect(fy1718.profitGrowthPct).toBeNull();
    expect(fy1718.profitGrowthSuppressedReason).toBe(GROWTH_SUPPRESSION_REASONS.SIGN_CHANGE);
    expect(fy1718.profitMovementType).toBe('turned_profitable');
    expect(fy1718.profitDeltaInr).toBe(720000);

    expect(fy1819.profitGrowthPct).toBe(343.9);

    expect(fy1920.profitGrowthPct).toBeNull();
    expect(fy1920.profitGrowthSuppressedReason).toBe(GROWTH_SUPPRESSION_REASONS.SIGN_CHANGE);
    expect(fy1920.profitMovementType).toBe('turned_to_loss');
    expect(fy1920.profitDeltaInr).toBe(-4080000);
  });

  it('guards profit margin against zero or non-positive revenue', () => {
    expect(calculateProfitMarginPct(-310000, 1840000)).toBe(-16.85);
    expect(calculateProfitMarginPct(100, 0)).toBeNull();
    expect(calculateProfitMarginPct(100, null)).toBeNull();
  });

  it('provides an unverified S1239 crores what-if comparison without mutating literal series', () => {
    const literalSeries = buildTestSeries();
    const whatIf = buildS1239WhatIfComparison(literalSeries);

    expect(whatIf.isVerified).toBe(false);
    expect(whatIf.disclaimer).toContain('UNVERIFIED');

    // Literal series untouched
    const literal2324 = literalSeries.find((p) => p.filingId === 'S1239');
    expect(literal2324.revenueInr).toBe(891000);
    expect(literal2324.revenueGrowthPct).toBe(-98.6);

    // Hypothetical crores alternative
    expect(whatIf.hypotheticalSummary.revenueInr).toBe(89100000);
    expect(whatIf.hypotheticalSummary.profitInr).toBe(7700000);
    expect(whatIf.hypotheticalSummary.revenueGrowthPct).toBe(39.66);
    expect(whatIf.hypotheticalSummary.profitGrowthPct).toBe(42.59);
    expect(whatIf.hypotheticalSummary.followingYearRevenueGrowthPct).toBe(26.22);
    expect(whatIf.hypotheticalSummary.followingYearProfitGrowthPct).toBe(32.86);
  });
});
