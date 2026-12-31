import { validateFilingsDataset } from '@/services/filingsService';
import { deduplicateFilings } from '@/utils/filingDeduplication';
import { normalizeAllAccountUnits } from '@/utils/financialNormalization';
import { resolveRevisedFilings } from '@/utils/revisedFilings';
import {
  buildFinancialSeries,
  buildS1239WhatIfComparison,
} from '@/utils/financialCalculations';
import { detectAnomalies } from '@/utils/anomalyDetection';
import {
  buildDebtSummary,
  buildGovernanceSummary,
  generateCompanyTimeline,
} from '@/utils/timelineGenerator';

/**
 * Executes the end-to-end pure data intelligence pipeline on a raw filings dataset.
 * Keeps business logic completely decoupled from React UI and never mutates input JSON.
 *
 * @param {object} rawDataset
 * @returns {object}
 */
export function buildCompanyStory(rawDataset) {
  const validation = validateFilingsDataset(rawDataset);
  if (!validation.isValid) {
    return {
      isValid: false,
      validation,
      company: rawDataset?.company ?? null,
      note: rawDataset?.note ?? null,
      rawCount: Array.isArray(rawDataset?.filings) ? rawDataset.filings.length : 0,
      uniqueCount: 0,
      filingHistory: [],
      deduplicatedFilings: [],
      duplicateGroups: [],
      revisionPairs: [],
      financialSeries: [],
      s1239WhatIf: buildS1239WhatIfComparison([]),
      timeline: [],
      anomalies: [],
      governance: null,
      debt: null,
    };
  }

  const { deduplicatedRecords, historyRecords, duplicateGroups } = deduplicateFilings(
    rawDataset.filings
  );

  const normalizedDeduplicated = normalizeAllAccountUnits(deduplicatedRecords);
  const normalizedHistory = normalizeAllAccountUnits(historyRecords);

  const { primaryByFinancialYear, resolvedRecords, revisionPairs } =
    resolveRevisedFilings(normalizedDeduplicated);

  // Sync superseded/revised flags back onto full filing history without dropping merged duplicates
  const resolvedBySourceIndex = new Map(resolvedRecords.map((r) => [r.sourceIndex, r]));
  const enrichedHistory = normalizedHistory.map(
    (item) => resolvedBySourceIndex.get(item.sourceIndex) ?? item
  );

  const financialSeries = buildFinancialSeries(primaryByFinancialYear, resolvedRecords);
  const s1239WhatIf = buildS1239WhatIfComparison(financialSeries);

  const anomalies = detectAnomalies({
    historyRecords: enrichedHistory,
    deduplicatedRecords: resolvedRecords,
    duplicateGroups,
    revisionPairs,
    financialSeries,
  });

  const timeline = generateCompanyTimeline(enrichedHistory, {
    includeSuperseded: true,
    includeDuplicateMerged: false,
  });

  const governance = buildGovernanceSummary(timeline);
  const debt = buildDebtSummary(timeline);

  return {
    isValid: true,
    validation,
    company: rawDataset.company,
    note: rawDataset.note ?? null,
    rawCount: rawDataset.filings.length,
    uniqueCount: resolvedRecords.length,
    filingHistory: enrichedHistory,
    deduplicatedFilings: resolvedRecords,
    duplicateGroups,
    revisionPairs,
    financialSeries,
    s1239WhatIf,
    timeline,
    anomalies,
    governance,
    debt,
  };
}
