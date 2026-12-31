import { RECORD_STATUS } from '@/constants/dataset';
import { normalizeFilingDate } from '@/utils/dateNormalization';

/**
 * Creates a canonical payload signature (excluding formatting differences in `filed`)
 * to determine whether records with the same `id` contain identical substantive data.
 * @param {object} record
 * @param {string | null} isoDate
 * @returns {string}
 */
function buildRecordSignature(record, isoDate) {
  const normalized = {};
  const keys = Object.keys(record).sort();
  for (const key of keys) {
    normalized[key] = key === 'filed' ? isoDate : record[key];
  }
  return JSON.stringify(normalized);
}

/**
 * Detects duplicate filing IDs, consolidates identical duplicates for calculations,
 * and preserves every original source record for audit/filing history.
 *
 * @param {object[]} rawFilings
 * @returns {{
 *   deduplicatedRecords: object[],
 *   historyRecords: object[],
 *   duplicateGroups: Array<{
 *     id: string,
 *     count: number,
 *     isIdenticalPayload: boolean,
 *     canonicalSourceIndex: number,
 *     mergedSourceIndices: number[],
 *     reason: string,
 *     records: object[]
 *   }>
 * }}
 */
export function deduplicateFilings(rawFilings) {
  if (!Array.isArray(rawFilings) || rawFilings.length === 0) {
    return {
      deduplicatedRecords: [],
      historyRecords: [],
      duplicateGroups: [],
    };
  }

  const annotated = rawFilings.map((record, sourceIndex) => {
    const dateInfo = normalizeFilingDate(record.filed);
    return {
      ...record,
      sourceIndex,
      filedRaw: record.filed,
      filedIso: dateInfo.isoDate,
      dateFormat: dateInfo.format,
      isMixedDateFormat: dateInfo.isMixedFormat,
      isValidDate: dateInfo.isValid,
      dateError: dateInfo.error,
      _signature: buildRecordSignature(record, dateInfo.isoDate),
    };
  });

  const groupsById = new Map();
  for (const item of annotated) {
    const key = item.id ?? `__missing_id_${item.sourceIndex}`;
    if (!groupsById.has(key)) {
      groupsById.set(key, []);
    }
    groupsById.get(key).push(item);
  }

  const deduplicatedRecords = [];
  const historyRecords = [];
  const duplicateGroups = [];

  for (const [id, group] of groupsById.entries()) {
    if (group.length === 1) {
      const single = { ...group[0] };
      delete single._signature;
      single.recordStatus = RECORD_STATUS.ACTIVE;
      single.deduplicationNote = null;
      deduplicatedRecords.push(single);
      historyRecords.push(single);
      continue;
    }

    const signatures = new Set(group.map((g) => g._signature));
    const isIdenticalPayload = signatures.size === 1;

    // Prefer ISO-formatted record as canonical when payloads match; otherwise keep first valid record.
    const sortedCandidates = [...group].sort((a, b) => {
      const aIsoScore = !a.isMixedDateFormat && a.isValidDate ? 1 : 0;
      const bIsoScore = !b.isMixedDateFormat && b.isValidDate ? 1 : 0;
      if (aIsoScore !== bIsoScore) return bIsoScore - aIsoScore;
      return a.sourceIndex - b.sourceIndex;
    });

    const canonical = sortedCandidates[0];
    const mergedIndices = [];

    const reason = isIdenticalPayload
      ? `Duplicate filing ID "${id}" detected (${group.length} records). Substantive values and normalized date (${canonical.filedIso ?? canonical.filedRaw}) are identical; consolidated for calculations (preferring ISO date format) while preserving all source rows in filing history.`
      : `Duplicate filing ID "${id}" detected (${group.length} records) with differing payloads; retained canonical index ${canonical.sourceIndex} for calculations and preserved all rows in filing history.`;

    for (const entry of group) {
      const cleanEntry = { ...entry };
      delete cleanEntry._signature;

      if (entry.sourceIndex === canonical.sourceIndex) {
        cleanEntry.recordStatus = RECORD_STATUS.ACTIVE;
        cleanEntry.deduplicationNote = reason;
        cleanEntry.mergedDuplicateIndices = group
          .filter((g) => g.sourceIndex !== canonical.sourceIndex)
          .map((g) => g.sourceIndex);
        deduplicatedRecords.push(cleanEntry);
        historyRecords.push(cleanEntry);
      } else {
        mergedIndices.push(entry.sourceIndex);
        cleanEntry.recordStatus = RECORD_STATUS.DUPLICATE_MERGED;
        cleanEntry.duplicateOfId = id;
        cleanEntry.canonicalSourceIndex = canonical.sourceIndex;
        cleanEntry.deduplicationNote = reason;
        historyRecords.push(cleanEntry);
      }
    }

    duplicateGroups.push({
      id,
      count: group.length,
      isIdenticalPayload,
      canonicalSourceIndex: canonical.sourceIndex,
      mergedSourceIndices: mergedIndices,
      reason,
      records: group.map(({ _signature, ...rest }) => rest),
    });
  }

  historyRecords.sort((a, b) => a.sourceIndex - b.sourceIndex);
  deduplicatedRecords.sort((a, b) => a.sourceIndex - b.sourceIndex);

  return {
    deduplicatedRecords,
    historyRecords,
    duplicateGroups,
  };
}
