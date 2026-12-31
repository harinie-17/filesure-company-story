import { Building2, Info } from 'lucide-react';
import { FILING_FORMS } from '@/constants/dataset';
import { formatInrExact, formatIsoDateReadable } from '@/utils/formatters';

export function CompanyHero({ story }) {
  const incorporationEvent = story.timeline.find(
    (event) => event.form === FILING_FORMS.INCORPORATION
  );

  const coveredFys = story.financialSeries.filter((p) => !p.isMissing);
  const firstFy = coveredFys[0]?.financialYear;
  const lastFy = coveredFys[coveredFys.length - 1]?.financialYear;
  const missingFys = story.financialSeries
    .filter((p) => p.isMissing)
    .map((p) => p.financialYear);

  const latestPoint = coveredFys[coveredFys.length - 1] ?? null;
  const activeDirectors = story.governance?.currentDirectors ?? [];
  const latestShareholders =
    story.governance?.shareholderSnapshots?.[
      story.governance.shareholderSnapshots.length - 1
    ] ?? null;

  return (
    <section id="overview" className="hero-card" aria-labelledby="company-name-heading">
      <div className="hero-card__top">
        <div>
          <p className="hero-card__eyebrow">
            <Building2 size={14} aria-hidden="true" />
            Company Intelligence Dossier
          </p>
          <h1 id="company-name-heading" className="hero-card__title">
            {story.company}
          </h1>
          <p className="hero-card__summary">
            Incorporated on{' '}
            <strong>
              {incorporationEvent ? formatIsoDateReadable(incorporationEvent.filedDate) : 'Unknown'}
            </strong>{' '}
            with initial capital of{' '}
            <strong className="tabular-nums">
              {formatInrExact(story.governance?.initialCapitalInr)}
            </strong>
            . Across{' '}
            <strong>
              {coveredFys.length} reported financial years ({firstFy} to {lastFy})
            </strong>
            {missingFys.length > 0 ? `, excluding missing FY ${missingFys.join(', ')}` : ''}
            , reported annual revenue expanded from{' '}
            <strong className="tabular-nums">
              {formatInrExact(coveredFys[0]?.revenueInr)}
            </strong>{' '}
            to{' '}
            <strong className="tabular-nums">
              {formatInrExact(latestPoint?.revenueInr)}
            </strong>{' '}
            (subject to an unverified unit discrepancy flagged in FY 2023-24).
          </p>
        </div>

        {story.note ? (
          <div className="hero-disclaimer" title="Source dataset note">
            <Info size={14} aria-hidden="true" />
            <span>Dataset note: {story.note}</span>
          </div>
        ) : null}
      </div>

      <div className="hero-meta-grid">
        <div className="hero-meta-item">
          <p className="hero-meta-item__label">Incorporation Date</p>
          <p className="hero-meta-item__value tabular-nums">
            {incorporationEvent
              ? `${formatIsoDateReadable(incorporationEvent.filedDate)} (${incorporationEvent.id})`
              : 'Unavailable'}
          </p>
        </div>

        <div className="hero-meta-item">
          <p className="hero-meta-item__label">Total Filings</p>
          <p className="hero-meta-item__value tabular-nums">
            {story.uniqueCount} unique ({story.rawCount} source rows)
          </p>
        </div>

        <div className="hero-meta-item">
          <p className="hero-meta-item__label">Financial Years Covered</p>
          <p className="hero-meta-item__value tabular-nums">
            {coveredFys.length} of {story.financialSeries.length} FYs ({firstFy}–{lastFy})
          </p>
        </div>

        <div className="hero-meta-item">
          <p className="hero-meta-item__label">Latest Recorded Directors</p>
          <p className="hero-meta-item__value">
            {activeDirectors.length > 0 ? activeDirectors.join(', ') : 'Unavailable'}
          </p>
        </div>

        <div className="hero-meta-item">
          <p className="hero-meta-item__label">Latest Shareholder Count</p>
          <p className="hero-meta-item__value tabular-nums">
            {latestShareholders
              ? `${latestShareholders.shareholders} (FY ${latestShareholders.financialYear})`
              : 'Unavailable'}
          </p>
        </div>
      </div>
    </section>
  );
}
