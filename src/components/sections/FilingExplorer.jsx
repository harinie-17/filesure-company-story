import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Search,
  X,
} from 'lucide-react';
import { FILING_FORMS, SUPPORTED_FORMS } from '@/constants/dataset';
import { StatusBadge } from '@/components/common/StatusBadge';
import {
  describeRecordStatus,
  formatInrExact,
  formatIsoDateReadable,
} from '@/utils/formatters';

function getFormCategory(form) {
  if (form === FILING_FORMS.ACCOUNTS) {
    return { label: 'Financials', className: 'form-pill form-pill--financials' };
  }
  if (
    form === FILING_FORMS.SHARE_ALLOTMENT ||
    form === FILING_FORMS.LOAN_REGISTERED ||
    form === FILING_FORMS.LOAN_REPAID
  ) {
    return { label: 'Capital & Debt', className: 'form-pill form-pill--capital' };
  }
  return { label: 'Governance', className: 'form-pill form-pill--governance' };
}

function renderFilingDetails(record) {
  if (record.form === FILING_FORMS.ACCOUNTS) {
    const profitNegative = typeof record.profitInr === 'number' && record.profitInr < 0;
    return (
      <div className="filing-metrics">
        <div className="filing-metrics__row">
          <span className="filing-metrics__label">Revenue</span>
          <span className="filing-metrics__value tabular-nums">
            {formatInrExact(record.revenueInr)}
          </span>
          <span className="filing-metrics__raw">
            ({record.originalRevenue} {record.originalUnit})
          </span>
        </div>
        <div className="filing-metrics__row">
          <span className="filing-metrics__label">Profit</span>
          <span
            className={`filing-metrics__value tabular-nums ${
              profitNegative ? 'text-negative' : 'text-positive'
            }`}
          >
            {formatInrExact(record.profitInr)}
          </span>
          <span className="filing-metrics__raw">
            ({record.originalProfit} {record.originalUnit})
          </span>
        </div>
      </div>
    );
  }

  if (record.form === FILING_FORMS.ANNUAL_RETURN) {
    return (
      <div className="filing-metrics__single">
        <span className="filing-metrics__label">Shareholders:</span>{' '}
        <strong className="tabular-nums">{record.shareholders}</strong>
      </div>
    );
  }

  if (record.form === FILING_FORMS.INCORPORATION) {
    return (
      <div className="filing-metrics">
        <div className="filing-metrics__row">
          <span className="filing-metrics__label">Capital</span>
          <span className="filing-metrics__value tabular-nums">
            {formatInrExact(record.capital_inr)}
          </span>
        </div>
        <div className="filing-metrics__single">
          <span className="filing-metrics__label">Directors:</span>{' '}
          {(record.directors || []).join(', ')}
        </div>
      </div>
    );
  }

  if (record.form === FILING_FORMS.SHARE_ALLOTMENT) {
    return (
      <div className="filing-metrics">
        <div className="filing-metrics__row">
          <span className="filing-metrics__label">Raised</span>
          <span className="filing-metrics__value tabular-nums">
            {formatInrExact(record.raised_inr)}
          </span>
          <span className="filing-metrics__raw">
            ({record.shares.toLocaleString('en-IN')} shares)
          </span>
        </div>
      </div>
    );
  }

  if (
    record.form === FILING_FORMS.LOAN_REGISTERED ||
    record.form === FILING_FORMS.LOAN_REPAID
  ) {
    return (
      <div className="filing-metrics">
        <div className="filing-metrics__row">
          <span className="filing-metrics__label">Amount</span>
          <span className="filing-metrics__value tabular-nums">
            {formatInrExact(record.amount_inr)}
          </span>
          <span className="filing-metrics__raw">({record.lender})</span>
        </div>
      </div>
    );
  }

  if (
    record.form === FILING_FORMS.DIRECTOR_LEFT ||
    record.form === FILING_FORMS.DIRECTOR_JOINED
  ) {
    return (
      <div className="filing-metrics__single">
        <span className="filing-metrics__label">Director:</span> <strong>{record.name}</strong>
      </div>
    );
  }

  return '—';
}

export function FilingExplorer({ story }) {
  const [searchId, setSearchId] = useState('');
  const [formFilter, setFormFilter] = useState('all');
  const [fyFilter, setFyFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('asc');

  const availableFys = useMemo(() => {
    const fys = new Set(
      story.filingHistory.map((r) => r.financial_year).filter(Boolean)
    );
    return [...fys].sort();
  }, [story.filingHistory]);

  const filteredRows = useMemo(() => {
    const query = searchId.trim().toLowerCase();

    const matches = story.filingHistory.filter((record) => {
      if (query && !String(record.id).toLowerCase().includes(query)) {
        return false;
      }
      if (formFilter !== 'all' && record.form !== formFilter) {
        return false;
      }
      if (fyFilter === 'none' && record.financial_year !== null) {
        return false;
      }
      if (fyFilter !== 'all' && fyFilter !== 'none' && record.financial_year !== fyFilter) {
        return false;
      }
      return true;
    });

    return [...matches].sort((a, b) => {
      const dateA = a.filedIso ?? '';
      const dateB = b.filedIso ?? '';
      const cmp = dateA.localeCompare(dateB);
      if (cmp !== 0) {
        return sortOrder === 'asc' ? cmp : -cmp;
      }
      return sortOrder === 'asc'
        ? a.sourceIndex - b.sourceIndex
        : b.sourceIndex - a.sourceIndex;
    });
  }, [story.filingHistory, searchId, formFilter, fyFilter, sortOrder]);

  const hasActiveFilters =
    searchId.trim() !== '' || formFilter !== 'all' || fyFilter !== 'all';

  function clearFilters() {
    setSearchId('');
    setFormFilter('all');
    setFyFilter('all');
  }

  return (
    <section id="filings" className="section-block" aria-labelledby="filings-heading">
      <div className="section-header">
        <div>
          <p className="section-eyebrow">Complete Filing Register</p>
          <h2 id="filings-heading" className="section-title">
            Filing Explorer
          </h2>
          <p className="section-subtitle">
            Preserves all {story.rawCount} source records, including merged duplicates, superseded
            statements, and records requiring data-quality review.
          </p>
        </div>

        <StatusBadge tone="neutral">
          Showing {filteredRows.length} of {story.filingHistory.length} records
        </StatusBadge>
      </div>

      <div className="card card--elevated" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div className="filter-bar">
          <div className="filter-bar__search">
            <label htmlFor="filing-id-search" className="sr-only">
              Search by filing ID
            </label>
            <Search
              size={15}
              aria-hidden="true"
              className="filter-bar__search-icon"
            />
            <input
              id="filing-id-search"
              type="search"
              className="text-input"
              style={{ width: '100%', paddingLeft: '2.2rem' }}
              placeholder="Search by filing ID (e.g. S1081, S1239)..."
              value={searchId}
              onChange={(e) => setSearchId(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="form-type-filter" className="sr-only">
              Filter by form type
            </label>
            <select
              id="form-type-filter"
              className="select-input"
              style={{ width: '100%' }}
              value={formFilter}
              onChange={(e) => setFormFilter(e.target.value)}
            >
              <option value="all">All Form Types</option>
              {SUPPORTED_FORMS.map((form) => (
                <option key={form} value={form}>
                  {form}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="fy-filter" className="sr-only">
              Filter by financial year
            </label>
            <select
              id="fy-filter"
              className="select-input"
              style={{ width: '100%' }}
              value={fyFilter}
              onChange={(e) => setFyFilter(e.target.value)}
            >
              <option value="all">All Financial Years</option>
              <option value="none">Event Filings (No FY)</option>
              {availableFys.map((fy) => (
                <option key={fy} value={fy}>
                  FY {fy}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="btn"
            onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
            aria-label={`Sort by filing date (${
              sortOrder === 'asc' ? 'oldest first' : 'newest first'
            })`}
          >
            <ArrowUpDown size={15} aria-hidden="true" />
            {sortOrder === 'asc' ? 'Oldest First' : 'Newest First'}
          </button>

          {hasActiveFilters && filteredRows.length > 0 ? (
            <button type="button" className="btn btn--ghost" onClick={clearFilters}>
              <X size={15} aria-hidden="true" />
              Clear Filters
            </button>
          ) : null}
        </div>

        {filteredRows.length === 0 ? (
          <div className="empty-state">
            <p>No filings match your current search or filters.</p>
            <button type="button" className="btn btn--primary" onClick={clearFilters}>
              Clear Filters
            </button>
          </div>
        ) : (
          <>
            <p className="table-mobile-hint">
              Swipe table horizontally to view all columns and processing statuses.
            </p>
            <div className="table-scroll">
              <table className="filings-table">
                <colgroup>
                  <col style={{ width: '96px' }} />
                  <col style={{ width: '165px' }} />
                  <col style={{ width: '132px' }} />
                  <col style={{ width: '118px' }} />
                  <col style={{ width: '300px' }} />
                  <col style={{ width: '215px' }} />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col">Filing ID</th>
                    <th scope="col">Form Type</th>
                    <th scope="col">Filing Date</th>
                    <th scope="col">Financial Year</th>
                    <th scope="col">Financials &amp; Details</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((record) => {
                    const status = describeRecordStatus(record, story.anomalies);
                    const category = getFormCategory(record.form);
                    const isMutedRow =
                      record.recordStatus === 'superseded' ||
                      record.recordStatus === 'duplicate_merged';
                    const needsReview = status.label === 'Requires Review';

                    return (
                      <tr
                        key={`${record.id}-${record.sourceIndex}`}
                        className={isMutedRow ? 'filings-table__row--muted' : undefined}
                      >
                        <td className="cell-nowrap">
                          <span className="mono-id">{record.id}</span>
                        </td>
                        <td className="cell-nowrap">
                          <div className="form-type-cell">
                            <span className="form-type-cell__name">{record.form}</span>
                            <span className={category.className}>{category.label}</span>
                          </div>
                        </td>
                        <td className="cell-nowrap tabular-nums">
                          <div>{formatIsoDateReadable(record.filedIso)}</div>
                          {record.isMixedDateFormat ? (
                            <div className="cell-subnote cell-subnote--warning">
                              Raw: {record.filedRaw}
                            </div>
                          ) : null}
                        </td>
                        <td className="cell-nowrap tabular-nums">
                          {record.financial_year ? (
                            <span className="fy-cell">FY {record.financial_year}</span>
                          ) : (
                            <span className="cell-subnote">Event (No FY)</span>
                          )}
                        </td>
                        <td>{renderFilingDetails(record)}</td>
                        <td>
                          <div className="status-cell">
                            <StatusBadge
                              tone={status.tone}
                              icon={needsReview ? AlertTriangle : undefined}
                            >
                              {status.label}
                            </StatusBadge>
                            {status.detail ? (
                              <span className="cell-subnote">{status.detail}</span>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
