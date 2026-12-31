import { describe, expect, it } from 'vitest';
import { DATE_FORMATS } from '@/constants/dataset';
import {
  buildFinancialYearSpine,
  diffDaysBetweenIsoDates,
  normalizeFilingDate,
  parseFinancialYear,
} from '@/utils/dateNormalization';

describe('dateNormalization', () => {
  it('accepts valid ISO YYYY-MM-DD dates', () => {
    const res = normalizeFilingDate('2019-10-29');
    expect(res.isValid).toBe(true);
    expect(res.isoDate).toBe('2019-10-29');
    expect(res.format).toBe(DATE_FORMATS.ISO);
    expect(res.isMixedFormat).toBe(false);
  });

  it('normalizes DD/MM/YYYY dates to ISO YYYY-MM-DD and flags mixed format', () => {
    const res = normalizeFilingDate('29/10/2019');
    expect(res.isValid).toBe(true);
    expect(res.isoDate).toBe('2019-10-29');
    expect(res.format).toBe(DATE_FORMATS.DMY_SLASH);
    expect(res.isMixedFormat).toBe(true);
  });

  it('rejects invalid calendar dates and non-date inputs', () => {
    expect(normalizeFilingDate('2019-02-30').isValid).toBe(false);
    expect(normalizeFilingDate('31/04/2020').isValid).toBe(false);
    expect(normalizeFilingDate('').isValid).toBe(false);
    expect(normalizeFilingDate(null).isValid).toBe(false);
  });

  it('parses Indian financial years and builds continuous FY spines', () => {
    expect(parseFinancialYear('2016-17')).toEqual({
      fy: '2016-17',
      startYear: 2016,
      endYear: 2017,
    });
    expect(parseFinancialYear('2016-18')).toBeNull();

    const spine = buildFinancialYearSpine(['2016-17', '2019-20', '2021-22']);
    expect(spine).toEqual([
      '2016-17',
      '2017-18',
      '2018-19',
      '2019-20',
      '2020-21',
      '2021-22',
    ]);
  });

  it('computes exact signed day differences between ISO dates', () => {
    expect(diffDaysBetweenIsoDates('2020-01-20', '2019-06-30')).toBe(-204);
    expect(diffDaysBetweenIsoDates('2022-10-27', '2022-12-15')).toBe(49);
  });
});
