import { describe, expect, it } from 'vitest';
import {
  convertToIntegerInr,
  normalizeFinancialRecord,
} from '@/utils/financialNormalization';

describe('financialNormalization', () => {
  it('converts rupees, lakhs, and crores to exact integer INR without float drift', () => {
    expect(convertToIntegerInr(1840000, 'rupees')).toBe(1840000);
    expect(convertToIntegerInr(-310000, 'rupees')).toBe(-310000);
    // Floating point 4.1 * 1e5 === 409999.99999999994 in IEEE-754; must be exact 410000
    expect(convertToIntegerInr(4.1, 'lakhs')).toBe(410000);
    // Floating point 1124.6 * 1e5 === 112459999.99999999; must be exact 112460000
    expect(convertToIntegerInr(1124.6, 'lakhs')).toBe(112460000);
    expect(convertToIntegerInr(-22.6, 'lakhs')).toBe(-2260000);
    expect(convertToIntegerInr(6.38, 'crores')).toBe(63800000);
    expect(convertToIntegerInr(0.54, 'crores')).toBe(5400000);
  });

  it('preserves original values and units while adding normalized INR fields', () => {
    const normalized = normalizeFinancialRecord({
      id: 'S1204',
      form: 'Accounts',
      filed: '2023-10-29',
      financial_year: '2022-23',
      unit: 'crores',
      revenue: 6.38,
      profit: 0.54,
    });

    expect(normalized.originalUnit).toBe('crores');
    expect(normalized.originalRevenue).toBe(6.38);
    expect(normalized.originalProfit).toBe(0.54);
    expect(normalized.revenueInr).toBe(63800000);
    expect(normalized.profitInr).toBe(5400000);
    expect(normalized.revenueLakhs).toBe(638);
    expect(normalized.hasNormalizationError).toBe(false);
  });

  it('flags unsupported units or invalid numbers safely', () => {
    const badUnit = normalizeFinancialRecord({
      id: 'X1',
      form: 'Accounts',
      unit: 'millions',
      revenue: 10,
      profit: 1,
    });
    expect(badUnit.revenueInr).toBeNull();
    expect(badUnit.hasNormalizationError).toBe(true);
  });
});
