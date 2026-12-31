import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, Info } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import {
  describeSuppressedGrowth,
  formatInrCompact,
  formatInrExact,
  formatIsoDateReadable,
  formatPercent,
} from '@/utils/formatters';

function FinancialTooltip({ active, payload, label, displayUnit, metricType }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  if (row.isMissing) {
    return (
      <div className="chart-tooltip">
        <p className="chart-tooltip__title">FY {label}</p>
        <p>No Accounts filing recorded in dataset.</p>
        <p className="chart-tooltip__note">Shown as a gap to preserve timeline accuracy.</p>
      </div>
    );
  }

  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip__title">
        FY {row.financialYear} ({row.filingId})
      </p>
      {metricType === 'revenue' ? (
        <>
          <div className="chart-tooltip__row">
            <span>Normalized:</span>
            <strong className="tabular-nums">{formatInrExact(row.revenueInr)}</strong>
          </div>
          <div className="chart-tooltip__row">
            <span>In {displayUnit}:</span>
            <strong className="tabular-nums">
              {formatInrCompact(row.revenueInr, { preferredUnit: displayUnit })}
            </strong>
          </div>
          <div className="chart-tooltip__row">
            <span>Reported:</span>
            <span>
              {row.originalRevenue} {row.originalUnit}
            </span>
          </div>
          <div className="chart-tooltip__row">
            <span>YoY Growth:</span>
            <span>
              {row.revenueGrowthPct !== null
                ? formatPercent(row.revenueGrowthPct, { signed: true })
                : describeSuppressedGrowth(row.revenueGrowthSuppressedReason)}
            </span>
          </div>
        </>
      ) : null}

      {metricType === 'profit' ? (
        <>
          <div className="chart-tooltip__row">
            <span>Normalized:</span>
            <strong className="tabular-nums">{formatInrExact(row.profitInr)}</strong>
          </div>
          <div className="chart-tooltip__row">
            <span>Reported:</span>
            <span>
              {row.originalProfit} {row.originalUnit}
            </span>
          </div>
          <div className="chart-tooltip__row">
            <span>YoY Profit:</span>
            <span>
              {row.profitGrowthPct !== null
                ? formatPercent(row.profitGrowthPct, { signed: true })
                : describeSuppressedGrowth(
                    row.profitGrowthSuppressedReason,
                    row.profitMovementType,
                    row.profitDeltaInr
                  )}
            </span>
          </div>
        </>
      ) : null}

      {metricType === 'margin' ? (
        <>
          <div className="chart-tooltip__row">
            <span>Profit Margin:</span>
            <strong className="tabular-nums">{formatPercent(row.profitMarginPct)}</strong>
          </div>
          <div className="chart-tooltip__row">
            <span>Profit / Revenue:</span>
            <span className="tabular-nums">
              {formatInrCompact(row.profitInr)} / {formatInrCompact(row.revenueInr)}
            </span>
          </div>
        </>
      ) : null}

      {row.filingId === 'S1239' ? (
        <p className="chart-tooltip__note">
          Warning: S1239 reports &ldquo;lakhs&rdquo;; unit discrepancy suspected (see Data Quality).
        </p>
      ) : null}
      {row.isRevised ? (
        <p className="chart-tooltip__note">Revised statement (supersedes S1166).</p>
      ) : null}
    </div>
  );
}

export function FinancialPerformance({ story }) {
  const [displayUnit, setDisplayUnit] = useState('lakhs');
  const [selectedFy, setSelectedFy] = useState('all');

  const chartData = useMemo(
    () =>
      story.financialSeries.map((point) => ({
        ...point,
        revenueDisplay:
          point.isMissing
            ? null
            : displayUnit === 'crores'
              ? point.revenueCrores
              : point.revenueLakhs,
        profitDisplay:
          point.isMissing
            ? null
            : displayUnit === 'crores'
              ? point.profitCrores
              : point.profitLakhs,
      })),
    [story.financialSeries, displayUnit]
  );

  const selectedPoint = useMemo(() => {
    if (selectedFy === 'all') return null;
    return story.financialSeries.find((p) => p.financialYear === selectedFy) ?? null;
  }, [story.financialSeries, selectedFy]);

  const unitSuffix = displayUnit === 'crores' ? 'Cr' : 'L';

  return (
    <section id="financials" className="section-block" aria-labelledby="financials-heading">
      <div className="section-header">
        <div>
          <p className="section-eyebrow">Audited Accounts Series</p>
          <h2 id="financials-heading" className="section-title">
            Financial Performance (FY 2016-17 to FY 2024-25)
          </h2>
          <p className="section-subtitle">
            All reported figures are normalized from rupees, lakhs, and crores into integer INR
            without recalculating or fabricating missing periods.
          </p>
        </div>

        <div className="toolbar-row">
          <label htmlFor="fy-selector" className="sr-only">
            Select financial year
          </label>
          <select
            id="fy-selector"
            className="select-input"
            value={selectedFy}
            onChange={(e) => setSelectedFy(e.target.value)}
            aria-label="Inspect specific financial year"
          >
            <option value="all">All Financial Years</option>
            {story.financialSeries.map((point) => (
              <option key={point.financialYear} value={point.financialYear}>
                FY {point.financialYear} {point.isMissing ? '(Missing)' : `(${point.filingId})`}
              </option>
            ))}
          </select>

          <div className="segmented-control" role="group" aria-label="Chart display unit">
            <button
              type="button"
              className={`segmented-control__btn ${
                displayUnit === 'lakhs' ? 'segmented-control__btn--active' : ''
              }`}
              onClick={() => setDisplayUnit('lakhs')}
              aria-pressed={displayUnit === 'lakhs'}
            >
              Lakhs (₹ L)
            </button>
            <button
              type="button"
              className={`segmented-control__btn ${
                displayUnit === 'crores' ? 'segmented-control__btn--active' : ''
              }`}
              onClick={() => setDisplayUnit('crores')}
              aria-pressed={displayUnit === 'crores'}
            >
              Crores (₹ Cr)
            </button>
          </div>
        </div>
      </div>

      {/* Interactive FY Spotlight */}
      {selectedPoint ? (
        <div className="card" aria-live="polite">
          <div className="chart-card__header" style={{ marginBottom: '0.75rem' }}>
            <div>
              <h3 className="chart-card__title">
                FY {selectedPoint.financialYear} Detailed Breakdown
              </h3>
              <p className="chart-card__subtitle">
                {selectedPoint.isMissing
                  ? 'No financial statements were filed for this period.'
                  : `Source filing ${selectedPoint.filingId} · Filed ${formatIsoDateReadable(
                      selectedPoint.filedIso
                    )} · Reported in ${selectedPoint.originalUnit}`}
              </p>
            </div>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setSelectedFy('all')}
            >
              Reset Year Selection
            </button>
          </div>

          {selectedPoint.isMissing ? (
            <div className="callout-banner">
              <AlertCircle size={18} color="var(--color-warning)" aria-hidden="true" />
              <span>
                <strong>FY 2020-21 Missing:</strong> Neither Accounts nor Annual Return filings exist
                in the dataset for this financial year.
              </span>
            </div>
          ) : (
            <div className="fy-spotlight">
              <div>
                <p className="fy-spotlight__label">Normalized Revenue</p>
                <p className="fy-spotlight__value tabular-nums">
                  {formatInrExact(selectedPoint.revenueInr)}
                </p>
                <p className="insight-card__meta">
                  Raw: {selectedPoint.originalRevenue} {selectedPoint.originalUnit}
                </p>
              </div>
              <div>
                <p className="fy-spotlight__label">Normalized Profit / Loss</p>
                <p className="fy-spotlight__value tabular-nums">
                  {formatInrExact(selectedPoint.profitInr)}
                </p>
                <p className="insight-card__meta">
                  Raw: {selectedPoint.originalProfit} {selectedPoint.originalUnit}
                </p>
              </div>
              <div>
                <p className="fy-spotlight__label">Profit Margin</p>
                <p className="fy-spotlight__value tabular-nums">
                  {formatPercent(selectedPoint.profitMarginPct)}
                </p>
              </div>
              <div>
                <p className="fy-spotlight__label">YoY Revenue / Profit</p>
                <p className="fy-spotlight__value tabular-nums">
                  {selectedPoint.revenueGrowthPct !== null
                    ? formatPercent(selectedPoint.revenueGrowthPct, { signed: true })
                    : describeSuppressedGrowth(selectedPoint.revenueGrowthSuppressedReason)}
                </p>
                <p className="insight-card__meta">
                  Profit:{' '}
                  {selectedPoint.profitGrowthPct !== null
                    ? formatPercent(selectedPoint.profitGrowthPct, { signed: true })
                    : describeSuppressedGrowth(
                        selectedPoint.profitGrowthSuppressedReason,
                        selectedPoint.profitMovementType,
                        selectedPoint.profitDeltaInr
                      )}
                </p>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {/* Missing-year explanation banner */}
      <div className="callout-banner callout-banner--info">
        <Info size={18} color="var(--color-info)" aria-hidden="true" style={{ flexShrink: 0 }} />
        <div>
          <strong>Missing-Year &amp; Scale Integrity:</strong> FY <strong>2020-21</strong> has no
          filings in the dataset and appears as an explicit gap across all charts. Consequently,
          1-year YoY growth for FY <strong>2021-22</strong> is suppressed rather than stretched across
          a two-year span. FY <strong>2023-24</strong> (<code>S1239</code>) is plotted at its
          literal reported unit (<code>lakhs</code>) and highlighted in amber.
        </div>
      </div>

      {/* Charts Grid */}
      <div className="charts-grid">
        {/* 1. Revenue Chart */}
        <article className="card card--elevated chart-card">
          <div className="chart-card__header">
            <div>
              <h3 className="chart-card__title">Revenue by Financial Year</h3>
              <p className="chart-card__subtitle">
                Normalized values in ₹ {displayUnit === 'crores' ? 'Crores' : 'Lakhs'} (gap at
                2020-21)
              </p>
            </div>
            <StatusBadge tone="neutral">Unit: ₹ {unitSuffix}</StatusBadge>
          </div>

          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 18 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4ebe6" vertical={false} />
                <XAxis
                  dataKey="financialYear"
                  tick={{ fontSize: 11, fill: '#435660' }}
                  angle={-25}
                  textAnchor="end"
                  height={48}
                  interval={0}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#435660' }}
                  tickFormatter={(val) => `₹${val}`}
                  width={62}
                />
                <Tooltip
                  content={<FinancialTooltip displayUnit={displayUnit} metricType="revenue" />}
                />
                <Legend
                  verticalAlign="top"
                  height={32}
                  formatter={() => `Revenue (₹ ${unitSuffix}) · Amber = S1239 flagged`}
                />
                <Bar
                  dataKey="revenueDisplay"
                  name={`Revenue (₹ ${unitSuffix})`}
                  radius={[5, 5, 0, 0]}
                  fill="#174C46"
                >
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.financialYear}
                      fill={
                        entry.filingId === 'S1239'
                          ? '#B46914'
                          : selectedFy === entry.financialYear
                            ? '#172B35'
                            : '#174C46'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* 2. Profit / Loss Chart */}
        <article className="card card--elevated chart-card">
          <div className="chart-card__header">
            <div>
              <h3 className="chart-card__title">Profit / Loss by Financial Year</h3>
              <p className="chart-card__subtitle">
                Negative values below zero (2016-17 &amp; 2019-20 net losses)
              </p>
            </div>
            <StatusBadge tone="neutral">Unit: ₹ {unitSuffix}</StatusBadge>
          </div>

          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 18 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4ebe6" vertical={false} />
                <XAxis
                  dataKey="financialYear"
                  tick={{ fontSize: 11, fill: '#435660' }}
                  angle={-25}
                  textAnchor="end"
                  height={48}
                  interval={0}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#435660' }}
                  tickFormatter={(val) => `₹${val}`}
                  width={62}
                />
                <ReferenceLine y={0} stroke="#172B35" strokeOpacity={0.45} />
                <Tooltip
                  content={<FinancialTooltip displayUnit={displayUnit} metricType="profit" />}
                />
                <Legend
                  verticalAlign="top"
                  height={32}
                  formatter={() => `Profit / Loss (₹ ${unitSuffix}) · Red = Net Loss`}
                />
                <Bar
                  dataKey="profitDisplay"
                  name={`Profit / Loss (₹ ${unitSuffix})`}
                  fill="#1F6E58"
                  radius={[4, 4, 4, 4]}
                >
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.financialYear}
                      fill={
                        entry.profitInr !== null && entry.profitInr < 0
                          ? '#B33A3A'
                          : entry.filingId === 'S1239'
                            ? '#B46914'
                            : '#1F6E58'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* 3. Profit Margin Chart */}
        <article className="card card--elevated chart-card charts-grid__wide">
          <div className="chart-card__header">
            <div>
              <h3 className="chart-card__title">Net Profit Margin (%) Trajectory</h3>
              <p className="chart-card__subtitle">
                Line disconnects across missing FY 2020-21; margin remains ~7.2%–9.1% from FY
                2021-22 onward
              </p>
            </div>
            <StatusBadge tone="success">Unit-independent ratio</StatusBadge>
          </div>

          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 18, left: 0, bottom: 18 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4ebe6" vertical={false} />
                <XAxis
                  dataKey="financialYear"
                  tick={{ fontSize: 11, fill: '#435660' }}
                  angle={-20}
                  textAnchor="end"
                  height={46}
                  interval={0}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#435660' }}
                  tickFormatter={(v) => `${v}%`}
                  width={54}
                />
                <ReferenceLine y={0} stroke="#172B35" strokeDasharray="4 4" strokeOpacity={0.5} />
                <Tooltip
                  content={<FinancialTooltip displayUnit={displayUnit} metricType="margin" />}
                />
                <Legend verticalAlign="top" height={30} />
                <Line
                  type="monotone"
                  dataKey="profitMarginPct"
                  name="Profit Margin (%)"
                  stroke="#172B35"
                  strokeWidth={2.5}
                  connectNulls={false}
                  dot={{ r: 4, fill: '#174C46', stroke: '#ffffff', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: '#174C46' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </article>
      </div>

      {/* Financial Narrative */}
      <article className="card narrative-card">
        <h3 className="chart-card__title">Financial Story Summary (Based on Actual Filings)</h3>
        <ul className="narrative-list">
          <li>
            <strong>Early Expansion &amp; Turnaround (FY 2016-17 to FY 2018-19):</strong> Starting
            with ₹18.40 L revenue and a ₹3.10 L net loss (<code>S1014</code>), the company turned
            profitable in FY 2017-18 at ₹96.40 L revenue and ₹4.10 L profit (+423.91% revenue YoY),
            then reached ₹214.70 L revenue and ₹18.20 L profit in FY 2018-19 (8.48% margin) alongside
            a ₹45.00 L share allotment (<code>S1077</code>).
          </li>
          <li>
            <strong>FY 2019-20 Contraction &amp; Missing FY 2020-21:</strong> Revenue dipped 7.64% to
            ₹198.30 L in FY 2019-20 with a net loss of ₹22.60 L (<code>S1129</code>, filed in Jan
            2021). No filings exist for FY 2020-21.
          </li>
          <li>
            <strong>Post-Gap Scale &amp; Revision (FY 2021-22 to FY 2022-23):</strong> Using revised
            filing <code>S1171</code>, FY 2021-22 revenue stood at ₹412.90 L with ₹29.80 L profit,
            growing +54.52% in FY 2022-23 to ₹638.00 L (₹6.38 Cr) and ₹54.00 L profit.
          </li>
          <li>
            <strong>FY 2023-24 Unit Discrepancy &amp; FY 2024-25:</strong> Filing <code>S1239</code>{' '}
            reports 8.91 in <code>lakhs</code> (₹8.91 L) before FY 2024-25 reports 1,124.6{' '}
            <code>lakhs</code> (₹11.25 Cr, ₹1.02 Cr profit, 9.10% margin). Notably, <code>S1239</code>
            &apos;s profit margin (8.64%) aligns with adjacent years, suggesting its unit may have
            been misentered as lakhs instead of crores (explore the unverified comparison below).
          </li>
        </ul>
      </article>
    </section>
  );
}
