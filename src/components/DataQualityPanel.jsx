import { useMemo, useState } from 'react';
import { humanizeCode } from '../utils/format.js';

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 };

export default function DataQualityPanel({
  warnings,
  warningSummary,
  auditTrail,
  showHeader = true,
}) {
  const [severityFilter, setSeverityFilter] = useState('all');

  const counts = warningSummary?.bySeverity ?? { high: 0, medium: 0, low: 0 };
  const total = warningSummary?.totalWarnings ?? warnings.length;

  const filteredWarnings = useMemo(() => {
    const base =
      severityFilter === 'all'
        ? warnings
        : warnings.filter((w) => w.severity === severityFilter);
    return [...base].sort(
      (a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9)
    );
  }, [warnings, severityFilter]);

  return (
    <section
      id="data-quality"
      aria-labelledby={showHeader ? 'quality-heading' : undefined}
      className="section"
    >
      <div className="section__header section__header--row">
        {showHeader ? (
          <div>
            <h2 id="quality-heading" className="section__title">Data Quality &amp; Warnings</h2>
            <p className="section__subtitle">
              Automated validation findings with affected filing IDs, evidence, and handling decisions.
            </p>
          </div>
        ) : (
          <span className="filter-count-label">
            Showing {filteredWarnings.length} of {total} warning{total === 1 ? '' : 's'}
          </span>
        )}

        <div className="filter-pills" role="group" aria-label="Filter warnings by severity">
          {[
            { key: 'all', label: `All (${total})` },
            { key: 'high', label: `High (${counts.high ?? 0})` },
            { key: 'medium', label: `Medium (${counts.medium ?? 0})` },
            { key: 'low', label: `Low (${counts.low ?? 0})` },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              className={`filter-pill ${severityFilter === item.key ? 'is-active' : ''}`}
              onClick={() => setSeverityFilter(item.key)}
              aria-pressed={severityFilter === item.key}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {filteredWarnings.length === 0 ? (
        <div className="card quality-empty">
          <p>No validation warnings match the selected severity filter.</p>
        </div>
      ) : (
        <div className="warnings-list">
          {filteredWarnings.map((warning) => (
            <article
              key={warning.id}
              className={`warning-card warning-card--${warning.severity}`}
            >
              <div className="warning-card__header">
                <div className="warning-card__badges">
                  <span className={`badge badge--severity-${warning.severity}`}>
                    {warning.severity}
                  </span>
                  <span className="warning-card__title">{humanizeCode(warning.code)}</span>
                </div>
                <span className="mono warning-card__ref">{warning.id}</span>
              </div>

              <p className="warning-card__message">{warning.message}</p>

              <div className="warning-card__meta">
                {warning.filingIds.length > 0 && (
                  <div className="chip-row">
                    <span className="chip-row__label">Filings:</span>
                    {warning.filingIds.map((id) => (
                      <span key={id} className="id-chip mono">{id}</span>
                    ))}
                  </div>
                )}
                {warning.financialYears.length > 0 && (
                  <div className="chip-row">
                    <span className="chip-row__label">FY:</span>
                    {warning.financialYears.map((fy) => (
                      <span key={fy} className="fy-chip">{fy}</span>
                    ))}
                  </div>
                )}
              </div>

              <p className="warning-card__handling">
                <strong>Handling:</strong> {warning.handlingDecision}
              </p>

              {warning.evidence && Object.keys(warning.evidence).length > 0 && (
                <details className="warning-evidence">
                  <summary>Inspect raw evidence</summary>
                  <pre className="warning-evidence__pre">
                    {JSON.stringify(warning.evidence, null, 2)}
                  </pre>
                </details>
              )}
            </article>
          ))}
        </div>
      )}

      {Array.isArray(auditTrail) && auditTrail.length > 0 && (
        <details className="audit-panel card">
          <summary>
            Processing audit trail ({auditTrail.length} recorded decision{auditTrail.length === 1 ? '' : 's'})
          </summary>
          <div className="audit-panel__list">
            {auditTrail.map((entry, index) => (
              <div key={`${entry.stage}-${entry.action}-${index}`} className="audit-entry">
                <span className="badge badge--neutral">{entry.stage}</span>
                <span className="mono audit-entry__action">{entry.action}</span>
                <span className="audit-entry__reason">{entry.reason}</span>
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
