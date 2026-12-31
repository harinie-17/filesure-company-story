import { FILINGS_DATASET_URL, FILING_FORMS, SUPPORTED_FORMS } from '@/constants/dataset';

/**
 * Validates the raw dataset structure without modifying or fabricating any values.
 * @param {unknown} raw
 * @returns {{
 *   isValid: boolean,
 *   errors: string[],
 *   warnings: string[],
 *   recordCount: number
 * }}
 */
export function validateFilingsDataset(raw) {
  const errors = [];
  const warnings = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      isValid: false,
      errors: ['Dataset must be a JSON object.'],
      warnings,
      recordCount: 0,
    };
  }

  if (typeof raw.company !== 'string' || raw.company.trim() === '') {
    errors.push('Missing or invalid top-level "company" string.');
  }

  if (!Array.isArray(raw.filings)) {
    errors.push('Missing or invalid top-level "filings" array.');
    return {
      isValid: false,
      errors,
      warnings,
      recordCount: 0,
    };
  }

  if (raw.filings.length === 0) {
    warnings.push('Dataset contains an empty "filings" array.');
  }

  raw.filings.forEach((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      errors.push(`Filing at index ${index} is not an object.`);
      return;
    }

    if (typeof item.id !== 'string' || item.id.trim() === '') {
      errors.push(`Filing at index ${index} is missing a valid string "id".`);
    }

    if (typeof item.form !== 'string' || item.form.trim() === '') {
      errors.push(`Filing at index ${index} (${item.id || 'unknown'}) is missing "form".`);
    } else if (!SUPPORTED_FORMS.includes(item.form)) {
      warnings.push(`Filing ${item.id} has unrecognized form type "${item.form}".`);
    }

    if (typeof item.filed !== 'string' || item.filed.trim() === '') {
      errors.push(`Filing at index ${index} (${item.id || 'unknown'}) is missing "filed" date.`);
    }

    if (item.form === FILING_FORMS.ACCOUNTS) {
      if (typeof item.revenue !== 'number' || !Number.isFinite(item.revenue)) {
        errors.push(`Accounts filing ${item.id} has invalid numeric "revenue".`);
      }
      if (typeof item.profit !== 'number' || !Number.isFinite(item.profit)) {
        errors.push(`Accounts filing ${item.id} has invalid numeric "profit".`);
      }
      if (typeof item.unit !== 'string' || item.unit.trim() === '') {
        errors.push(`Accounts filing ${item.id} is missing "unit".`);
      }
    }
  });

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    recordCount: raw.filings.length,
  };
}

/**
 * Fetches and validates the raw company filings dataset from /data/filings.json.
 * @param {AbortSignal} [signal]
 * @returns {Promise<object>}
 */
export async function fetchFilingsDataset(signal) {
  const response = await fetch(FILINGS_DATASET_URL, { signal });

  if (!response.ok) {
    throw new Error(`Failed to load filings dataset (${response.status} ${response.statusText})`);
  }

  const raw = await response.json();
  const validation = validateFilingsDataset(raw);

  if (!validation.isValid) {
    throw new Error(`Invalid filings dataset: ${validation.errors.join(' ')}`);
  }

  return raw;
}
