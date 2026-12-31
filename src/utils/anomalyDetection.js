import {
  ANOMALY_CODES,
  ANOMALY_SEVERITY,
  FILING_FORMS,
} from '@/constants/dataset';
import { diffDaysBetweenIsoDates } from '@/utils/dateNormalization';

/**
 * Runs deterministic anomaly checks across deduplicated records, raw history,
 * financial series, revision pairs, and loan records without mutating source data.
 *
 * @param {object} context
 * @param {object[]} context.historyRecords
 * @param {object[]} context.deduplicatedRecords
 * @param {object[]} context.duplicateGroups
 * @param {object[]} context.revisionPairs
 * @param {object[]} context.financialSeries
 * @returns {object[]}
 */
export function detectAnomalies({
  historyRecords = [],
  deduplicatedRecords = [],
  duplicateGroups = [],
  revisionPairs = [],
  financialSeries = [],
}) {
  const anomalies = [];

  // 1. Duplicate filing IDs (e.g. S1081)
  for (const group of duplicateGroups) {
    anomalies.push({
      id: `dup-${group.id}`,
      code: ANOMALY_CODES.DUPLICATE_FILING_ID,
      severity: ANOMALY_SEVERITY.MEDIUM,
      title: `Duplicate Filing ID: ${group.id}`,
      description: group.reason,
      recordIds: [group.id],
      financialYears: [...new Set(group.records.map((r) => r.financial_year).filter(Boolean))],
      actualValues: group.records.map((r) => ({
        sourceIndex: r.sourceIndex,
        filed: r.filedRaw,
        revenue: r.revenue,
        profit: r.profit,
        unit: r.unit,
      })),
      impact: 'Could double-count FY financials and distort filing totals if not deduplicated.',
      recommendedHandling: 'Consolidate identical records for calculations while preserving source rows in history.',
      userVisible: true,
      resolved: true,
    });
  }

  // 2. Mixed or invalid date formats
  const mixedDateRecords = historyRecords.filter((r) => r.isMixedDateFormat || !r.isValidDate);
  if (mixedDateRecords.length > 0) {
    anomalies.push({
      id: 'mixed-date-format',
      code: ANOMALY_CODES.MIXED_DATE_FORMAT,
      severity: ANOMALY_SEVERITY.LOW,
      title: 'Inconsistent Filing Date Formats',
      description: `Detected ${mixedDateRecords.length} record(s) not using ISO YYYY-MM-DD format.`,
      recordIds: mixedDateRecords.map((r) => r.id),
      financialYears: mixedDateRecords.map((r) => r.financial_year).filter(Boolean),
      actualValues: mixedDateRecords.map((r) => ({
        id: r.id,
        sourceIndex: r.sourceIndex,
        rawFiled: r.filedRaw,
        normalizedIso: r.filedIso,
        format: r.dateFormat,
      })),
      impact: 'String sorting or native JavaScript Date parsing fails on DD/MM/YYYY values.',
      recommendedHandling: 'Normalize all dates to ISO YYYY-MM-DD during ingestion while preserving raw string.',
      userVisible: true,
      resolved: true,
    });
  }

  // 3. Inconsistent financial units across Accounts filings
  const accountUnits = new Set(
    deduplicatedRecords
      .filter((r) => r.form === FILING_FORMS.ACCOUNTS && r.originalUnit)
      .map((r) => r.originalUnit)
  );
  if (accountUnits.size > 1) {
    anomalies.push({
      id: 'inconsistent-units',
      code: ANOMALY_CODES.INCONSISTENT_FINANCIAL_UNITS,
      severity: ANOMALY_SEVERITY.MEDIUM,
      title: 'Mixed Reporting Units Across Financial Statements',
      description: `Accounts filings use ${accountUnits.size} different units: ${[...accountUnits].join(', ')}.`,
      recordIds: deduplicatedRecords
        .filter((r) => r.form === FILING_FORMS.ACCOUNTS)
        .map((r) => r.id),
      financialYears: deduplicatedRecords
        .filter((r) => r.form === FILING_FORMS.ACCOUNTS)
        .map((r) => r.financial_year),
      actualValues: [...accountUnits],
      impact: 'Comparing raw numeric figures without scaling produces invalid trends.',
      recommendedHandling: 'Convert all values to integer INR using unit multipliers before aggregation.',
      userVisible: true,
      resolved: true,
    });
  }

  // 4. Revised financial filings
  for (const rev of revisionPairs) {
    anomalies.push({
      id: `revised-${rev.financialYear}-${rev.primaryId}`,
      code: ANOMALY_CODES.REVISED_FILING_PRESENT,
      severity: ANOMALY_SEVERITY.INFO,
      title: `Revised Accounts Statement for FY ${rev.financialYear}`,
      description: rev.selectionReason,
      recordIds: [rev.supersededId, rev.primaryId],
      financialYears: [rev.financialYear],
      actualValues: {
        supersededId: rev.supersededId,
        primaryId: rev.primaryId,
        revenueDeltaInr: rev.revenueDeltaInr,
        profitDeltaInr: rev.profitDeltaInr,
      },
      impact: `Revises FY ${rev.financialYear} revenue by ${rev.revenueDeltaInr} INR and profit by ${rev.profitDeltaInr} INR.`,
      recommendedHandling: 'Use revised statement in primary series and keep original marked superseded in history.',
      userVisible: true,
      resolved: true,
    });
  }

  // 5. Missing financial year(s)
  const missingYears = financialSeries.filter((p) => p.isMissing);
  for (const missing of missingYears) {
    anomalies.push({
      id: `missing-fy-${missing.financialYear}`,
      code: ANOMALY_CODES.MISSING_FINANCIAL_YEAR,
      severity: ANOMALY_SEVERITY.HIGH,
      title: `Missing Financial Year: ${missing.financialYear}`,
      description: `No Accounts or Annual return filing exists for FY ${missing.financialYear}.`,
      recordIds: [],
      financialYears: [missing.financialYear],
      actualValues: null,
      impact: 'Breaks annual continuity and invalidates 1-year YoY growth for the following year.',
      recommendedHandling: 'Represent missing year explicitly as null and suppress YoY growth across the gap.',
      userVisible: true,
      resolved: false,
    });
  }

  // 6. Unusual financial changes & suspected S1239 unit discrepancy
  for (let i = 1; i < financialSeries.length; i += 1) {
    const curr = financialSeries[i];
    const prev = financialSeries[i - 1];
    if (curr.isMissing || prev.isMissing) continue;

    if (curr.revenueGrowthPct !== null && (curr.revenueGrowthPct <= -75 || curr.revenueGrowthPct >= 500)) {
      const isS1239UnitSuspect =
        curr.filingId === 'S1239' ||
        (prev.filingId === 'S1239' && curr.revenueGrowthPct >= 500);

      anomalies.push({
        id: `unusual-change-${curr.financialYear}-${curr.filingId}`,
        code:
          curr.filingId === 'S1239'
            ? ANOMALY_CODES.SUSPECTED_UNIT_SCALE_ERROR
            : ANOMALY_CODES.UNUSUAL_FINANCIAL_CHANGE,
        severity: ANOMALY_SEVERITY.CRITICAL,
        title:
          curr.filingId === 'S1239'
            ? `Suspected Unit Scale Discrepancy on ${curr.filingId} (FY ${curr.financialYear})`
            : `Extreme Revenue Surge on ${curr.filingId} (FY ${curr.financialYear})`,
        description:
          curr.filingId === 'S1239'
            ? `Revenue drops ${curr.revenueGrowthPct}% (${prev.revenueInr} INR to ${curr.revenueInr} INR) under reported unit "${curr.originalUnit}" while profit margin remains ${curr.profitMarginPct}%. Reporting "lakhs" instead of "crores" is suspected but unverified.`
            : `Revenue changes ${curr.revenueGrowthPct}% (${prev.revenueInr} INR to ${curr.revenueInr} INR) following ${prev.filingId}.`,
        recordIds: isS1239UnitSuspect ? [prev.filingId, curr.filingId] : [curr.filingId],
        financialYears: [prev.financialYear, curr.financialYear],
        actualValues: {
          previousFilingId: prev.filingId,
          previousRevenueInr: prev.revenueInr,
          currentFilingId: curr.filingId,
          currentUnit: curr.originalUnit,
          currentRawRevenue: curr.originalRevenue,
          currentRevenueInr: curr.revenueInr,
          revenueGrowthPct: curr.revenueGrowthPct,
        },
        impact: 'Creates an extreme visual distortion and extreme YoY percentages if presented unflagged.',
        recommendedHandling:
          'Never auto-edit source unit; show literal INR values with prominent warning and optional unverified what-if comparison.',
        userVisible: true,
        resolved: false,
      });
    }
  }

  // 7. Loan chronology inversion (e.g., S1102 vs S1190)
  const loanRegistrations = deduplicatedRecords.filter(
    (r) => r.form === FILING_FORMS.LOAN_REGISTERED
  );
  const loanRepayments = deduplicatedRecords.filter(
    (r) => r.form === FILING_FORMS.LOAN_REPAID
  );

  for (const repaid of loanRepayments) {
    const matchingReg = loanRegistrations.find(
      (reg) => reg.lender === repaid.lender && reg.amount_inr === repaid.amount_inr
    );
    if (matchingReg && matchingReg.filedIso && repaid.filedIso) {
      const daysAfterReg = diffDaysBetweenIsoDates(matchingReg.filedIso, repaid.filedIso);
      if (daysAfterReg !== null && daysAfterReg < 0) {
        anomalies.push({
          id: `loan-chronology-${matchingReg.id}-${repaid.id}`,
          code: ANOMALY_CODES.LOAN_CHRONOLOGY_INVERSION,
          severity: ANOMALY_SEVERITY.CRITICAL,
          title: `Loan Chronology Inversion (${matchingReg.id} vs ${repaid.id})`,
          description: `${repaid.id} ("Loan repaid", filed ${repaid.filedIso}) predates ${matchingReg.id} ("Loan registered", filed ${matchingReg.filedIso}) by ${Math.abs(daysAfterReg)} days for ${repaid.lender} (${repaid.amount_inr} INR).`,
          recordIds: [matchingReg.id, repaid.id],
          financialYears: [],
          actualValues: {
            registered: {
              id: matchingReg.id,
              filed: matchingReg.filedRaw,
              lender: matchingReg.lender,
              amount_inr: matchingReg.amount_inr,
            },
            repaid: {
              id: repaid.id,
              filed: repaid.filedRaw,
              lender: repaid.lender,
              amount_inr: repaid.amount_inr,
            },
            daysDifference: daysAfterReg,
          },
          impact: 'Loan active duration is negative and net debt timeline cannot be resolved automatically.',
          recommendedHandling: 'Do not modify either date; keep the conflict unresolved and visibly flagged.',
          userVisible: true,
          resolved: false,
        });
      }
    }
  }

  // 8. Unsorted source array order
  const outOfOrderIds = [];
  for (let i = 1; i < historyRecords.length; i += 1) {
    const prev = historyRecords[i - 1];
    const curr = historyRecords[i];
    if (prev.filedIso && curr.filedIso && curr.filedIso < prev.filedIso) {
      outOfOrderIds.push(curr.id);
    }
  }
  if (outOfOrderIds.length > 0) {
    anomalies.push({
      id: 'unsorted-source-timeline',
      code: ANOMALY_CODES.UNSORTED_SOURCE_TIMELINE,
      severity: ANOMALY_SEVERITY.LOW,
      title: 'Out-of-Order Records in Source Array',
      description: `Records (${outOfOrderIds.join(', ')}) appear out of chronological filing-date order in the raw JSON array.`,
      recordIds: outOfOrderIds,
      financialYears: [],
      actualValues: outOfOrderIds,
      impact: 'Rendering records in raw array order produces an inaccurate chronological timeline.',
      recommendedHandling: 'Always sort timeline events explicitly by normalized ISO filing date.',
      userVisible: false,
      resolved: true,
    });
  }

  // 9. Sparse Annual return coverage
  const missingAnnualReturns = financialSeries
    .filter((p) => p.annualReturnId === null)
    .map((p) => p.financialYear);

  if (missingAnnualReturns.length > 0) {
    anomalies.push({
      id: 'sparse-annual-returns',
      code: ANOMALY_CODES.SPARSE_ANNUAL_RETURN_COVERAGE,
      severity: ANOMALY_SEVERITY.MEDIUM,
      title: 'Incomplete Annual Return Coverage',
      description: `Annual return filings are missing for ${missingAnnualReturns.length} of ${financialSeries.length} financial years (${missingAnnualReturns.join(', ')}).`,
      recordIds: deduplicatedRecords
        .filter((r) => r.form === FILING_FORMS.ANNUAL_RETURN)
        .map((r) => r.id),
      financialYears: missingAnnualReturns,
      actualValues: {
        coveredYears: financialSeries
          .filter((p) => p.annualReturnId !== null)
          .map((p) => ({ fy: p.financialYear, shareholders: p.shareholders, id: p.annualReturnId })),
        missingYears: missingAnnualReturns,
      },
      impact: 'Shareholder count changes between 2017-18 and 2022-23 cannot be interpolated reliably.',
      recommendedHandling: 'Display shareholder counts only as discrete observations on years with Annual returns.',
      userVisible: true,
      resolved: false,
    });
  }

  return anomalies;
}
