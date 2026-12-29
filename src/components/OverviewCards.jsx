import { formatFYLabel, formatLakhs, formatPct } from '../utils/format.js';

export default function OverviewCards({ story }) {
  const { headlineMetrics, yearlyStory } = story;
  const latestEntry = yearlyStory.find(
    (entry) => entry.financialYear === headlineMetrics.latestReportedFY
  );
  const latestMargin = headlineMetrics.latestProfitMarginPct;
  const latestProfit = headlineMetrics.latestProfitLakhs;
  const directors = headlineMetrics.currentDirectors ?? [];
  const shareholders = headlineMetrics.latestShareholders;

  const revenueSub = latestEntry?.revenueYoY?.basis === 'single_year'
    ? latestEntry.revenueYoY.isReliable
      ? `${formatPct(latestEntry.revenueYoY.pct, { showSign: true })} vs ${formatFYLabel(latestEntry.revenueYoY.comparedToFY)}`
      : `YoY vs ${formatFYLabel(latestEntry.revenueYoY.comparedToFY)} flagged (prior anomaly)`
    : formatFYLabel(headlineMetrics.latestReportedFY);

  const profitTone =
    typeof latestProfit === 'number'
      ? latestProfit < 0
        ? 'metric-card__value--negative'
        : 'metric-card__value--positive'
      : '';

  const cards = [
    {
      label: 'Latest Reported Revenue',
      value: formatLakhs(headlineMetrics.latestRevenueLakhs),
      sub: `${formatFYLabel(headlineMetrics.latestReportedFY)} · ${revenueSub}`,
      flag: headlineMetrics.latestHasAnomaly ? 'Flagged anomaly' : null,
      tone: '',
    },
    {
      label: 'Latest Reported Profit',
      value: formatLakhs(latestProfit),
      sub: latestEntry?.filedDate
        ? `${formatFYLabel(headlineMetrics.latestReportedFY)} · Filed ${latestEntry.filedDate}`
        : formatFYLabel(headlineMetrics.latestReportedFY),
      flag: headlineMetrics.latestHasAnomaly ? 'Flagged anomaly' : null,
      tone: profitTone,
    },
    {
      label: 'Profit Margin',
      value: formatPct(latestMargin),
      sub: latestEntry?.rawUnit
        ? `${formatFYLabel(headlineMetrics.latestReportedFY)} · Source unit: ${latestEntry.rawUnit}`
        : formatFYLabel(headlineMetrics.latestReportedFY),
      flag: null,
      tone: typeof latestMargin === 'number' && latestMargin < 0 ? 'metric-card__value--negative' : '',
    },
    {
      label: 'Current Directors',
      value: directors.length > 0 ? directors.join(', ') : 'Not reported',
      sub: directors.length > 0 ? `${directors.length} active director${directors.length === 1 ? '' : 's'} (per filings)` : 'No board filings found',
      isText: true,
      flag: null,
      tone: '',
    },
    {
      label: 'Latest Shareholders',
      value: shareholders ? String(shareholders.shareholders) : 'Not reported',
      sub: shareholders
        ? `As of ${formatFYLabel(shareholders.financialYear)} (${shareholders.filingId})`
        : 'No annual return filings found',
      flag: null,
      tone: '',
    },
    {
      label: 'Total Equity Raised',
      value:
        headlineMetrics.totalEquityRaisedLakhs !== null
          ? formatLakhs(headlineMetrics.totalEquityRaisedLakhs)
          : 'Not reported',
      sub: 'Cumulative from share allotment filings',
      flag: null,
      tone: '',
    },
  ];

  return (
    <section aria-labelledby="overview-heading" className="section">
      <div className="section__header">
        <h2 id="overview-heading" className="section__title">Overview</h2>
        <p className="section__subtitle">
          Key headline metrics derived strictly from active normalized filings.
        </p>
      </div>
      <div className="kpi-grid">
        {cards.map((card) => (
          <article key={card.label} className="metric-card">
            <div className="metric-card__top">
              <span className="metric-card__label">{card.label}</span>
              {card.flag && (
                <span className="badge badge--warning">{card.flag}</span>
              )}
            </div>
            <p
              className={`metric-card__value ${card.isText ? 'metric-card__value--text' : ''} ${card.tone}`}
            >
              {card.value}
            </p>
            <p className="metric-card__sub">{card.sub}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
