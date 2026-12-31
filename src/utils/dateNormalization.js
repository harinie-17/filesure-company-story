import { DATE_FORMATS } from '@/constants/dataset';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DMY_SLASH_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const FY_RE = /^(\d{4})-(\d{2})$/;

/**
 * Validates that a year/month/day triple represents a real Gregorian calendar date.
 * @param {number} year
 * @param {number} month 1-12
 * @param {number} day 1-31
 * @returns {boolean}
 */
function isValidCalendarDate(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Normalizes a filing date string into ISO YYYY-MM-DD without modifying the raw value.
 * Supports YYYY-MM-DD and DD/MM/YYYY.
 * @param {unknown} rawDate
 * @returns {{
 *   rawDate: unknown,
 *   isoDate: string | null,
 *   format: string,
 *   isMixedFormat: boolean,
 *   isValid: boolean,
 *   timestampMs: number | null,
 *   error: string | null
 * }}
 */
export function normalizeFilingDate(rawDate) {
  if (typeof rawDate !== 'string' || rawDate.trim() === '') {
    return {
      rawDate,
      isoDate: null,
      format: DATE_FORMATS.UNKNOWN,
      isMixedFormat: false,
      isValid: false,
      timestampMs: null,
      error: 'Date is missing or not a non-empty string',
    };
  }

  const trimmed = rawDate.trim();
  const isoMatch = ISO_DATE_RE.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return {
        rawDate,
        isoDate: null,
        format: DATE_FORMATS.ISO,
        isMixedFormat: false,
        isValid: false,
        timestampMs: null,
        error: `Invalid calendar date: ${trimmed}`,
      };
    }
    return {
      rawDate,
      isoDate: trimmed,
      format: DATE_FORMATS.ISO,
      isMixedFormat: false,
      isValid: true,
      timestampMs: Date.UTC(year, month - 1, day),
      error: null,
    };
  }

  const dmyMatch = DMY_SLASH_RE.exec(trimmed);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return {
        rawDate,
        isoDate: null,
        format: DATE_FORMATS.DMY_SLASH,
        isMixedFormat: true,
        isValid: false,
        timestampMs: null,
        error: `Invalid calendar date: ${trimmed}`,
      };
    }
    const isoDate = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return {
      rawDate,
      isoDate,
      format: DATE_FORMATS.DMY_SLASH,
      isMixedFormat: true,
      isValid: true,
      timestampMs: Date.UTC(year, month - 1, day),
      error: null,
    };
  }

  return {
    rawDate,
    isoDate: null,
    format: DATE_FORMATS.UNKNOWN,
    isMixedFormat: true,
    isValid: false,
    timestampMs: null,
    error: `Unsupported date format: ${trimmed}`,
  };
}

/**
 * Parses an Indian financial year string ("YYYY-YY") into its start and end years.
 * @param {unknown} fy
 * @returns {{ fy: string, startYear: number, endYear: number } | null}
 */
export function parseFinancialYear(fy) {
  if (typeof fy !== 'string') return null;
  const match = FY_RE.exec(fy.trim());
  if (!match) return null;
  const startYear = Number(match[1]);
  const endTwoDigits = Number(match[2]);
  const expectedEndTwoDigits = (startYear + 1) % 100;
  if (endTwoDigits !== expectedEndTwoDigits) {
    return null;
  }
  return {
    fy: fy.trim(),
    startYear,
    endYear: startYear + 1,
  };
}

/**
 * Generates an inclusive, continuous sequence of "YYYY-YY" strings between min and max FYs.
 * @param {string[]} financialYears
 * @returns {string[]}
 */
export function buildFinancialYearSpine(financialYears) {
  const parsed = financialYears
    .map(parseFinancialYear)
    .filter(Boolean)
    .sort((a, b) => a.startYear - b.startYear);

  if (parsed.length === 0) return [];

  const minStart = parsed[0].startYear;
  const maxStart = parsed[parsed.length - 1].startYear;
  const spine = [];

  for (let yr = minStart; yr <= maxStart; yr += 1) {
    const endSuffix = String((yr + 1) % 100).padStart(2, '0');
    spine.push(`${yr}-${endSuffix}`);
  }

  return spine;
}

/**
 * Computes whole-day difference (dateB - dateA) in UTC days between two ISO dates.
 * @param {string} isoA
 * @param {string} isoB
 * @returns {number | null}
 */
export function diffDaysBetweenIsoDates(isoA, isoB) {
  const normA = normalizeFilingDate(isoA);
  const normB = normalizeFilingDate(isoB);
  if (!normA.isValid || !normB.isValid) return null;
  return Math.round((normB.timestampMs - normA.timestampMs) / (1000 * 60 * 60 * 24));
}
