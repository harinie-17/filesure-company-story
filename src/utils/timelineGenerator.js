import { FILING_FORMS } from '@/constants/dataset';
import { diffDaysBetweenIsoDates } from '@/utils/dateNormalization';

/**
 * Produces a concise factual description for any supported filing form.
 * @param {object} record
 * @returns {string}
 */
function describeFilingEvent(record) {
  switch (record.form) {
    case FILING_FORMS.INCORPORATION:
      return `Company incorporated with capital ${record.capital_inr} INR and directors ${(record.directors || []).join(', ')}`;
    case FILING_FORMS.ACCOUNTS:
      return `Financial statements for FY ${record.financial_year} (${record.originalRevenue} ${record.originalUnit} revenue, ${record.originalProfit} ${record.originalUnit} profit)${record.isRevised ? ' [Revised]' : ''}`;
    case FILING_FORMS.ANNUAL_RETURN:
      return `Annual return for FY ${record.financial_year} reporting ${record.shareholders} shareholders`;
    case FILING_FORMS.SHARE_ALLOTMENT:
      return `Allotted ${record.shares} shares raising ${record.raised_inr} INR`;
    case FILING_FORMS.LOAN_REGISTERED:
      return `Loan registered with ${record.lender} for ${record.amount_inr} INR`;
    case FILING_FORMS.LOAN_REPAID:
      return `Loan repaid to ${record.lender} for ${record.amount_inr} INR`;
    case FILING_FORMS.DIRECTOR_LEFT:
      return `Director stepped down: ${record.name}`;
    case FILING_FORMS.DIRECTOR_JOINED:
      return `Director appointed: ${record.name}`;
    default:
      return `${record.form} filing (${record.id})`;
  }
}

/**
 * Generates a chronologically sorted company timeline from normalized records,
 * preserving actual filing IDs, distinguishing filing date from financial year,
 * and supporting all 8 filing types.
 *
 * @param {object[]} records
 * @param {{ includeSuperseded?: boolean, includeDuplicateMerged?: boolean }} [options]
 * @returns {object[]}
 */
export function generateCompanyTimeline(
  records,
  { includeSuperseded = true, includeDuplicateMerged = false } = {}
) {
  const filtered = records.filter((r) => {
    if (!includeDuplicateMerged && r.recordStatus === 'duplicate_merged') return false;
    if (!includeSuperseded && r.recordStatus === 'superseded') return false;
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const dateA = a.filedIso ?? '9999-99-99';
    const dateB = b.filedIso ?? '9999-99-99';
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    return a.sourceIndex - b.sourceIndex;
  });

  return sorted.map((record) => ({
    id: record.id,
    sourceIndex: record.sourceIndex,
    form: record.form,
    filedDate: record.filedIso,
    filedDateRaw: record.filedRaw,
    isMixedDateFormat: Boolean(record.isMixedDateFormat),
    financialYear: record.financial_year ?? null,
    hasFinancialYear: record.financial_year !== null && record.financial_year !== undefined,
    recordStatus: record.recordStatus,
    isPrimaryForYear: record.isPrimaryForYear ?? null,
    isRevised: Boolean(record.isRevised),
    supersededById: record.supersededById ?? null,
    summary: describeFilingEvent(record),
    payload: record,
  }));
}

/**
 * Builds governance & capital structure summary from normalized timeline records.
 * @param {object[]} timeline
 * @returns {object}
 */
export function buildGovernanceSummary(timeline) {
  const directorsActive = new Set();
  const directorEvents = [];
  const shareholderSnapshots = [];
  let initialCapitalInr = null;
  let shareAllotmentTotalRaisedInr = 0;
  let sharesAllotted = 0;

  for (const event of timeline) {
    const r = event.payload;
    if (r.form === FILING_FORMS.INCORPORATION) {
      initialCapitalInr = r.capital_inr ?? null;
      for (const d of r.directors || []) {
        directorsActive.add(d);
      }
      directorEvents.push({ id: r.id, date: event.filedDate, type: 'initial', directors: r.directors || [] });
    } else if (r.form === FILING_FORMS.DIRECTOR_LEFT) {
      directorsActive.delete(r.name);
      directorEvents.push({ id: r.id, date: event.filedDate, type: 'left', name: r.name });
    } else if (r.form === FILING_FORMS.DIRECTOR_JOINED) {
      directorsActive.add(r.name);
      directorEvents.push({ id: r.id, date: event.filedDate, type: 'joined', name: r.name });
    } else if (r.form === FILING_FORMS.ANNUAL_RETURN) {
      shareholderSnapshots.push({
        id: r.id,
        financialYear: r.financial_year,
        filedDate: event.filedDate,
        shareholders: r.shareholders,
      });
    } else if (r.form === FILING_FORMS.SHARE_ALLOTMENT) {
      shareAllotmentTotalRaisedInr += r.raised_inr ?? 0;
      sharesAllotted += r.shares ?? 0;
    }
  }

  return {
    initialCapitalInr,
    shareAllotmentTotalRaisedInr,
    sharesAllotted,
    currentDirectors: [...directorsActive],
    directorEvents,
    shareholderSnapshots,
  };
}

/**
 * Builds debt summary preserving any unresolved chronology conflict between registration and repayment.
 * @param {object[]} timeline
 * @returns {object}
 */
export function buildDebtSummary(timeline) {
  const registrations = timeline.filter((e) => e.form === FILING_FORMS.LOAN_REGISTERED);
  const repayments = timeline.filter((e) => e.form === FILING_FORMS.LOAN_REPAID);

  const facilities = registrations.map((reg) => {
    const match = repayments.find(
      (rep) =>
        rep.payload.lender === reg.payload.lender &&
        rep.payload.amount_inr === reg.payload.amount_inr
    );

    if (!match) {
      return {
        lender: reg.payload.lender,
        amountInr: reg.payload.amount_inr,
        registeredId: reg.id,
        registeredDate: reg.filedDate,
        repaidId: null,
        repaidDate: null,
        hasChronologyConflict: false,
        status: 'registered_open',
      };
    }

    const daysDiff = diffDaysBetweenIsoDates(reg.filedDate, match.filedDate);
    const hasConflict = daysDiff !== null && daysDiff < 0;

    return {
      lender: reg.payload.lender,
      amountInr: reg.payload.amount_inr,
      registeredId: reg.id,
      registeredDate: reg.filedDate,
      repaidId: match.id,
      repaidDate: match.filedDate,
      daysDifference: daysDiff,
      hasChronologyConflict: hasConflict,
      status: hasConflict ? 'unresolved_chronology_conflict' : 'repaid',
    };
  });

  return {
    facilities,
    hasUnresolvedConflicts: facilities.some((f) => f.hasChronologyConflict),
  };
}
