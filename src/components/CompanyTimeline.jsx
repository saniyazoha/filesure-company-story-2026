import { useMemo, useState } from 'react';
import { formatDateLabel, formatFYLabel } from '../utils/format.js';

const CATEGORY_MAP = {
  incorporation: 'Board & Governance',
  'director joined': 'Board & Governance',
  'director left': 'Board & Governance',
  'share allotment': 'Capital & Debt',
  'loan registered': 'Capital & Debt',
  'loan repaid': 'Capital & Debt',
  'annual return': 'Annual Returns',
};

const FILTER_OPTIONS = [
  'All',
  'Board & Governance',
  'Capital & Debt',
  'Annual Returns',
];

function getEventTone(formNormalized, isDateFlagged) {
  if (isDateFlagged) return 'flagged';
  if (formNormalized === 'incorporation' || formNormalized === 'share allotment') return 'accent';
  if (formNormalized === 'loan registered' || formNormalized === 'loan repaid') return 'navy';
  if (formNormalized === 'director joined') return 'positive';
  if (formNormalized === 'director left') return 'muted';
  return 'default';
}

function getCalendarYear(isoDate) {
  if (typeof isoDate === 'string' && /^\d{4}-/.test(isoDate)) {
    return isoDate.slice(0, 4);
  }
  return 'Undated';
}

export default function CompanyTimeline({
  events,
  groupByYear = false,
  showHeader = true,
}) {
  const [selectedCategory, setSelectedCategory] = useState('All');

  const filteredEvents = useMemo(() => {
    if (selectedCategory === 'All') return events;
    return events.filter((event) => CATEGORY_MAP[event.formNormalized] === selectedCategory);
  }, [events, selectedCategory]);

  const groupedByYear = useMemo(() => {
    if (!groupByYear) return null;
    const map = new Map();
    for (const event of filteredEvents) {
      const year = getCalendarYear(event.filedDate);
      const list = map.get(year);
      if (list) list.push(event);
      else map.set(year, [event]);
    }
    return [...map.entries()];
  }, [filteredEvents, groupByYear]);

  const renderEventList = (list) => (
    <ol className="timeline">
      {list.map((event) => {
        const tone = getEventTone(event.formNormalized, event.isDateFlagged);
        const dateWarning = event.warnings.find(
          (w) =>
            w.code === 'INCONSISTENT_EVENT_DATE' ||
            w.code === 'EVENT_BEFORE_INCORPORATION' ||
            w.code === 'INVALID_DATE'
        );

        return (
          <li
            key={`${event.id ?? 'ev'}-${event.sourceIndex}`}
            className={`timeline-item ${event.isDateFlagged ? 'timeline-item--flagged' : ''}`}
          >
            <div className="timeline-item__date">
              <span className="timeline-date-text">{formatDateLabel(event.filedDate)}</span>
              {event.financialYear && (
                <span className="cell-sub">{formatFYLabel(event.financialYear)}</span>
              )}
            </div>

            <div className="timeline-item__rail" aria-hidden="true">
              <span className={`timeline-dot timeline-dot--${tone}`} />
            </div>

            <div className="timeline-item__body">
              <div className="timeline-item__top">
                <span className={`badge badge--event-${tone}`}>
                  {event.form ?? 'Filing'}
                </span>
                <span className="mono timeline-item__id">{event.id ?? '—'}</span>
                {event.isDateFlagged && (
                  <span className="badge badge--danger">Date inconsistency</span>
                )}
              </div>
              <p className="timeline-item__summary">{event.summary}</p>
              {dateWarning && (
                <p className="timeline-item__warning">
                  {dateWarning.message} <em>(Original date preserved.)</em>
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );

  return (
    <section aria-labelledby={showHeader ? 'timeline-heading' : undefined} className="section">
      <div className="section__header section__header--row">
        {showHeader ? (
          <div>
            <h2 id="timeline-heading" className="section__title">Company Timeline</h2>
            <p className="section__subtitle">
              Corporate filings ordered chronologically by normalized filing date.
            </p>
          </div>
        ) : (
          <span className="filter-count-label">
            Showing {filteredEvents.length} of {events.length} event{events.length === 1 ? '' : 's'}
          </span>
        )}

        <div className="filter-pills" role="group" aria-label="Filter timeline events">
          {FILTER_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              className={`filter-pill ${selectedCategory === option ? 'is-active' : ''}`}
              onClick={() => setSelectedCategory(option)}
              aria-pressed={selectedCategory === option}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {filteredEvents.length === 0 ? (
        <div className="card timeline-card">
          <p className="empty-inline">No corporate events found for the selected filter.</p>
        </div>
      ) : groupByYear && groupedByYear ? (
        <div className="timeline-groups">
          {groupedByYear.map(([year, yearEvents]) => (
            <div key={year} className="card timeline-year-card">
              <div className="timeline-year-card__header">
                <span className="timeline-year-pill">{year}</span>
                <span className="timeline-year-count">
                  {yearEvents.length} event{yearEvents.length === 1 ? '' : 's'}
                </span>
              </div>
              {renderEventList(yearEvents)}
            </div>
          ))}
        </div>
      ) : (
        <div className="card timeline-card">{renderEventList(filteredEvents)}</div>
      )}
    </section>
  );
}
