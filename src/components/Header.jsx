import { formatFYLabel } from '../utils/format.js';

function DownloadIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

export default function Header({ story, onDownloadJson }) {
  const { company, coverage, warningSummary, datasetNote } = story;
  const highCount = warningSummary?.bySeverity?.high ?? 0;
  const totalWarnings = warningSummary?.totalWarnings ?? 0;

  return (
    <header className="dashboard-header">
      <div className="dashboard-header__inner">
        <div className="dashboard-header__identity">
          <div className="dashboard-header__eyebrow">
            <span className="brand-mark" aria-hidden="true">FS</span>
            <span>FileSure · Company Story Dashboard</span>
          </div>
          <h1 className="dashboard-header__company">
            {company || 'Company Filings Analysis'}
          </h1>
          <div className="dashboard-header__meta">
            {coverage?.firstFinancialYear && coverage?.lastFinancialYear && (
              <span>
                {formatFYLabel(coverage.firstFinancialYear)} – {formatFYLabel(coverage.lastFinancialYear)}
              </span>
            )}
            <span className="meta-dot" aria-hidden="true">·</span>
            <span>Normalized to INR lakhs</span>
            <span className="meta-dot" aria-hidden="true">·</span>
            <span>
              {coverage?.reportedYearCount ?? 0} of {coverage?.expectedYearCount ?? 0} years reported
            </span>
          </div>
        </div>

        <div className="dashboard-header__actions">
          {totalWarnings > 0 && (
            <a
              href="#data-quality"
              className={`header-alert-link ${highCount > 0 ? 'header-alert-link--high' : ''}`}
            >
              <AlertIcon />
              <span>
                {totalWarnings} warning{totalWarnings === 1 ? '' : 's'}
                {highCount > 0 ? ` (${highCount} high)` : ''}
              </span>
            </a>
          )}
          <button
            type="button"
            className="btn-primary"
            onClick={onDownloadJson}
          >
            <DownloadIcon />
            <span>Download JSON</span>
          </button>
        </div>
      </div>

      {datasetNote && (
        <div className="dataset-note" role="note">
          <div className="dataset-note__inner">
            <span className="dataset-note__label">Dataset note</span>
            <span>{datasetNote}</span>
          </div>
        </div>
      )}
    </header>
  );
}
