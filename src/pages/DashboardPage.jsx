import FinancialChart from '../components/FinancialChart.jsx';
import {
  AlertIcon,
  ArrowRightIcon,
  DownloadIcon,
  FinancialsIcon,
  PercentIcon,
  UsersIcon,
  WalletIcon,
} from '../components/Icons.jsx';
import { formatDateLabel, formatFYLabel, formatLakhs, formatPct } from '../utils/format.js';

export default function DashboardPage({ story, onDownloadJson, onNavigate }) {
  const { company, datasetNote, coverage, headlineMetrics, yearlyStory, events, warningSummary } = story;
  const latestEntry = yearlyStory.find(
    (entry) => entry.financialYear === headlineMetrics.latestReportedFY
  );

  const highWarnings = warningSummary?.bySeverity?.high ?? 0;
  const totalWarnings = warningSummary?.totalWarnings ?? 0;

  // Show only the 4 most recent chronological events on the Dashboard summary
  const recentEvents = [...events].slice(-4).reverse();

  const revenueSub =
    latestEntry?.revenueYoY?.basis === 'single_year'
      ? latestEntry.revenueYoY.isReliable
        ? `${formatPct(latestEntry.revenueYoY.pct, { showSign: true })} vs ${formatFYLabel(latestEntry.revenueYoY.comparedToFY)}`
        : `YoY vs ${formatFYLabel(latestEntry.revenueYoY.comparedToFY)} flagged *`
      : formatFYLabel(headlineMetrics.latestReportedFY);

  const directors = headlineMetrics.currentDirectors ?? [];
  const shareholders = headlineMetrics.latestShareholders;

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header__left">
          <h1 className="page-header__title">Dashboard</h1>
          <p className="page-header__company">{company || 'Company Filings Overview'}</p>
          <p className="page-header__subtitle">
            {coverage?.firstFinancialYear && coverage?.lastFinancialYear
              ? `${formatFYLabel(coverage.firstFinancialYear)} – ${formatFYLabel(coverage.lastFinancialYear)}`
              : 'Filings overview'}
            {' · '}
            {coverage?.reportedYearCount ?? 0} of {coverage?.expectedYearCount ?? 0} financial years reported
            {' · '}
            Values in INR lakhs
          </p>
        </div>

        <button
          type="button"
          className="btn-primary page-header__action"
          onClick={onDownloadJson}
        >
          <DownloadIcon size={16} />
          <span>Download JSON</span>
        </button>
      </header>

      {datasetNote && (
        <div className="info-banner" role="note">
          <span className="info-banner__pill">Dataset note</span>
          <span>{datasetNote}</span>
        </div>
      )}

      {/* Primary KPI summary cards */}
      <section className="summary-kpi-grid" aria-label="Key metrics">
        <article className="kpi-card">
          <div className="kpi-card__head">
            <span className="kpi-card__label">Latest Revenue</span>
            <span className="kpi-icon kpi-icon--purple" aria-hidden="true">
              <FinancialsIcon size={18} />
            </span>
          </div>
          <p className="kpi-card__value">{formatLakhs(headlineMetrics.latestRevenueLakhs)}</p>
          <p className="kpi-card__meta">
            <span>{formatFYLabel(headlineMetrics.latestReportedFY)}</span>
            <span className="meta-dot">·</span>
            <span className={!latestEntry?.revenueYoY?.isReliable && latestEntry?.revenueYoY?.basis === 'single_year' ? 'text-warn' : ''}>
              {revenueSub}
            </span>
          </p>
        </article>

        <article className="kpi-card">
          <div className="kpi-card__head">
            <span className="kpi-card__label">Latest Profit</span>
            <span
              className={`kpi-icon ${typeof headlineMetrics.latestProfitLakhs === 'number' && headlineMetrics.latestProfitLakhs < 0 ? 'kpi-icon--danger' : 'kpi-icon--teal'}`}
              aria-hidden="true"
            >
              <WalletIcon size={18} />
            </span>
          </div>
          <p
            className={`kpi-card__value ${typeof headlineMetrics.latestProfitLakhs === 'number' ? (headlineMetrics.latestProfitLakhs < 0 ? 'text-negative' : 'text-positive') : ''}`}
          >
            {formatLakhs(headlineMetrics.latestProfitLakhs)}
          </p>
          <p className="kpi-card__meta">
            <span>{formatFYLabel(headlineMetrics.latestReportedFY)}</span>
            {latestEntry?.filedDate && (
              <>
                <span className="meta-dot">·</span>
                <span>Filed {formatDateLabel(latestEntry.filedDate)}</span>
              </>
            )}
          </p>
        </article>

        <article className="kpi-card">
          <div className="kpi-card__head">
            <span className="kpi-card__label">Profit Margin</span>
            <span className="kpi-icon kpi-icon--indigo" aria-hidden="true">
              <PercentIcon size={18} />
            </span>
          </div>
          <p className="kpi-card__value">{formatPct(headlineMetrics.latestProfitMarginPct)}</p>
          <p className="kpi-card__meta">
            <span>{formatFYLabel(headlineMetrics.latestReportedFY)}</span>
            {latestEntry?.rawUnit && (
              <>
                <span className="meta-dot">·</span>
                <span>Source: {latestEntry.rawUnit}</span>
              </>
            )}
          </p>
        </article>

        <article
          className={`kpi-card kpi-card--interactive ${highWarnings > 0 ? 'kpi-card--alert' : ''}`}
        >
          <div className="kpi-card__head">
            <span className="kpi-card__label">Data Quality Warnings</span>
            <span
              className={`kpi-icon ${highWarnings > 0 ? 'kpi-icon--danger' : 'kpi-icon--amber'}`}
              aria-hidden="true"
            >
              <AlertIcon size={18} />
            </span>
          </div>
          <p className="kpi-card__value">{totalWarnings}</p>
          <p className="kpi-card__meta">
            <span className={highWarnings > 0 ? 'text-negative' : ''}>
              {highWarnings} high severity
            </span>
            <span className="meta-dot">·</span>
            <button
              type="button"
              className="inline-nav-link"
              onClick={() => onNavigate('data-quality')}
            >
              Review
            </button>
          </p>
        </article>
      </section>

      {/* Main summary grid: Compact Chart + Recent Events Preview */}
      <div className="dashboard-grid">
        <div className="dashboard-grid__chart">
          <FinancialChart
            yearlyStory={yearlyStory}
            compact
            title="Financial Trend"
            subtitle="As-reported revenue and profit by financial year (INR lakhs)."
            headerAction={
              <button
                type="button"
                className="btn-ghost"
                onClick={() => onNavigate('financials')}
              >
                <span>View Financials</span>
                <ArrowRightIcon size={15} />
              </button>
            }
          />
        </div>

        <section className="section dashboard-grid__events" aria-labelledby="recent-events-heading">
          <div className="section__header section__header--row">
            <div>
              <h2 id="recent-events-heading" className="section__title">Recent Events</h2>
              <p className="section__subtitle">Latest {recentEvents.length} corporate filings.</p>
            </div>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => onNavigate('events')}
            >
              <span>All Events</span>
              <ArrowRightIcon size={15} />
            </button>
          </div>

          <div className="card recent-events-card">
            {recentEvents.length === 0 ? (
              <p className="empty-inline">No corporate events recorded.</p>
            ) : (
              <ul className="recent-events-list">
                {recentEvents.map((event) => (
                  <li key={`${event.id ?? 'ev'}-${event.sourceIndex}`} className="recent-event-item">
                    <div className="recent-event-item__top">
                      <span className={`badge ${event.isDateFlagged ? 'badge--danger' : 'badge--info'}`}>
                        {event.form ?? 'Filing'}
                      </span>
                      <span className="recent-event-item__date">
                        {formatDateLabel(event.filedDate)}
                      </span>
                    </div>
                    <p className="recent-event-item__summary">{event.summary}</p>
                    <span className="mono recent-event-item__id">{event.id ?? '—'}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Compact Company Overview Snapshot */}
      <section className="card snapshot-strip" aria-label="Company overview snapshot">
        <div className="snapshot-item">
          <span className="snapshot-item__icon" aria-hidden="true">
            <UsersIcon size={17} />
          </span>
          <div>
            <span className="snapshot-item__label">Current Directors</span>
            <p className="snapshot-item__value">
              {directors.length > 0 ? directors.join(', ') : 'Not reported'}
            </p>
          </div>
        </div>

        <div className="snapshot-divider" aria-hidden="true" />

        <div className="snapshot-item">
          <div>
            <span className="snapshot-item__label">Latest Reported Shareholders</span>
            <p className="snapshot-item__value">
              {shareholders
                ? `${shareholders.shareholders} (${formatFYLabel(shareholders.financialYear)})`
                : 'Not reported'}
            </p>
          </div>
        </div>

        <div className="snapshot-divider" aria-hidden="true" />

        <div className="snapshot-item">
          <div>
            <span className="snapshot-item__label">Total Equity Raised</span>
            <p className="snapshot-item__value">
              {headlineMetrics.totalEquityRaisedLakhs !== null
                ? formatLakhs(headlineMetrics.totalEquityRaisedLakhs)
                : 'Not reported'}
            </p>
          </div>
        </div>

        <div className="snapshot-item snapshot-item--cta">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onNavigate('data')}
          >
            <span>Explore Dataset</span>
            <ArrowRightIcon size={15} />
          </button>
        </div>
      </section>
    </div>
  );
}
