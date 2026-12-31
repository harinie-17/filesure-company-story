import { describe, expect, it } from 'vitest';
import {
  ANOMALY_CODES,
  GROWTH_SUPPRESSION_REASONS,
  RECORD_STATUS,
} from '@/constants/dataset';
import {
  describeRecordStatus,
  describeSuppressedGrowth,
  formatInrCompact,
  formatInrExact,
  formatIsoDateReadable,
  formatPercent,
} from '@/utils/formatters';

describe('formatters', () => {
  it('formats exact INR values with Indian grouping and negative signs', () => {
    expect(formatInrExact(112460000)).toBe('₹11,24,60,000');
    expect(formatInrExact(-310000)).toBe('-₹3,10,000');
    expect(formatInrExact(null)).toBe('N/A');
  });

  it('formats compact INR values in Lakhs and Crores', () => {
    expect(formatInrCompact(112460000)).toBe('₹11.25 Cr');
    expect(formatInrCompact(9640000)).toBe('₹96.40 L');
    expect(formatInrCompact(112460000, { preferredUnit: 'lakhs' })).toBe('₹1124.60 L');
    expect(formatInrCompact(-2260000)).toBe('-₹22.60 L');
  });

  it('formats percentages and readable ISO dates', () => {
    expect(formatPercent(9.1, { signed: true })).toBe('+9.10%');
    expect(formatPercent(-16.85)).toBe('-16.85%');
    expect(formatIsoDateReadable('2016-07-11')).toBe('11 Jul 2016');
  });

  it('describes suppressed growth and processing-derived record statuses accurately', () => {
    expect(describeSuppressedGrowth(GROWTH_SUPPRESSION_REASONS.MISSING_PRIOR_YEAR)).toContain(
      'FY 2020-21 missing'
    );
    expect(
      describeSuppressedGrowth(GROWTH_SUPPRESSION_REASONS.SIGN_CHANGE, 'turned_profitable', 720000)
    ).toContain('Turned profitable');

    expect(
      describeRecordStatus({ recordStatus: RECORD_STATUS.SUPERSEDED, supersededById: 'S1171' }).label
    ).toBe('Superseded by S1171');

    expect(
      describeRecordStatus({
        id: 'S1081',
        recordStatus: RECORD_STATUS.DUPLICATE_MERGED,
        filedRaw: '29/10/2019',
      }).label
    ).toBe('Duplicate');

    const mockAnomalies = [
      {
        code: ANOMALY_CODES.SUSPECTED_UNIT_SCALE_ERROR,
        actualValues: { currentFilingId: 'S1239' },
      },
      {
        code: ANOMALY_CODES.LOAN_CHRONOLOGY_INVERSION,
        recordIds: ['S1102', 'S1190'],
      },
    ];

    const s1239Status = describeRecordStatus(
      { id: 'S1239', recordStatus: RECORD_STATUS.ACTIVE, originalUnit: 'lakhs' },
      mockAnomalies
    );
    expect(s1239Status.label).toBe('Requires Review');
    expect(s1239Status.detail).toContain('lakhs');

    const s1190Status = describeRecordStatus(
      { id: 'S1190', recordStatus: RECORD_STATUS.ACTIVE },
      mockAnomalies
    );
    expect(s1190Status.label).toBe('Requires Review');
    expect(s1190Status.detail).toContain('chronology');
  });
});
