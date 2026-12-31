import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  FileSpreadsheet,
  Landmark,
  Users,
} from 'lucide-react';
import { FILING_FORMS } from '@/constants/dataset';
import { StatusBadge } from '@/components/common/StatusBadge';
import { describeRecordStatus, formatIsoDateReadable } from '@/utils/formatters';

const TIMELINE_GROUPS = [
  { id: 'all', label: 'All Events' },
  { id: 'financials', label: 'Financials' },
  { id: 'governance', label: 'Directors & Returns' },
  { id: 'capital', label: 'Capital & Debt' },
];

function matchesTimelineGroup(form, group) {
  if (group === 'all') return true;
  if (group === 'financials') return form === FILING_FORMS.ACCOUNTS;
  if (group === 'governance') {
    return (
      form === FILING_FORMS.INCORPORATION ||
      form === FILING_FORMS.ANNUAL_RETURN ||
      form === FILING_FORMS.DIRECTOR_JOINED ||
      form === FILING_FORMS.DIRECTOR_LEFT
    );
  }
  if (group === 'capital') {
    return (
      form === FILING_FORMS.SHARE_ALLOTMENT ||
      form === FILING_FORMS.LOAN_REGISTERED ||
      form === FILING_FORMS.LOAN_REPAID
    );
  }
  return true;
}

function getEventIcon(form) {
  if (form === FILING_FORMS.ACCOUNTS) return FileSpreadsheet;
  if (
    form === FILING_FORMS.LOAN_REGISTERED ||
    form === FILING_FORMS.LOAN_REPAID ||
    form === FILING_FORMS.SHARE_ALLOTMENT
  ) {
    return Landmark;
  }
  if (form === FILING_FORMS.INCORPORATION) return Building2;
  return Users;
}

export function CompanyJourney({ story }) {
  const [group, setGroup] = useState('all');

  const events = useMemo(
    () => story.timeline.filter((event) => matchesTimelineGroup(event.form, group)),
    [story.timeline, group]
  );

  return (
    <section id="timeline" className="section-block" aria-labelledby="timeline-heading">
      <div className="section-header">
        <div>
          <p className="section-eyebrow">Chronological Filing History</p>
          <h2 id="timeline-heading" className="section-title">
            Company Journey
          </h2>
          <p className="section-subtitle">
            Ordered strictly by normalized filing date. Filing dates are kept distinct from
            financial years, and superseded or conflicted records remain visible.
          </p>
        </div>

        <div className="segmented-control" role="group" aria-label="Filter timeline category">
          {TIMELINE_GROUPS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`segmented-control__btn ${
                group === tab.id ? 'segmented-control__btn--active' : ''
              }`}
              onClick={() => setGroup(tab.id)}
              aria-pressed={group === tab.id}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="timeline-list">
        {events.map((event) => {
          const Icon = getEventIcon(event.form);
          const status = describeRecordStatus(event.payload ?? event, story.anomalies);
          const needsAttention = status.label === 'Requires Review';

          const dotClass = needsAttention
            ? 'timeline-item__dot timeline-item__dot--warning'
            : event.recordStatus === 'superseded'
              ? 'timeline-item__dot timeline-item__dot--muted'
              : 'timeline-item__dot';

          return (
            <article key={`${event.id}-${event.sourceIndex}`} className="timeline-item">
              <div className={dotClass}>
                <Icon size={11} aria-hidden="true" />
              </div>

              <div className="card timeline-item__card">
                <div className="timeline-item__top">
                  <div className="toolbar-row" style={{ gap: '0.5rem' }}>
                    <span className="mono-id">{event.id}</span>
                    <strong>{event.form}</strong>
                    {status.label !== 'Active' || event.isRevised ? (
                      <StatusBadge
                        tone={status.tone}
                        icon={needsAttention ? AlertTriangle : undefined}
                      >
                        {status.label}
                      </StatusBadge>
                    ) : null}
                  </div>

                  <div className="timeline-item__dates">
                    <span>
                      <strong>Filed:</strong>{' '}
                      <span className="tabular-nums">{formatIsoDateReadable(event.filedDate)}</span>
                      {event.isMixedDateFormat ? ` (raw: ${event.filedDateRaw})` : ''}
                    </span>
                    <StatusBadge tone={event.hasFinancialYear ? 'info' : 'neutral'}>
                      {event.hasFinancialYear
                        ? `FY ${event.financialYear}`
                        : 'Event filing (No FY)'}
                    </StatusBadge>
                  </div>
                </div>

                <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
                  {event.summary}
                </p>

                {status.detail ? (
                  <p className="timeline-item__note">{status.detail}</p>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
