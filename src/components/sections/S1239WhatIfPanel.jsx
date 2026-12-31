import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, FlaskConical } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatInrCompact, formatInrExact, formatPercent } from '@/utils/formatters';

function WhatIfTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip__title">FY {label}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="chart-tooltip__row">
          <span>{entry.name}:</span>
          <strong className="tabular-nums">
            {entry.value !== null && entry.value !== undefined ? `₹${entry.value.toFixed(2)} Cr` : 'N/A'}
          </strong>
        </div>
      ))}
      {label === '2023-24' ? (
        <p className="chart-tooltip__note">
          Crores curve is unverified; official series keeps S1239 at ₹0.09 Cr (₹8.91 L).
        </p>
      ) : null}
    </div>
  );
}

export function S1239WhatIfPanel({ story }) {
  const whatIf = story.s1239WhatIf;
  const [showChartComparison, setShowChartComparison] = useState(true);

  const comparisonChartData = useMemo(() => {
    if (!whatIf?.comparisonSeries?.length) return [];
    const literalByFy = new Map(
      story.financialSeries.map((p) => [p.financialYear, p])
    );

    return whatIf.comparisonSeries
      .filter((p) => !p.isMissing && p.financialYear >= '2021-22')
      .map((hypo) => {
        const lit = literalByFy.get(hypo.financialYear);
        return {
          financialYear: hypo.financialYear,
          literalCrores: lit?.revenueCrores ?? null,
          hypotheticalCrores: hypo.revenueCrores ?? null,
        };
      });
  }, [story.financialSeries, whatIf]);

  if (!whatIf?.literalSummary || !whatIf?.hypotheticalSummary) {
    return null;
  }

  const { literalSummary, hypotheticalSummary, deltas } = whatIf;

  return (
    <article className="card card--elevated whatif-panel" aria-labelledby="s1239-whatif-heading">
      <div className="chart-card__header">
        <div>
          <div className="toolbar-row" style={{ gap: '0.5rem', marginBottom: '0.35rem' }}>
            <StatusBadge tone="warning" icon={FlaskConical}>
              Unverified What-If Explorer
            </StatusBadge>
            <StatusBadge tone="danger" icon={AlertTriangle}>
              Official Series Unchanged
            </StatusBadge>
          </div>
          <h3 id="s1239-whatif-heading" className="chart-card__title">
            S1239 (FY {whatIf.financialYear}) Unit Discrepancy Comparison
          </h3>
          <p className="chart-card__subtitle">{whatIf.disclaimer}</p>
        </div>

        <button
          type="button"
          className="btn"
          onClick={() => setShowChartComparison((prev) => !prev)}
          aria-expanded={showChartComparison}
        >
          {showChartComparison ? 'Hide Comparison Chart' : 'Show Comparison Chart'}
        </button>
      </div>

      <div className="whatif-grid">
        {/* Official Literal Box */}
        <div className="whatif-box">
          <div className="insight-card__top">
            <strong>Official Reported Interpretation</strong>
            <StatusBadge tone="success">Source Truth (lakhs)</StatusBadge>
          </div>
          <div className="whatif-metrics">
            <div>
              <p className="fy-spotlight__label">FY 2023-24 Revenue</p>
              <p className="fy-spotlight__value tabular-nums">
                {formatInrExact(literalSummary.revenueInr)}
              </p>
              <p className="insight-card__meta">
                ({formatInrCompact(literalSummary.revenueInr)})
              </p>
            </div>
            <div>
              <p className="fy-spotlight__label">FY 2023-24 Profit</p>
              <p className="fy-spotlight__value tabular-nums">
                {formatInrExact(literalSummary.profitInr)}
              </p>
              <p className="insight-card__meta">
                Margin: {formatPercent(literalSummary.profitMarginPct)}
              </p>
            </div>
            <div>
              <p className="fy-spotlight__label">2023-24 YoY Rev</p>
              <p
                className="fy-spotlight__value tabular-nums"
                style={{ color: 'var(--color-negative)' }}
              >
                {formatPercent(literalSummary.revenueGrowthPct, { signed: true })}
              </p>
            </div>
            <div>
              <p className="fy-spotlight__label">2024-25 YoY Rev</p>
              <p className="fy-spotlight__value tabular-nums">
                {formatPercent(literalSummary.followingYearRevenueGrowthPct, { signed: true })}
              </p>
            </div>
          </div>
        </div>

        {/* Unverified Hypothetical Box */}
        <div className="whatif-box whatif-box--hypothetical">
          <div className="insight-card__top">
            <strong>Alternative Hypothetical Interpretation</strong>
            <StatusBadge tone="warning">Unverified (crores)</StatusBadge>
          </div>
          <div className="whatif-metrics">
            <div>
              <p className="fy-spotlight__label">FY 2023-24 Revenue</p>
              <p className="fy-spotlight__value tabular-nums">
                {formatInrExact(hypotheticalSummary.revenueInr)}
              </p>
              <p className="insight-card__meta">
                ({formatInrCompact(hypotheticalSummary.revenueInr)})
              </p>
            </div>
            <div>
              <p className="fy-spotlight__label">FY 2023-24 Profit</p>
              <p className="fy-spotlight__value tabular-nums">
                {formatInrExact(hypotheticalSummary.profitInr)}
              </p>
              <p className="insight-card__meta">
                Margin: {formatPercent(hypotheticalSummary.profitMarginPct)} (unchanged)
              </p>
            </div>
            <div>
              <p className="fy-spotlight__label">2023-24 YoY Rev</p>
              <p
                className="fy-spotlight__value tabular-nums"
                style={{ color: 'var(--color-positive)' }}
              >
                {formatPercent(hypotheticalSummary.revenueGrowthPct, { signed: true })}
              </p>
            </div>
            <div>
              <p className="fy-spotlight__label">2024-25 YoY Rev</p>
              <p
                className="fy-spotlight__value tabular-nums"
                style={{ color: 'var(--color-positive)' }}
              >
                {formatPercent(hypotheticalSummary.followingYearRevenueGrowthPct, { signed: true })}
              </p>
            </div>
          </div>
        </div>
      </div>

      <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
        <strong>Scale Difference:</strong> Re-interpreting <code>S1239</code> from{' '}
        <code>lakhs</code> to <code>crores</code> shifts FY 2023-24 revenue by{' '}
        <strong className="tabular-nums">+{formatInrExact(deltas.revenueDifferenceInr)}</strong>{' '}
        ({deltas.scaleFactor}&times;) and profit by{' '}
        <strong className="tabular-nums">+{formatInrExact(deltas.profitDifferenceInr)}</strong>,
        turning a -98.60% drop into +39.66% steady growth. Because the raw filing explicitly states{' '}
        <code>lakhs</code>, FileSure preserves the literal numbers in the primary report until
        verified against original audited PDFs.
      </p>

      {showChartComparison && comparisonChartData.length > 0 ? (
        <div className="chart-wrapper" style={{ height: '250px' }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={comparisonChartData}
              margin={{ top: 10, right: 12, left: 0, bottom: 10 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e4ebe6" vertical={false} />
              <XAxis dataKey="financialYear" tick={{ fontSize: 12, fill: '#435660' }} />
              <YAxis tick={{ fontSize: 11, fill: '#435660' }} width={46} />
              <Tooltip content={<WhatIfTooltip />} />
              <Legend verticalAlign="top" height={32} />
              <Bar
                dataKey="literalCrores"
                name="Official Literal (₹ Cr)"
                fill="#174C46"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="hypotheticalCrores"
                name="Unverified Hypothetical Crores (₹ Cr)"
                fill="#B46914"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : null}
    </article>
  );
}
