import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ANOMALY_CODES } from '@/constants/dataset';
import { buildCompanyStory } from '@/services/companyStoryService';
import { validateFilingsDataset } from '@/services/filingsService';

const filingsPath = path.resolve(process.cwd(), 'public/data/filings.json');
const actualDataset = JSON.parse(fs.readFileSync(filingsPath, 'utf8'));

describe('companyStoryService integration & edge cases', () => {
  it('processes the real public/data/filings.json accurately without mutating source values', () => {
    const story = buildCompanyStory(actualDataset);

    expect(story.isValid).toBe(true);
    expect(story.company).toBe('Tarangini Packaging Private Limited');
    expect(story.rawCount).toBe(19);
    expect(story.uniqueCount).toBe(18);
    expect(story.filingHistory).toHaveLength(19);
    expect(story.financialSeries).toHaveLength(9); // 2016-17 through 2024-25 inclusive of missing 2020-21

    // Loan chronology conflict preserved & unresolved
    expect(story.debt.hasUnresolvedConflicts).toBe(true);
    expect(story.debt.facilities[0].registeredId).toBe('S1102');
    expect(story.debt.facilities[0].registeredDate).toBe('2020-01-20');
    expect(story.debt.facilities[0].repaidId).toBe('S1190');
    expect(story.debt.facilities[0].repaidDate).toBe('2019-06-30');
    expect(story.debt.facilities[0].daysDifference).toBe(-204);

    // Anomaly coverage
    const codes = story.anomalies.map((a) => a.code);
    expect(codes).toContain(ANOMALY_CODES.DUPLICATE_FILING_ID);
    expect(codes).toContain(ANOMALY_CODES.MIXED_DATE_FORMAT);
    expect(codes).toContain(ANOMALY_CODES.INCONSISTENT_FINANCIAL_UNITS);
    expect(codes).toContain(ANOMALY_CODES.REVISED_FILING_PRESENT);
    expect(codes).toContain(ANOMALY_CODES.MISSING_FINANCIAL_YEAR);
    expect(codes).toContain(ANOMALY_CODES.SUSPECTED_UNIT_SCALE_ERROR);
    expect(codes).toContain(ANOMALY_CODES.LOAN_CHRONOLOGY_INVERSION);
    expect(codes).toContain(ANOMALY_CODES.SPARSE_ANNUAL_RETURN_COVERAGE);

    // Timeline sorted chronologically across all 8 form types, preserving IDs & null FY distinction
    for (let i = 1; i < story.timeline.length; i += 1) {
      expect(story.timeline[i].filedDate >= story.timeline[i - 1].filedDate).toBe(true);
    }
    const s1190Event = story.timeline.find((e) => e.id === 'S1190');
    expect(s1190Event.filedDate).toBe('2019-06-30');
    expect(s1190Event.hasFinancialYear).toBe(false);
    expect(s1190Event.financialYear).toBeNull();
  });

  it('handles empty and invalid datasets safely without throwing', () => {
    expect(validateFilingsDataset(null).isValid).toBe(false);
    expect(validateFilingsDataset({}).isValid).toBe(false);
    expect(validateFilingsDataset({ company: '', filings: [] }).isValid).toBe(false);

    const emptyValid = buildCompanyStory({
      company: 'Empty Test Co',
      filings: [],
    });
    expect(emptyValid.isValid).toBe(true);
    expect(emptyValid.validation.warnings).toHaveLength(1);
    expect(emptyValid.financialSeries).toEqual([]);
    expect(emptyValid.timeline).toEqual([]);

    const malformedAccounts = buildCompanyStory({
      company: 'Malformed Co',
      filings: [{ id: 'A1', form: 'Accounts', filed: '2024-01-01', revenue: 'bad', profit: 10 }],
    });
    expect(malformedAccounts.isValid).toBe(false);
    expect(malformedAccounts.validation.errors.length).toBeGreaterThan(0);
  });
});
