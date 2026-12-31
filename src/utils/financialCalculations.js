import {
  FILING_FORMS,
  GROWTH_SUPPRESSION_REASONS,
  UNIT_MULTIPLIERS,
} from '@/constants/dataset';
import { buildFinancialYearSpine, parseFinancialYear } from '@/utils/dateNormalization';
import { convertToIntegerInr } from '@/utils/financialNormalization';

/**
 * Calculates profit margin percentage with zero/non-positive revenue guard.
 * @param {number | null} profitInr
 * @param {number | null} revenueInr
 * @returns {number | null}
 */
export function calculateProfitMarginPct(profitInr, revenueInr) {
  if (
    typeof profitInr !== 'number' ||
    typeof revenueInr !== 'number' ||
    !Number.isFinite(profitInr) ||
    !Number.isFinite(revenueInr) ||
    revenueInr <= 0
  ) {
    return null;
  }
  return Number(((profitInr / revenueInr) * 100).toFixed(2));
}

/**
 * Classifies profit/loss movement semantically even when percentage growth is suppressed.
 * @param {number | null} currProfit
 * @param {number | null} prevProfit
 * @returns {string}
 */
export function classifyProfitMovement(currProfit, prevProfit) {
  if (currProfit === null || prevProfit === null) return 'unavailable';
  if (prevProfit <= 0 && currProfit > 0) return 'turned_profitable';
  if (prevProfit > 0 && currProfit <= 0) return 'turned_to_loss';
  if (prevProfit < 0 && currProfit < 0) {
    if (currProfit > prevProfit) return 'loss_narrowed';
    if (currProfit < prevProfit) return 'loss_widened';
    return 'unchanged';
  }
  if (currProfit > prevProfit) return 'profit_increased';
  if (currProfit < prevProfit) return 'profit_decreased';
  return 'unchanged';
}

/**
 * Computes guarded YoY revenue growth between two FY points.
 * Suppresses growth if prior FY is missing or years are non-consecutive (gap > 1 year).
 */
export function calculateRevenueGrowth(currPoint, prevPoint) {
  if (!prevPoint) {
    return {
      growthPct: null,
      deltaInr: null,
      suppressedReason: GROWTH_SUPPRESSION_REASONS.FIRST_PERIOD,
      isSuppressed: true,
    };
  }
  if (currPoint.isMissing || currPoint.revenueInr === null) {
    return {
      growthPct: null,
      deltaInr: null,
      suppressedReason: GROWTH_SUPPRESSION_REASONS.MISSING_CURRENT_YEAR,
      isSuppressed: true,
    };
  }
  if (prevPoint.isMissing || prevPoint.revenueInr === null) {
    return {
      growthPct: null,
      deltaInr: null,
      suppressedReason: GROWTH_SUPPRESSION_REASONS.MISSING_PRIOR_YEAR,
      isSuppressed: true,
    };
  }

  const currFy = parseFinancialYear(currPoint.financialYear);
  const prevFy = parseFinancialYear(prevPoint.financialYear);
  if (currFy && prevFy && currFy.startYear - prevFy.startYear !== 1) {
    return {
      growthPct: null,
      deltaInr: null,
      suppressedReason: GROWTH_SUPPRESSION_REASONS.MISSING_PRIOR_YEAR,
      isSuppressed: true,
    };
  }

  if (prevPoint.revenueInr <= 0) {
    return {
      growthPct: null,
      deltaInr: currPoint.revenueInr - prevPoint.revenueInr,
      suppressedReason: GROWTH_SUPPRESSION_REASONS.NON_POSITIVE_BASE,
      isSuppressed: true,
    };
  }

  const deltaInr = currPoint.revenueInr - prevPoint.revenueInr;
  const growthPct = Number(((deltaInr / prevPoint.revenueInr) * 100).toFixed(2));
  return {
    growthPct,
    deltaInr,
    suppressedReason: null,
    isSuppressed: false,
  };
}

/**
 * Computes guarded YoY profit growth and absolute INR movement.
 * Suppresses percentage growth when either base or target profit is <= 0 (sign change / loss),
 * or across missing financial years.
 */
export function calculateProfitGrowth(currPoint, prevPoint) {
  if (!prevPoint) {
    return {
      growthPct: null,
      deltaInr: null,
      movementType: 'base_period',
      suppressedReason: GROWTH_SUPPRESSION_REASONS.FIRST_PERIOD,
      isSuppressed: true,
    };
  }
  if (currPoint.isMissing || currPoint.profitInr === null) {
    return {
      growthPct: null,
      deltaInr: null,
      movementType: 'missing_period',
      suppressedReason: GROWTH_SUPPRESSION_REASONS.MISSING_CURRENT_YEAR,
      isSuppressed: true,
    };
  }
  if (prevPoint.isMissing || prevPoint.profitInr === null) {
    return {
      growthPct: null,
      deltaInr: null,
      movementType: 'missing_prior_year',
      suppressedReason: GROWTH_SUPPRESSION_REASONS.MISSING_PRIOR_YEAR,
      isSuppressed: true,
    };
  }

  const currFy = parseFinancialYear(currPoint.financialYear);
  const prevFy = parseFinancialYear(prevPoint.financialYear);
  const deltaInr = currPoint.profitInr - prevPoint.profitInr;
  const movementType = classifyProfitMovement(currPoint.profitInr, prevPoint.profitInr);

  if (currFy && prevFy && currFy.startYear - prevFy.startYear !== 1) {
    return {
      growthPct: null,
      deltaInr: null,
      movementType: 'missing_prior_year',
      suppressedReason: GROWTH_SUPPRESSION_REASONS.MISSING_PRIOR_YEAR,
      isSuppressed: true,
    };
  }

  if (prevPoint.profitInr <= 0 && currPoint.profitInr > 0) {
    return {
      growthPct: null,
      deltaInr,
      movementType,
      suppressedReason: GROWTH_SUPPRESSION_REASONS.SIGN_CHANGE,
      isSuppressed: true,
    };
  }
  if (prevPoint.profitInr > 0 && currPoint.profitInr <= 0) {
    return {
      growthPct: null,
      deltaInr,
      movementType,
      suppressedReason: GROWTH_SUPPRESSION_REASONS.SIGN_CHANGE,
      isSuppressed: true,
    };
  }
  if (prevPoint.profitInr <= 0) {
    return {
      growthPct: null,
      deltaInr,
      movementType,
      suppressedReason: GROWTH_SUPPRESSION_REASONS.NON_POSITIVE_BASE,
      isSuppressed: true,
    };
  }
  if (currPoint.profitInr <= 0) {
    return {
      growthPct: null,
      deltaInr,
      movementType,
      suppressedReason: GROWTH_SUPPRESSION_REASONS.NON_POSITIVE_CURRENT,
      isSuppressed: true,
    };
  }

  const growthPct = Number(((deltaInr / prevPoint.profitInr) * 100).toFixed(2));
  return {
    growthPct,
    deltaInr,
    movementType,
    suppressedReason: null,
    isSuppressed: false,
  };
}

/**
 * Builds the continuous year-by-year financial series from primary Accounts records
 * and discrete Annual Return records, inserting explicit missing-year placeholders.
 *
 * @param {Map<string, object>} primaryByFinancialYear
 * @param {object[]} deduplicatedRecords
 * @returns {object[]}
 */
export function buildFinancialSeries(primaryByFinancialYear, deduplicatedRecords = []) {
  const annualReturnsByFy = new Map();
  const allFys = [...primaryByFinancialYear.keys()];

  for (const record of deduplicatedRecords) {
    if (record.form === FILING_FORMS.ANNUAL_RETURN && record.financial_year) {
      annualReturnsByFy.set(record.financial_year, record);
      allFys.push(record.financial_year);
    }
  }

  const spine = buildFinancialYearSpine(allFys);
  const basePoints = spine.map((fy) => {
    const account = primaryByFinancialYear.get(fy);
    const annualReturn = annualReturnsByFy.get(fy) ?? null;

    if (!account) {
      return {
        financialYear: fy,
        isMissing: true,
        filingId: null,
        filedIso: null,
        originalUnit: null,
        originalRevenue: null,
        originalProfit: null,
        revenueInr: null,
        profitInr: null,
        revenueLakhs: null,
        profitLakhs: null,
        revenueCrores: null,
        profitCrores: null,
        profitMarginPct: null,
        isRevised: false,
        supersedesIds: [],
        shareholders: annualReturn ? annualReturn.shareholders : null,
        annualReturnId: annualReturn ? annualReturn.id : null,
      };
    }

    return {
      financialYear: fy,
      isMissing: false,
      filingId: account.id,
      filedIso: account.filedIso ?? null,
      originalUnit: account.originalUnit,
      originalRevenue: account.originalRevenue,
      originalProfit: account.originalProfit,
      revenueInr: account.revenueInr,
      profitInr: account.profitInr,
      revenueLakhs: account.revenueLakhs,
      profitLakhs: account.profitLakhs,
      revenueCrores: account.revenueCrores,
      profitCrores: account.profitCrores,
      profitMarginPct: calculateProfitMarginPct(account.profitInr, account.revenueInr),
      isRevised: Boolean(account.isRevised),
      supersedesIds: account.supersedesIds ?? [],
      shareholders: annualReturn ? annualReturn.shareholders : null,
      annualReturnId: annualReturn ? annualReturn.id : null,
    };
  });

  return basePoints.map((point, index) => {
    const prev = index > 0 ? basePoints[index - 1] : null;
    const revenueGrowth = calculateRevenueGrowth(point, prev);
    const profitGrowth = calculateProfitGrowth(point, prev);

    return {
      ...point,
      revenueGrowthPct: revenueGrowth.growthPct,
      revenueDeltaInr: revenueGrowth.deltaInr,
      revenueGrowthSuppressedReason: revenueGrowth.suppressedReason,
      profitGrowthPct: profitGrowth.growthPct,
      profitDeltaInr: profitGrowth.deltaInr,
      profitMovementType: profitGrowth.movementType,
      profitGrowthSuppressedReason: profitGrowth.suppressedReason,
    };
  });
}

/**
 * Generates an unverified what-if comparison for S1239 ("lakhs" vs hypothetical "crores")
 * WITHOUT modifying the source record or the primary literal series.
 *
 * @param {object[]} literalSeries
 * @returns {{
 *   targetFilingId: string,
 *   financialYear: string | null,
 *   isVerified: false,
 *   disclaimer: string,
 *   literalSummary: object | null,
 *   hypotheticalSummary: object | null,
 *   comparisonSeries: object[],
 *   deltas: object | null
 * }}
 */
export function buildS1239WhatIfComparison(literalSeries) {
  const disclaimer =
    'UNVERIFIED HYPOTHETICAL SCENARIO: Re-interprets S1239 (FY 2023-24) using unit "crores" instead of its reported unit "lakhs". Source JSON is unchanged and this alternative is not verified.';

  const targetIndex = literalSeries.findIndex((item) => item.filingId === 'S1239');
  if (targetIndex === -1) {
    return {
      targetFilingId: 'S1239',
      financialYear: null,
      isVerified: false,
      disclaimer,
      literalSummary: null,
      hypotheticalSummary: null,
      comparisonSeries: [],
      deltas: null,
    };
  }

  const target = literalSeries[targetIndex];
  const hypoRevenueInr = convertToIntegerInr(target.originalRevenue, 'crores');
  const hypoProfitInr = convertToIntegerInr(target.originalProfit, 'crores');

  const modifiedBase = literalSeries.map((item) => {
    if (item.filingId !== 'S1239') return item;
    return {
      ...item,
      hypotheticalUnit: 'crores',
      revenueInr: hypoRevenueInr,
      profitInr: hypoProfitInr,
      revenueLakhs: hypoRevenueInr !== null ? hypoRevenueInr / UNIT_MULTIPLIERS.lakhs : null,
      profitLakhs: hypoProfitInr !== null ? hypoProfitInr / UNIT_MULTIPLIERS.lakhs : null,
      revenueCrores: hypoRevenueInr !== null ? hypoRevenueInr / UNIT_MULTIPLIERS.crores : null,
      profitCrores: hypoProfitInr !== null ? hypoProfitInr / UNIT_MULTIPLIERS.crores : null,
      profitMarginPct: calculateProfitMarginPct(hypoProfitInr, hypoRevenueInr),
    };
  });

  const hypotheticalSeries = modifiedBase.map((point, index) => {
    const prev = index > 0 ? modifiedBase[index - 1] : null;
    const revenueGrowth = calculateRevenueGrowth(point, prev);
    const profitGrowth = calculateProfitGrowth(point, prev);
    return {
      ...point,
      isVerified: point.filingId !== 'S1239',
      revenueGrowthPct: revenueGrowth.growthPct,
      revenueDeltaInr: revenueGrowth.deltaInr,
      revenueGrowthSuppressedReason: revenueGrowth.suppressedReason,
      profitGrowthPct: profitGrowth.growthPct,
      profitDeltaInr: profitGrowth.deltaInr,
      profitMovementType: profitGrowth.movementType,
      profitGrowthSuppressedReason: profitGrowth.suppressedReason,
    };
  });

  const literalTarget = literalSeries[targetIndex];
  const hypoTarget = hypotheticalSeries[targetIndex];
  const literalNext = literalSeries[targetIndex + 1] ?? null;
  const hypoNext = hypotheticalSeries[targetIndex + 1] ?? null;

  return {
    targetFilingId: 'S1239',
    financialYear: target.financialYear,
    isVerified: false,
    disclaimer,
    literalSummary: {
      unit: literalTarget.originalUnit,
      revenueInr: literalTarget.revenueInr,
      profitInr: literalTarget.profitInr,
      profitMarginPct: literalTarget.profitMarginPct,
      revenueGrowthPct: literalTarget.revenueGrowthPct,
      profitGrowthPct: literalTarget.profitGrowthPct,
      followingYearRevenueGrowthPct: literalNext ? literalNext.revenueGrowthPct : null,
      followingYearProfitGrowthPct: literalNext ? literalNext.profitGrowthPct : null,
    },
    hypotheticalSummary: {
      unit: 'crores (unverified)',
      isVerified: false,
      revenueInr: hypoTarget.revenueInr,
      profitInr: hypoTarget.profitInr,
      profitMarginPct: hypoTarget.profitMarginPct,
      revenueGrowthPct: hypoTarget.revenueGrowthPct,
      profitGrowthPct: hypoTarget.profitGrowthPct,
      followingYearRevenueGrowthPct: hypoNext ? hypoNext.revenueGrowthPct : null,
      followingYearProfitGrowthPct: hypoNext ? hypoNext.profitGrowthPct : null,
    },
    comparisonSeries: hypotheticalSeries,
    deltas: {
      revenueDifferenceInr:
        hypoTarget.revenueInr !== null && literalTarget.revenueInr !== null
          ? hypoTarget.revenueInr - literalTarget.revenueInr
          : null,
      profitDifferenceInr:
        hypoTarget.profitInr !== null && literalTarget.profitInr !== null
          ? hypoTarget.profitInr - literalTarget.profitInr
          : null,
      scaleFactor: 100,
    },
  };
}
