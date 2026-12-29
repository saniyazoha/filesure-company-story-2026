import { Fragment, useState } from 'react';
import {
  formatDateLabel,
  formatFYLabel,
  formatLakhs,
  formatPct,
  formatRawAmount,
} from '../utils/format.js';

export default function FinancialTable({ yearlyStory, showHeader = true }) {
  const [expandedYears, setExpandedYears] = useState(() => new Set());

  function toggleYear(fy) {
    setExpandedYears((prev) => {
      const next = new Set(prev);
      if (next.has(fy)) next.delete(fy);
      else next.add(fy);
      return next;
    });
  }

  return (
    <section aria-labelledby={showHeader ? 'history-heading' : undefined} className="section">
      {showHeader && (
        <div className="section__header">
          <h2 id="history-heading" className="section__title">Financial History</h2>
          <p className="section__subtitle">
            Year-wise accounts table with original units, revisions, gaps, and flagged anomalies.
          </p>
        </div>
      )}

      <div className="card table-card">
        <div className="table-scroll">
          <table className="financial-table">
            <thead>
              <tr>
                <th scope="col">Financial Year</th>
                <th scope="col">Filing</th>
                <th scope="col" className="num">Revenue (₹ L)</th>
                <th scope="col" className="num">Profit (₹ L)</th>
                <th scope="col" className="num">Margin</th>
                <th scope="col" className="num">YoY Revenue</th>
                <th scope="col">Status</th>
                <th scope="col" className="actions-col"><span className="sr-only">Details</span></th>
              </tr>
            </thead>
            <tbody>
              {yearlyStory.map((entry) => {
                const isExpanded = expandedYears.has(entry.financialYear);
                const hasDetails =
                  !entry.isMissing &&
                  (entry.supersededFilings.length > 0 ||
                    entry.warnings.length > 0 ||
                    entry.rawUnit !== 'lakhs' ||
                    entry.highlights.length > 0);

                if (entry.isMissing) {
                  return (
                    <tr key={entry.financialYear} className="row--missing">
                      <td><strong>{formatFYLabel(entry.financialYear)}</strong></td>
                      <td className="muted">Not filed</td>
                      <td className="num muted">—</td>
                      <td className="num muted">—</td>
                      <td className="num muted">—</td>
                      <td className="num muted">—</td>
                      <td>
                        <span className="badge badge--neutral">Missing</span>
                      </td>
                      <td className="actions-col" />
                    </tr>
                  );
                }

                const profitClass =
                  typeof entry.profitLakhs === 'number'
                    ? entry.profitLakhs < 0
                      ? 'text-negative'
                      : ''
                    : 'muted';

                return (
                  <Fragment key={entry.financialYear}>
                    <tr
                      className={`${entry.hasAnomaly ? 'row--flagged' : ''} ${entry.isRevised ? 'row--revised' : ''}`}
                    >
                      <td>
                        <strong>{formatFYLabel(entry.financialYear)}</strong>
                      </td>
                      <td>
                        <div className="cell-stack">
                          <span className="mono">{entry.activeFilingId ?? '—'}</span>
                          <span className="cell-sub">{formatDateLabel(entry.filedDate)}</span>
                        </div>
                      </td>
                      <td className="num">
                        <div className="cell-stack cell-stack--right">
                          <span>{formatLakhs(entry.revenueLakhs, { showUnit: false })}</span>
                          {entry.rawUnit && entry.rawUnit !== 'lakhs' && (
                            <span className="cell-sub">
                              Raw: {formatRawAmount(entry.rawRevenue, entry.rawUnit)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className={`num ${profitClass}`}>
                        <div className="cell-stack cell-stack--right">
                          <span>{formatLakhs(entry.profitLakhs, { showUnit: false })}</span>
                          {entry.rawUnit && entry.rawUnit !== 'lakhs' && (
                            <span className="cell-sub">
                              Raw: {formatRawAmount(entry.rawProfit, entry.rawUnit)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className={`num ${profitClass}`}>
                        {formatPct(entry.profitMarginPct)}
                      </td>
                      <td className="num">
                        {entry.revenueYoY?.basis === 'single_year' ? (
                          <div className="cell-stack cell-stack--right">
                            <span
                              className={
                                !entry.revenueYoY.isReliable
                                  ? 'text-warn'
                                  : entry.revenueYoY.pct < 0
                                    ? 'text-negative'
                                    : 'text-positive'
                              }
                            >
                              {formatPct(entry.revenueYoY.pct, { showSign: true })}
                              {!entry.revenueYoY.isReliable ? ' *' : ''}
                            </span>
                            {!entry.revenueYoY.isReliable && (
                              <span className="cell-sub text-warn">Flagged</span>
                            )}
                          </div>
                        ) : entry.revenueSincePriorReported ? (
                          <div className="cell-stack cell-stack--right">
                            <span className="muted">N/A (gap)</span>
                            <span className="cell-sub">
                              {formatPct(entry.revenueSincePriorReported.pct, { showSign: true })} /{' '}
                              {entry.revenueSincePriorReported.spanYears} yr
                            </span>
                          </div>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td>
                        <div className="badge-group">
                          {entry.hasAnomaly && (
                            <span className="badge badge--warning">Anomaly</span>
                          )}
                          {entry.isRevised && (
                            <span className="badge badge--info">Revised</span>
                          )}
                          {!entry.hasAnomaly && !entry.isRevised && (
                            <span className="badge badge--ok">Reported</span>
                          )}
                        </div>
                      </td>
                      <td className="actions-col">
                        {hasDetails && (
                          <button
                            type="button"
                            className="btn-link"
                            onClick={() => toggleYear(entry.financialYear)}
                            aria-expanded={isExpanded}
                          >
                            {isExpanded ? 'Hide' : 'Details'}
                          </button>
                        )}
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="row--detail">
                        <td colSpan={8}>
                          <div className="table-detail">
                            <div className="table-detail__grid">
                              <div>
                                <h4>Source Filing</h4>
                                <p>
                                  Unit stated: <strong>{entry.rawUnit ?? 'unknown'}</strong> · Raw
                                  revenue: <strong>{formatRawAmount(entry.rawRevenue, entry.rawUnit)}</strong> ·
                                  Raw profit: <strong>{formatRawAmount(entry.rawProfit, entry.rawUnit)}</strong>
                                </p>
                              </div>

                              {entry.supersededFilings.length > 0 && (
                                <div>
                                  <h4>Superseded Filing(s)</h4>
                                  {entry.supersededFilings.map((prev) => (
                                    <p key={prev.filingId}>
                                      <span className="mono">{prev.filingId}</span> ({formatDateLabel(prev.filedDate)}):
                                      Revenue {formatLakhs(prev.revenueLakhs)}, Profit {formatLakhs(prev.profitLakhs)}
                                      <span className="muted">
                                        {' '}— delta to active: Rev {formatLakhs(prev.deltaFromActive.revenueLakhs, { showSign: true })},
                                        Profit {formatLakhs(prev.deltaFromActive.profitLakhs, { showSign: true })}
                                      </span>
                                    </p>
                                  ))}
                                </div>
                              )}
                            </div>

                            {entry.highlights.length > 0 && (
                              <ul className="table-detail__notes">
                                {entry.highlights.map((note) => (
                                  <li key={note}>{note}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="table-footnote">
          <span>
            * Single-year YoY figures involving a flagged anomaly year are marked with an asterisk and should not be interpreted without verifying the underlying unit.
          </span>
        </div>
      </div>
    </section>
  );
}
