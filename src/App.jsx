import { useCallback, useEffect, useState } from 'react';
import { processCompanyFilings } from './utils/story.js';
import { slugify } from './utils/format.js';
import { ROUTES, useHashRoute } from './utils/router.js';
import Sidebar from './components/Sidebar.jsx';
import { BrandLogoIcon, MenuIcon } from './components/Icons.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import FinancialsPage from './pages/FinancialsPage.jsx';
import EventsPage from './pages/EventsPage.jsx';
import DataQualityPage from './pages/DataQualityPage.jsx';
import DataPage from './pages/DataPage.jsx';

export default function App() {
  const [route, navigate] = useHashRoute();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [story, setStory] = useState(null);
  const [rawData, setRawData] = useState(null);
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
      const fetchedRaw = await response.json();
      const { story: processedStory } = processCompanyFilings(fetchedRaw);
      setRawData(fetchedRaw);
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

  const activeRouteMeta = ROUTES.find((r) => r.key === route) ?? ROUTES[0];
  const warningCount = story.warningSummary?.totalWarnings ?? 0;
  const highWarningCount = story.warningSummary?.bySeverity?.high ?? 0;

  let activePage = null;
  switch (route) {
    case 'financials':
      activePage = <FinancialsPage story={story} />;
      break;
    case 'events':
      activePage = <EventsPage story={story} />;
      break;
    case 'data-quality':
      activePage = <DataQualityPage story={story} />;
      break;
    case 'data':
      activePage = (
        <DataPage
          story={story}
          rawData={rawData}
          onDownloadJson={handleDownloadJson}
        />
      );
      break;
    case 'dashboard':
    default:
      activePage = (
        <DashboardPage
          story={story}
          onDownloadJson={handleDownloadJson}
          onNavigate={navigate}
        />
      );
      break;
  }

  return (
    <div className="workspace-layout">
      <Sidebar
        activeRoute={route}
        onNavigate={navigate}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        company={story.company}
        warningCount={warningCount}
        highWarningCount={highWarningCount}
      />

      <div className="workspace-content">
        {/* Compact mobile/tablet top bar with collapsible sidebar toggle */}
        <div className="mobile-topbar">
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={sidebarOpen}
          >
            <MenuIcon size={20} />
          </button>
          <div className="mobile-topbar__brand">
            <span className="sidebar__logo sidebar__logo--sm" aria-hidden="true">
              <BrandLogoIcon size={16} />
            </span>
            <span className="mobile-topbar__title">
              FileSure · {activeRouteMeta.label}
            </span>
          </div>
        </div>

        <main className="workspace-main">{activePage}</main>

        <footer className="workspace-footer">
          <div className="workspace-footer__inner">
            <span>{story.company ?? 'FileSure Company Story'} · Multi-page analytics workspace</span>
            <span>All monetary amounts in INR lakhs · Source data unmodified</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
