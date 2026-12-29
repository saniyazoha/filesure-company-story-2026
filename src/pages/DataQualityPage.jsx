import DataQualityPanel from '../components/DataQualityPanel.jsx';

export default function DataQualityPage({ story }) {
  const byCode = story.warningSummary?.byCode ?? {};
  const duplicateCount = (byCode.DUPLICATE_FILING ?? 0) + (byCode.CONFLICTING_DUPLICATE_ID ?? 0);
  const missingFyCount = story.coverage?.missingYears?.length ?? 0;
  const revisedCount = (byCode.REVISED_ACCOUNTS ?? 0) + (byCode.CONFLICTING_ACCOUNTS ?? 0);
  const dateIssueCount =
    (byCode.INCONSISTENT_EVENT_DATE ?? 0) +
    (byCode.EVENT_BEFORE_INCORPORATION ?? 0) +
    (byCode.INVALID_DATE ?? 0) +
    (byCode.NON_ISO_DATE ?? 0);
  const unitAnomalyCount =
    (byCode.SUSPECTED_UNIT_MISMATCH ?? 0) +
    (byCode.INVALID_OR_UNKNOWN_UNIT ?? 0) +
    (byCode.UNUSUAL_REVENUE_CHANGE ?? 0);
  const missingReturnCount = story.coverage?.missingAnnualReturnYears?.length ?? 0;

  const categories = [
    { label: 'Duplicate Records', value: duplicateCount, tone: duplicateCount > 0 ? 'high' : 'ok' },
    { label: 'Missing FY Accounts', value: missingFyCount, tone: missingFyCount > 0 ? 'medium' : 'ok' },
    { label: 'Revised / Conflicting', value: revisedCount, tone: revisedCount > 0 ? 'medium' : 'ok' },
    { label: 'Date Issues', value: dateIssueCount, tone: dateIssueCount > 0 ? 'high' : 'ok' },
    { label: 'Unit / Value Anomalies', value: unitAnomalyCount, tone: unitAnomalyCount > 0 ? 'high' : 'ok' },
    { label: 'Missing Annual Returns', value: missingReturnCount, tone: missingReturnCount > 0 ? 'low' : 'ok' },
  ];

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header__left">
          <h1 className="page-header__title">Data Quality</h1>
          <p className="page-header__subtitle">
            Complete validation audit for duplicates, missing years, revisions, date contradictions, and suspected unit anomalies.
          </p>
        </div>
      </header>

      <section className="quality-stat-grid" aria-label="Issue category breakdown">
        {categories.map((cat) => (
          <article key={cat.label} className={`mini-stat-card mini-stat-card--${cat.tone}`}>
            <span className="mini-stat-card__label">{cat.label}</span>
            <strong className="mini-stat-card__value">{cat.value}</strong>
          </article>
        ))}
      </section>

      <DataQualityPanel
        warnings={story.warnings}
        warningSummary={story.warningSummary}
        auditTrail={story.auditTrail}
        showHeader={false}
      />
    </div>
  );
}
