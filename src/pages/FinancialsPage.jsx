import FinancialChart from '../components/FinancialChart.jsx';
import TrendLineChart from '../components/TrendLineChart.jsx';
import FinancialTable from '../components/FinancialTable.jsx';
import { formatFYLabel, formatLakhs } from '../utils/format.js';

export default function FinancialsPage({ story }) {
  const { coverage, headlineMetrics, yearlyStory } = story;
  const revisedCount = yearlyStory.filter((entry) => entry.isRevised).length;
  const flaggedCount = yearlyStory.filter((entry) => entry.hasAnomaly).length;
  const missingCount = coverage?.missingYears?.length ?? 0;

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header__left">
          <h1 className="page-header__title">Financials</h1>
          <p className="page-header__subtitle">
            Detailed yearly revenue, profit, margins, YoY growth, and unit-normalized history in INR lakhs.
          </p>
        </div>
      </header>

      <section className="mini-stat-grid" aria-label="Financial summary highlights">
        <article className="mini-stat-card">
          <span className="mini-stat-card__label">Peak Unflagged Revenue</span>
          <strong className="mini-stat-card__value">
            {headlineMetrics.peakRevenue
              ? formatLakhs(headlineMetrics.peakRevenue.revenueLakhs)
              : '—'}
          </strong>
          <span className="mini-stat-card__sub">
            {headlineMetrics.peakRevenue
              ? `${formatFYLabel(headlineMetrics.peakRevenue.financialYear)} (${headlineMetrics.peakRevenue.filingId})`
              : 'No unflagged filings'}
          </span>
        </article>

        <article className="mini-stat-card">
          <span className="mini-stat-card__label">Reported Financial Years</span>
          <strong className="mini-stat-card__value">
            {coverage?.reportedYearCount ?? 0} / {coverage?.expectedYearCount ?? 0}
          </strong>
          <span className="mini-stat-card__sub">
            {missingCount > 0 ? `${missingCount} missing FY gap(s)` : 'Continuous coverage'}
          </span>
        </article>

        <article className="mini-stat-card">
          <span className="mini-stat-card__label">Revised Active Filings</span>
          <strong className="mini-stat-card__value">{revisedCount}</strong>
          <span className="mini-stat-card__sub">
            Explicitly revised accounts used as active
          </span>
        </article>

        <article className="mini-stat-card">
          <span className="mini-stat-card__label">Flagged Financial Years</span>
          <strong className={`mini-stat-card__value ${flaggedCount > 0 ? 'text-warn' : ''}`}>
            {flaggedCount}
          </strong>
          <span className="mini-stat-card__sub">
            Displayed as reported without silent correction
          </span>
        </article>
      </section>

      <FinancialChart
        yearlyStory={yearlyStory}
        title="Revenue & Profit Comparison"
        subtitle="Switch between combined view and Profit Focus to inspect net losses and small margins."
      />

      <TrendLineChart yearlyStory={yearlyStory} />

      <FinancialTable yearlyStory={yearlyStory} />
    </div>
  );
}
