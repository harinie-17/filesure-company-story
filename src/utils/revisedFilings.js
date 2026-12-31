import { FILING_FORMS, RECORD_STATUS } from '@/constants/dataset';

function isExplicitlyRevised(record) {
  return typeof record.note === 'string' && record.note.trim().toLowerCase() === 'revised';
}

/**
 * Resolves original vs. revised Accounts filings per financial year.
 * Selection precedence:
 * 1. Explicit `note: "Revised"` marker
 * 2. Latest normalized `filed` ISO date
 * 3. Later source array index
 *
 * Preserves all records (marking superseded filings with metadata rather than deleting them).
 *
 * @param {object[]} normalizedRecords
 * @returns {{
 *   primaryByFinancialYear: Map<string, object>,
 *   supersededRecords: object[],
 *   resolvedRecords: object[],
 *   revisionPairs: Array<{
 *     financialYear: string,
 *     primaryId: string,
 *     supersededId: string,
 *     revenueDeltaInr: number | null,
 *     profitDeltaInr: number | null,
 *     selectionReason: string
 *   }>
 * }}
 */
export function resolveRevisedFilings(normalizedRecords) {
  const accountsByFy = new Map();

  for (const record of normalizedRecords) {
    if (record.form !== FILING_FORMS.ACCOUNTS || !record.financial_year) {
      continue;
    }
    if (!accountsByFy.has(record.financial_year)) {
      accountsByFy.set(record.financial_year, []);
    }
    accountsByFy.get(record.financial_year).push(record);
  }

  const primaryByFinancialYear = new Map();
  const supersededBySourceIndex = new Map();
  const primaryAnnotationBySourceIndex = new Map();
  const supersededRecords = [];
  const revisionPairs = [];

  for (const [fy, candidates] of accountsByFy.entries()) {
    if (candidates.length === 1) {
      const only = {
        ...candidates[0],
        isPrimaryForYear: true,
        isRevised: isExplicitlyRevised(candidates[0]),
        supersedesIds: [],
      };
      primaryByFinancialYear.set(fy, only);
      primaryAnnotationBySourceIndex.set(only.sourceIndex, only);
      continue;
    }

    const sorted = [...candidates].sort((a, b) => {
      const revDiff = (isExplicitlyRevised(b) ? 1 : 0) - (isExplicitlyRevised(a) ? 1 : 0);
      if (revDiff !== 0) return revDiff;

      const dateA = a.filedIso ?? '';
      const dateB = b.filedIso ?? '';
      if (dateA !== dateB) return dateB.localeCompare(dateA);

      return b.sourceIndex - a.sourceIndex;
    });

    const chosen = sorted[0];
    const others = sorted.slice(1);
    const reason = isExplicitlyRevised(chosen)
      ? `Selected ${chosen.id} (filed ${chosen.filedIso ?? chosen.filedRaw}) as primary FY ${fy} statement because it carries note "${chosen.note}" and supersedes ${others.map((o) => o.id).join(', ')}.`
      : `Selected ${chosen.id} (filed ${chosen.filedIso ?? chosen.filedRaw}) as primary FY ${fy} statement by latest filing date.`;

    const primaryAnnotated = {
      ...chosen,
      recordStatus: RECORD_STATUS.ACTIVE,
      isPrimaryForYear: true,
      isRevised: isExplicitlyRevised(chosen),
      supersedesIds: others.map((o) => o.id),
      selectionReason: reason,
    };
    primaryByFinancialYear.set(fy, primaryAnnotated);
    primaryAnnotationBySourceIndex.set(chosen.sourceIndex, primaryAnnotated);

    for (const sup of others) {
      const supAnnotated = {
        ...sup,
        recordStatus: RECORD_STATUS.SUPERSEDED,
        isPrimaryForYear: false,
        supersededById: chosen.id,
        selectionReason: reason,
      };
      supersededRecords.push(supAnnotated);
      supersededBySourceIndex.set(sup.sourceIndex, supAnnotated);

      const revenueDeltaInr =
        chosen.revenueInr !== null && sup.revenueInr !== null
          ? chosen.revenueInr - sup.revenueInr
          : null;
      const profitDeltaInr =
        chosen.profitInr !== null && sup.profitInr !== null
          ? chosen.profitInr - sup.profitInr
          : null;

      revisionPairs.push({
        financialYear: fy,
        primaryId: chosen.id,
        supersededId: sup.id,
        primaryFiled: chosen.filedIso ?? chosen.filedRaw,
        supersededFiled: sup.filedIso ?? sup.filedRaw,
        revenueDeltaInr,
        profitDeltaInr,
        selectionReason: reason,
      });
    }
  }

  const resolvedRecords = normalizedRecords.map((record) => {
    if (primaryAnnotationBySourceIndex.has(record.sourceIndex)) {
      return primaryAnnotationBySourceIndex.get(record.sourceIndex);
    }
    if (supersededBySourceIndex.has(record.sourceIndex)) {
      return supersededBySourceIndex.get(record.sourceIndex);
    }
    return record;
  });

  return {
    primaryByFinancialYear,
    supersededRecords,
    resolvedRecords,
    revisionPairs,
  };
}
