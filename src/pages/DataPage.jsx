import { useMemo, useState } from 'react';
import { CheckIcon, CopyIcon, DownloadIcon, SearchIcon } from '../components/Icons.jsx';

const DATASETS = [
  { key: 'story', label: 'Processed Story' },
  { key: 'warnings', label: 'Warnings' },
  { key: 'audit', label: 'Audit Trail' },
  { key: 'raw', label: 'Raw Filings (read-only)' },
];

export default function DataPage({ story, rawData, onDownloadJson }) {
  const [activeDataset, setActiveDataset] = useState('story');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [copied, setCopied] = useState(false);

  const previewPayload = useMemo(() => {
    const q = query.trim().toLowerCase();

    if (activeDataset === 'warnings') {
      let items = story.warnings ?? [];
      if (statusFilter !== 'all') {
        items = items.filter((w) => w.severity === statusFilter);
      }
      if (q) {
        items = items.filter((w) => JSON.stringify(w).toLowerCase().includes(q));
      }
      return items;
    }

    if (activeDataset === 'audit') {
      let items = story.auditTrail ?? [];
      if (statusFilter !== 'all') {
        items = items.filter((a) => a.stage === statusFilter);
      }
      if (q) {
        items = items.filter((a) => JSON.stringify(a).toLowerCase().includes(q));
      }
      return items;
    }

    if (activeDataset === 'raw') {
      if (!rawData) return null;
      const filings = Array.isArray(rawData.filings) ? rawData.filings : [];
      if (!q) return rawData;
      return {
        ...rawData,
        filings: filings.filter((f) => JSON.stringify(f).toLowerCase().includes(q)),
      };
    }

    // Default: Processed Story (with optional FY status filter / search on yearlyStory)
    if (statusFilter === 'all' && !q) {
      return story;
    }

    let filteredYears = story.yearlyStory ?? [];
    if (statusFilter !== 'all') {
      filteredYears = filteredYears.filter((y) => y.status === statusFilter);
    }
    if (q) {
      filteredYears = filteredYears.filter((y) => JSON.stringify(y).toLowerCase().includes(q));
    }

    return {
      ...story,
      yearlyStory: filteredYears,
      events: q
        ? (story.events ?? []).filter((e) => JSON.stringify(e).toLowerCase().includes(q))
        : story.events,
      warnings: q
        ? (story.warnings ?? []).filter((w) => JSON.stringify(w).toLowerCase().includes(q))
        : story.warnings,
    };
  }, [activeDataset, query, statusFilter, story, rawData]);

  const jsonText = useMemo(
    () => JSON.stringify(previewPayload, null, 2),
    [previewPayload]
  );

  const byteSize = useMemo(() => {
    const bytes = new Blob([jsonText]).size;
    return bytes >= 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${bytes} B`;
  }, [jsonText]);

  const handleTabChange = (key) => {
    setActiveDataset(key);
    setStatusFilter('all');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const filterOptions =
    activeDataset === 'warnings'
      ? [
          { key: 'all', label: 'All' },
          { key: 'high', label: 'High' },
          { key: 'medium', label: 'Medium' },
          { key: 'low', label: 'Low' },
        ]
      : activeDataset === 'audit'
        ? [
            { key: 'all', label: 'All' },
            { key: 'normalize', label: 'Normalize' },
            { key: 'validate', label: 'Validate' },
            { key: 'story', label: 'Story' },
          ]
        : activeDataset === 'story'
          ? [
              { key: 'all', label: 'All FYs' },
              { key: 'reported', label: 'Reported' },
              { key: 'revised', label: 'Revised' },
              { key: 'flagged', label: 'Flagged' },
              { key: 'missing', label: 'Missing' },
            ]
          : [];

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header__left">
          <h1 className="page-header__title">Data</h1>
          <p className="page-header__subtitle">
            Inspect the processed company story JSON, validation logs, audit trail, or read-only source filings.
          </p>
        </div>

        <div className="page-header__actions-row">
          <button
            type="button"
            className="btn-secondary"
            onClick={handleCopy}
          >
            {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
            <span>{copied ? 'Copied' : 'Copy JSON'}</span>
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={onDownloadJson}
          >
            <DownloadIcon size={16} />
            <span>Download JSON</span>
          </button>
        </div>
      </header>

      <div className="card data-controls-card">
        <div className="data-controls-top">
          <div className="segmented-control" role="tablist" aria-label="Dataset view">
            {DATASETS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeDataset === tab.key}
                className={`segmented-control__btn ${activeDataset === tab.key ? 'is-active' : ''}`}
                onClick={() => handleTabChange(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="search-field">
            <SearchIcon size={15} className="search-field__icon" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search JSON…"
              aria-label="Search JSON preview"
            />
          </div>
        </div>

        {filterOptions.length > 0 && (
          <div className="filter-pills" role="group" aria-label="Filter displayed records">
            {filterOptions.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`filter-pill ${statusFilter === opt.key ? 'is-active' : ''}`}
                onClick={() => setStatusFilter(opt.key)}
                aria-pressed={statusFilter === opt.key}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <section className="card json-viewer-card" aria-label="JSON data preview">
        <div className="json-viewer-card__bar">
          <span className="mono json-viewer-card__title">
            {activeDataset === 'raw' ? 'public/filings.json (unmodified)' : `${DATASETS.find((d) => d.key === activeDataset)?.label}`}
          </span>
          <span className="json-viewer-card__meta">
            {byteSize} · {jsonText.split('\n').length} lines
          </span>
        </div>
        <pre className="json-viewer-pre"><code>{jsonText}</code></pre>
      </section>
    </div>
  );
}
