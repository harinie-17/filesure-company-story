import { describe, expect, it } from 'vitest';
import { RECORD_STATUS } from '@/constants/dataset';
import { deduplicateFilings } from '@/utils/filingDeduplication';
import { normalizeAllAccountUnits } from '@/utils/financialNormalization';
import { resolveRevisedFilings } from '@/utils/revisedFilings';

describe('deduplicateFilings & resolveRevisedFilings', () => {
  it('detects duplicate S1081, consolidates for calculations, and preserves source history', () => {
    const sample = [
      {
        id: 'S1081',
        form: 'Accounts',
        filed: '29/10/2019',
        financial_year: '2018-19',
        unit: 'lakhs',
        revenue: 214.7,
        profit: 18.2,
      },
      {
        id: 'S1081',
        form: 'Accounts',
        filed: '2019-10-29',
        financial_year: '2018-19',
        unit: 'lakhs',
        revenue: 214.7,
        profit: 18.2,
      },
    ];

    const { deduplicatedRecords, historyRecords, duplicateGroups } = deduplicateFilings(sample);

    expect(deduplicatedRecords).toHaveLength(1);
    expect(deduplicatedRecords[0].filedIso).toBe('2019-10-29');
    expect(deduplicatedRecords[0].isMixedDateFormat).toBe(false);
    expect(deduplicatedRecords[0].deduplicationNote).toContain('S1081');

    expect(historyRecords).toHaveLength(2);
    expect(historyRecords[0].recordStatus).toBe(RECORD_STATUS.DUPLICATE_MERGED);
    expect(historyRecords[1].recordStatus).toBe(RECORD_STATUS.ACTIVE);

    expect(duplicateGroups).toHaveLength(1);
    expect(duplicateGroups[0].id).toBe('S1081');
    expect(duplicateGroups[0].isIdenticalPayload).toBe(true);
  });

  it('selects S1171 (Revised) as primary FY 2021-22 statement and marks S1166 superseded', () => {
    const sample = [
      {
        id: 'S1166',
        form: 'Accounts',
        filed: '2022-10-27',
        financial_year: '2021-22',
        unit: 'lakhs',
        revenue: 402.9,
        profit: 31.5,
      },
      {
        id: 'S1171',
        form: 'Accounts',
        filed: '2022-12-15',
        financial_year: '2021-22',
        unit: 'lakhs',
        revenue: 412.9,
        profit: 29.8,
        note: 'Revised',
      },
    ];

    const { deduplicatedRecords } = deduplicateFilings(sample);
    const normalized = normalizeAllAccountUnits(deduplicatedRecords);
    const { primaryByFinancialYear, supersededRecords, resolvedRecords, revisionPairs } =
      resolveRevisedFilings(normalized);

    const primary = primaryByFinancialYear.get('2021-22');
    expect(primary.id).toBe('S1171');
    expect(primary.revenueInr).toBe(41290000);
    expect(primary.profitInr).toBe(2980000);
    expect(primary.isRevised).toBe(true);

    expect(supersededRecords).toHaveLength(1);
    expect(supersededRecords[0].id).toBe('S1166');
    expect(supersededRecords[0].recordStatus).toBe(RECORD_STATUS.SUPERSEDED);
    expect(supersededRecords[0].supersededById).toBe('S1171');

    expect(resolvedRecords).toHaveLength(2);
    expect(revisionPairs[0].revenueDeltaInr).toBe(1000000);
    expect(revisionPairs[0].profitDeltaInr).toBe(-170000);
  });
});
