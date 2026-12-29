import CompanyTimeline from '../components/CompanyTimeline.jsx';

export default function EventsPage({ story }) {
  const events = story.events ?? [];
  const flaggedCount = events.filter((event) => event.isDateFlagged).length;

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header__left">
          <h1 className="page-header__title">Events</h1>
          <p className="page-header__subtitle">
            Complete chronological corporate timeline grouped by year ({events.length} filing{events.length === 1 ? '' : 's'}
            {flaggedCount > 0 ? `, ${flaggedCount} with date inconsistency warning` : ''}).
          </p>
        </div>
      </header>

      <CompanyTimeline events={events} groupByYear showHeader={false} />
    </div>
  );
}
