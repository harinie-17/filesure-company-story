import { UNIT_MULTIPLIERS } from '@/constants/dataset';

const MULTIPLIER_DECIMALS = Object.freeze({
  rupees: 0,
  lakhs: 5,
  crores: 7,
});

/**
 * Converts a finite decimal number to exact integer INR by shifting decimal digits
 * rather than floating-point multiplication (prevents artifacts like 4.1 * 1e5 = 409999.99999999994).
 *
 * @param {number} value
 * @param {string} unit
 * @returns {number | null}
 */
export function convertToIntegerInr(value, unit) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null;
  }
  if (typeof unit !== 'string' || !(unit in UNIT_MULTIPLIERS)) {
    return null;
  }

  const normalizedUnit = unit.trim().toLowerCase();
  const shift = MULTIPLIER_DECIMALS[normalizedUnit];
  const multiplier = UNIT_MULTIPLIERS[normalizedUnit];

  if (shift === undefined) {
    return Math.round(value * multiplier);
  }

  const str = value.toString();
  if (/e/i.test(str)) {
    return Math.round(value * multiplier);
  }

  const isNegative = str.startsWith('-');
  const unsigned = isNegative ? str.slice(1) : str;
  const [intPart = '0', fracPart = ''] = unsigned.split('.');

  const paddedFrac = fracPart.padEnd(shift, '0');
  const wholeDigits = intPart + paddedFrac.slice(0, shift);
  const remainderDigits = paddedFrac.slice(shift);

  let integerInr = Number(wholeDigits);
  if (remainderDigits.length > 0 && Number(remainderDigits[0]) >= 5) {
    integerInr += 1;
  }

  return isNegative ? (integerInr === 0 ? 0 : -integerInr) : integerInr;
}

/**
 * Normalizes an Accounts record's revenue and profit into integer INR while preserving
 * original raw values and reporting units for display and auditability.
 *
 * @param {object} accountRecord
 * @returns {object}
 */
export function normalizeFinancialRecord(accountRecord) {
  const unit = typeof accountRecord.unit === 'string'
    ? accountRecord.unit.trim().toLowerCase()
    : accountRecord.unit;

  const isSupportedUnit = typeof unit === 'string' && unit in UNIT_MULTIPLIERS;
  const revenueInr = convertToIntegerInr(accountRecord.revenue, unit);
  const profitInr = convertToIntegerInr(accountRecord.profit, unit);

  return {
    ...accountRecord,
    originalUnit: accountRecord.unit,
    originalRevenue: accountRecord.revenue,
    originalProfit: accountRecord.profit,
    normalizedUnit: isSupportedUnit ? unit : null,
    unitMultiplier: isSupportedUnit ? UNIT_MULTIPLIERS[unit] : null,
    revenueInr,
    profitInr,
    revenueLakhs: revenueInr !== null ? revenueInr / UNIT_MULTIPLIERS.lakhs : null,
    profitLakhs: profitInr !== null ? profitInr / UNIT_MULTIPLIERS.lakhs : null,
    revenueCrores: revenueInr !== null ? revenueInr / UNIT_MULTIPLIERS.crores : null,
    profitCrores: profitInr !== null ? profitInr / UNIT_MULTIPLIERS.crores : null,
    hasNormalizationError: !isSupportedUnit || revenueInr === null || profitInr === null,
  };
}

/**
 * Normalizes all Accounts records in a filing collection without dropping non-Accounts records.
 * @param {object[]} records
 * @returns {object[]}
 */
export function normalizeAllAccountUnits(records) {
  return records.map((record) =>
    record.form === 'Accounts' ? normalizeFinancialRecord(record) : record
  );
}
