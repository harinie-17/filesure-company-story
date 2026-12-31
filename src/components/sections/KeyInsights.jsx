import { AlertTriangle, Percent, ShieldAlert, TrendingDown, TrendingUp } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatInrCompact, formatInrExact, formatPercent } from '@/utils/formatters';

export function KeyInsights({ story }) {
  const validSeries = story.financialSeries.filter((p) => !p.isMissing);
  const latest = validSeries[validSeries.length - 1] ?? null;
  const previous = validSeries[validSeries.length - 2] ?? null;

  const marginBpsDiff =
    latest?.profitMarginPct !== null && previous?.profitMarginPct !== null
      ? Math.round((latest.profitMarginPct - previous.profitMarginPct) * 100)
      : null;

  const criticalCount = story.anomalies.filter((a) => a.severity === 'critical').length;
  const unresolvedCount = story.anomalies.filter((a) => !a.resolved).length;

  const profitPositive = latest && latest.profitInr > 0;

  return (
    <section className="section-block" aria-labelledby="key-insights-heading">
      <div className="section-header">
        <div>
          <p className="section-eyebrow">Executive Snapshot</p>
          <h2 id="key-insights-heading" className="section-title">
            Key Financial &amp; Risk Insights
          </h2>
        </div>
      </div>

      <div className="insights-grid">
        {/* Latest Available Revenue */}
        <article className="card card--elevated insight-card">
          <div>
            <div className="insight-card__top">
              <span className="insight-card__label">Latest Reported Revenue</span>
              <StatusBadge tone="neutral">FY {latest?.financialYear ?? 'N/A'}</StatusBadge>
            </div>
            <p className="insight-card__value tabular-nums">
              {latest ? formatInrCompact(latest.revenueInr) : 'N/A'}
            </p>
            <p className="insight-card__meta tabular-nums">
              Exact: {latest ? formatInrExact(latest.revenueInr) : 'N/A'} ({latest?.originalRevenue}{' '}
              {latest?.originalUnit})
            </p>
          </div>
          <div className="insight-card__sub">
            <StatusBadge tone="warning" icon={AlertTriangle}>
              YoY base distorted by S1239
            </StatusBadge>
            <span>
              Prior year ({previous?.financialYear}) reported {formatInrCompact(previous?.revenueInr)}.
            </span>
          </div>
        </article>

        {/* Latest Available Profit / Loss */}
        <article className="card card--elevated insight-card">
          <div>
            <div className="insight-card__top">
              <span className="insight-card__label">Latest Reported Profit / Loss</span>
              <StatusBadge tone={profitPositive ? 'success' : 'danger'}>
                FY {latest?.financialYear ?? 'N/A'}
              </StatusBadge>
            </div>
            <p
              className={`insight-card__value tabular-nums ${
                profitPositive ? 'insight-card__value--positive' : 'insight-card__value--negative'
              }`}
            >
              {latest ? formatInrCompact(latest.profitInr) : 'N/A'}
            </p>
            <p className="insight-card__meta tabular-nums">
              Exact: {latest ? formatInrExact(latest.profitInr) : 'N/A'} ({latest?.originalProfit}{' '}
              {latest?.originalUnit})
            </p>
          </div>
          <div className="insight-card__sub">
            {profitPositive ? (
              <TrendingUp size={15} color="var(--color-positive)" aria-hidden="true" />
            ) : (
              <TrendingDown size={15} color="var(--color-negative)" aria-hidden="true" />
            )}
            <span>
              Filing <span className="mono-id">{latest?.filingId}</span> (YoY % distorted by FY
              2023-24 scale).
            </span>
          </div>
        </article>

        {/* Latest Available Profit Margin */}
        <article className="card card--elevated insight-card">
          <div>
            <div className="insight-card__top">
              <span className="insight-card__label">Latest Profit Margin</span>
              <StatusBadge tone="success">FY {latest?.financialYear ?? 'N/A'}</StatusBadge>
            </div>
            <p className="insight-card__value tabular-nums">
              {latest ? formatPercent(latest.profitMarginPct) : 'N/A'}
            </p>
            <p className="insight-card__meta tabular-nums">
              Prior FY ({previous?.financialYear}): {formatPercent(previous?.profitMarginPct)}
            </p>
          </div>
          <div className="insight-card__sub">
            <Percent size={14} color="var(--color-primary)" aria-hidden="true" />
            <span>
              {marginBpsDiff !== null
                ? `${marginBpsDiff >= 0 ? '+' : ''}${marginBpsDiff} bps vs ${previous?.financialYear} (unit-independent ratio)`
                : 'Ratio unaffected by unit scale'}
            </span>
          </div>
        </article>

        {/* Important Data-Quality Alerts */}
        <article className="card card--elevated insight-card">
          <div>
            <div className="insight-card__top">
              <span className="insight-card__label">Data-Quality Observations</span>
              <StatusBadge tone="danger" icon={ShieldAlert}>
                {criticalCount} Critical
              </StatusBadge>
            </div>
            <p className="insight-card__value tabular-nums">
              {story.anomalies.length} Flagged
            </p>
            <p className="insight-card__meta tabular-nums">
              {unresolvedCount} require reviewer caution
            </p>
          </div>
          <div className="insight-card__sub">
            <a href="#data-quality" className="btn btn--ghost" style={{ paddingLeft: 0 }}>
              Inspect S1239 unit, S1190 loan &amp; 2020-21 gap &rarr;
            </a>
          </div>
        </article>
      </div>
    </section>
  );
}
