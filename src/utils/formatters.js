import {
  ANOMALY_CODES,
  GROWTH_SUPPRESSION_REASONS,
  RECORD_STATUS,
} from '@/constants/dataset';

const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/**
 * Formats an integer INR amount using Indian numbering commas (e.g., ₹11,24,60,000).
 * @param {number | null | undefined} amountInr
 * @returns {string}
 */
export function formatInrExact(amountInr) {
  if (typeof amountInr !== 'number' || !Number.isFinite(amountInr)) {
    return 'N/A';
  }
  const absFormatted = INR_FORMATTER.format(Math.abs(Math.round(amountInr)));
  return amountInr < 0 ? `-₹${absFormatted}` : `₹${absFormatted}`;
}

/**
 * Formats an INR amount in readable Lakhs or Crores (e.g., ₹11.25 Cr or ₹96.40 L).
 * @param {number | null | undefined} amountInr
 * @param {{ preferredUnit?: 'auto' | 'lakhs' | 'crores' }} [options]
 * @returns {string}
 */
export function formatInrCompact(amountInr, { preferredUnit = 'auto' } = {}) {
  if (typeof amountInr !== 'number' || !Number.isFinite(amountInr)) {
    return 'N/A';
  }
  const abs = Math.abs(amountInr);
  const sign = amountInr < 0 ? '-' : '';

  if (preferredUnit === 'crores' || (preferredUnit === 'auto' && abs >= 10_000_000)) {
    return `${sign}₹${(abs / 10_000_000).toFixed(2)} Cr`;
  }
  if (preferredUnit === 'lakhs' || (preferredUnit === 'auto' && abs >= 100_000)) {
    return `${sign}₹${(abs / 100_000).toFixed(2)} L`;
  }
  return formatInrExact(amountInr);
}

/**
 * Formats a percentage value with optional explicit plus sign.
 * @param {number | null | undefined} pct
 * @param {{ signed?: boolean }} [options]
 * @returns {string}
 */
export function formatPercent(pct, { signed = false } = {}) {
  if (typeof pct !== 'number' || !Number.isFinite(pct)) {
    return 'N/A';
  }
  const prefix = signed && pct > 0 ? '+' : '';
  return `${prefix}${pct.toFixed(2)}%`;
}

/**
 * Formats an ISO YYYY-MM-DD date into a readable day-month-year label (e.g., 30 Oct 2025).
 * @param {string | null | undefined} isoDate
 * @returns {string}
 */
export function formatIsoDateReadable(isoDate) {
  if (typeof isoDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return isoDate || 'Unknown date';
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const monthLabel = MONTH_SHORT[m - 1] || '';
  return `${String(d).padStart(2, '0')} ${monthLabel} ${y}`;
}

/**
 * Translates growth suppression codes into clear explanations for CAs/investors.
 * @param {string | null} reason
 * @param {string} [movementType]
 * @param {number | null} [deltaInr]
 * @returns {string}
 */
export function describeSuppressedGrowth(reason, movementType, deltaInr) {
  if (reason === GROWTH_SUPPRESSION_REASONS.FIRST_PERIOD) {
    return 'Base period (no prior year)';
  }
  if (reason === GROWTH_SUPPRESSION_REASONS.MISSING_PRIOR_YEAR) {
    return 'Suppressed (FY 2020-21 missing)';
  }
  if (reason === GROWTH_SUPPRESSION_REASONS.SIGN_CHANGE) {
    const absDelta = deltaInr !== null ? formatInrCompact(Math.abs(deltaInr)) : null;
    if (movementType === 'turned_profitable') {
      return absDelta ? `Turned profitable (+${absDelta} swing)` : 'Turned profitable';
    }
    if (movementType === 'turned_to_loss') {
      return absDelta ? `Turned to loss (-${absDelta} swing)` : 'Turned to loss';
    }
    return 'Suppressed (sign change)';
  }
  return 'Not applicable';
}

/**
 * Derives accurate filing status badge label, semantic tone, and explanation
 * exclusively from processed record metadata and detected anomalies.
 *
 * Distinguishes: Active, Duplicate, Superseded, and Requires Review.
 *
 * @param {object} record
 * @param {object[]} [anomalies]
 * @returns {{ label: string, tone: 'success' | 'warning' | 'danger' | 'neutral' | 'info', detail: string | null }}
 */
export function describeRecordStatus(record, anomalies = []) {
  if (record.recordStatus === RECORD_STATUS.DUPLICATE_MERGED) {
    return {
      label: 'Duplicate',
      tone: 'warning',
      detail: `Merged duplicate of ${record.id} (raw date: ${record.filedRaw})`,
    };
  }

  if (record.recordStatus === RECORD_STATUS.SUPERSEDED) {
    return {
      label: record.supersededById ? `Superseded by ${record.supersededById}` : 'Superseded',
      tone: 'neutral',
      detail: record.supersededById
        ? `Replaced in primary financials by ${record.supersededById}`
        : 'Replaced by revised statement',
    };
  }

  if (Array.isArray(anomalies) && anomalies.length > 0) {
    const loanConflict = anomalies.find(
      (a) =>
        a.code === ANOMALY_CODES.LOAN_CHRONOLOGY_INVERSION &&
        Array.isArray(a.recordIds) &&
        a.recordIds.includes(record.id)
    );
    if (loanConflict) {
      return {
        label: 'Requires Review',
        tone: 'danger',
        detail: 'Unresolved loan chronology conflict (S1190 predates S1102)',
      };
    }

    const unitSuspect = anomalies.find(
      (a) =>
        a.code === ANOMALY_CODES.SUSPECTED_UNIT_SCALE_ERROR &&
        a.actualValues?.currentFilingId === record.id
    );
    if (unitSuspect) {
      return {
        label: 'Requires Review',
        tone: 'warning',
        detail: `Unit warning: reported "${record.originalUnit}" may be misscaled`,
      };
    }
  }

  if (record.isRevised) {
    return {
      label: 'Active',
      tone: 'success',
      detail: record.supersedesIds?.length
        ? `Revised primary statement (supersedes ${record.supersedesIds.join(', ')})`
        : 'Revised primary statement',
    };
  }

  if (Array.isArray(record.mergedDuplicateIndices) && record.mergedDuplicateIndices.length > 0) {
    return {
      label: 'Active',
      tone: 'success',
      detail: `Canonical record (${record.mergedDuplicateIndices.length} duplicate row merged)`,
    };
  }

  return {
    label: 'Active',
    tone: 'success',
    detail: null,
  };
}
