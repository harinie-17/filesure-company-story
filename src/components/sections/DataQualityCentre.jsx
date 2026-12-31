import { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, ShieldAlert } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { S1239WhatIfPanel } from '@/components/sections/S1239WhatIfPanel';

function severityTone(severity) {
  if (severity === 'critical') return 'danger';
  if (severity === 'high') return 'warning';
  if (severity === 'medium') return 'info';
  return 'neutral';
}

function severityLabel(severity) {
  return severity.charAt(0).toUpperCase() + severity.slice(1);
}

export function DataQualityCentre({ story }) {
  const [expandedIds, setExpandedIds] = useState({});

  function toggleDetails(id) {
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  }

  const normalizedCount = story.anomalies.filter((a) => a.resolved).length;
  const cautionCount = story.anomalies.filter((a) => !a.resolved).length;

  return (
    <section id="data-quality" className="section-block" aria-labelledby="data-quality-heading">
      <div className="section-header">
        <div>
          <p className="section-eyebrow">Audit &amp; Transparency Engine</p>
          <h2 id="data-quality-heading" className="section-title">
            Data quality &amp; observations
          </h2>
          <p className="section-subtitle">
            Every anomaly, duplicate, revision, missing period, and chronology conflict detected in
            the raw dataset is surfaced transparently without silently altering source truth.
          </p>
        </div>

        <div className="toolbar-row" style={{ gap: '0.5rem' }}>
          <StatusBadge tone="success" icon={CheckCircle2}>
            {normalizedCount} Safely Normalized
          </StatusBadge>
          <StatusBadge tone="warning" icon={ShieldAlert}>
            {cautionCount} Need Reviewer Caution
          </StatusBadge>
        </div>
      </div>

      <div className="anomalies-grid">
        {story.anomalies.map((anomaly) => {
          const isExpanded = Boolean(expandedIds[anomaly.id]);

          return (
            <article
              key={anomaly.id}
              className={`card card--elevated anomaly-card anomaly-card--${anomaly.severity}`}
            >
              <div className="anomaly-card__header">
                <div className="toolbar-row" style={{ gap: '0.45rem' }}>
                  <StatusBadge tone={severityTone(anomaly.severity)}>
                    {severityLabel(anomaly.severity)}
                  </StatusBadge>
                  <StatusBadge tone={anomaly.resolved ? 'success' : 'warning'}>
                    {anomaly.resolved ? 'Safely Normalized' : 'Requires Review'}
                  </StatusBadge>
                </div>

                {anomaly.recordIds.length > 0 ? (
                  <div className="toolbar-row" style={{ gap: '0.35rem' }}>
                    {anomaly.recordIds.map((rid) => (
                      <span key={rid} className="mono-id">
                        {rid}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              <h3 className="anomaly-card__title">{anomaly.title}</h3>
              <p className="anomaly-card__body">{anomaly.description}</p>

              <div className="anomaly-card__meta">
                <div>
                  <strong>Reporting Impact:</strong> {anomaly.impact}
                </div>
                <div>
                  <strong>System Handling:</strong> {anomaly.recommendedHandling}
                </div>
              </div>

              {anomaly.actualValues !== null && anomaly.actualValues !== undefined ? (
                <div>
                  <button
                    type="button"
                    className="btn btn--ghost"
                    style={{ paddingLeft: 0 }}
                    aria-expanded={isExpanded}
                    onClick={() => toggleDetails(anomaly.id)}
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp size={15} aria-hidden="true" />
                        Hide actual values &amp; technical details
                      </>
                    ) : (
                      <>
                        <ChevronDown size={15} aria-hidden="true" />
                        Inspect actual values &amp; technical details
                      </>
                    )}
                  </button>

                  {isExpanded ? (
                    <pre className="anomaly-details-box">
                      {JSON.stringify(
                        {
                          code: anomaly.code,
                          financialYears: anomaly.financialYears,
                          actualValues: anomaly.actualValues,
                        },
                        null,
                        2
                      )}
                    </pre>
                  ) : null}
                </div>
              ) : null}
            </article>
          );
        })}
      </div>

      {/* Dedicated S1239 Interactive What-If Panel */}
      <S1239WhatIfPanel story={story} />
    </section>
  );
}
