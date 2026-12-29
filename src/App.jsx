import { useCallback, useEffect, useState } from 'react';
import { processCompanyFilings } from './utils/story.js';
import { slugify } from './utils/format.js';
import Header from './components/Header.jsx';
import OverviewCards from './components/OverviewCards.jsx';
import FinancialChart from './components/FinancialChart.jsx';
import FinancialTable from './components/FinancialTable.jsx';
import CompanyTimeline from './components/CompanyTimeline.jsx';
import DataQualityPanel from './components/DataQualityPanel.jsx';

export default function App() {
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [story, setStory] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  const loadFilings = useCallback(async (signal) => {
    setStatus('loading');
    setErrorMessage('');
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}filings.json`, {
        signal,
      });
      if (!response.ok) {
        throw new Error(`Unable to load filings.json (HTTP ${response.status}).`);
      }
      const rawData = await response.json();
      const { story: processedStory } = processCompanyFilings(rawData);
      setStory(processedStory);
      setStatus('ready');
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setErrorMessage(
        err instanceof Error ? err.message : 'An unexpected error occurred while processing filings.'
      );
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadFilings(controller.signal);
    return () => controller.abort();
  }, [loadFilings]);

  const handleDownloadJson = useCallback(() => {
    if (!story) return;
    const filename = `${slugify(story.company)}-story.json`;
    const blob = new Blob([JSON.stringify(story, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [story]);

  if (status === 'loading') {
    return (
      <div className="state-shell">
        <div className="state-card" role="status" aria-live="polite">
          <div className="spinner" aria-hidden="true" />
          <h1>Loading Company Story</h1>
          <p>Normalizing, validating, and analyzing filings data…</p>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="state-shell">
        <div className="state-card state-card--error" role="alert">
          <h1>Unable to load filings</h1>
          <p>{errorMessage}</p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => loadFilings()}
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!story || story.isEmpty) {
    return (
      <div className="state-shell">
        <div className="state-card">
          <h1>No filings available</h1>
          <p>
            <code>public/filings.json</code> does not contain any valid company filing records yet.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Header story={story} onDownloadJson={handleDownloadJson} />

      <main className="dashboard-main">
        <OverviewCards story={story} />
        <FinancialChart yearlyStory={story.yearlyStory} />
        <FinancialTable yearlyStory={story.yearlyStory} />
        <CompanyTimeline events={story.events} />
        <DataQualityPanel
          warnings={story.warnings}
          warningSummary={story.warningSummary}
          auditTrail={story.auditTrail}
        />
      </main>

      <footer className="dashboard-footer">
        <div className="dashboard-footer__inner">
          <span>{story.company ?? 'Company Story Dashboard'} · Generated via FileSure data pipeline</span>
          <span>All monetary amounts displayed in INR lakhs · Source data unmodified</span>
        </div>
      </footer>
    </div>
  );
}
