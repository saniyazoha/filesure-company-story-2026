import { useEffect } from 'react';
import { ROUTES } from '../utils/router.js';
import {
  BrandLogoIcon,
  CloseIcon,
  DashboardIcon,
  DataIcon,
  EventsIcon,
  FinancialsIcon,
  QualityIcon,
} from './Icons.jsx';

const ROUTE_ICONS = {
  dashboard: DashboardIcon,
  financials: FinancialsIcon,
  events: EventsIcon,
  'data-quality': QualityIcon,
  data: DataIcon,
};

export default function Sidebar({
  activeRoute,
  onNavigate,
  isOpen,
  onClose,
  company,
  warningCount,
  highWarningCount,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleLinkClick = (event, key) => {
    event.preventDefault();
    onNavigate(key);
    onClose();
  };

  return (
    <>
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${isOpen ? 'sidebar--open' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar__brand">
          <div className="sidebar__brand-group">
            <span className="sidebar__logo" aria-hidden="true">
              <BrandLogoIcon size={20} />
            </span>
            <div className="sidebar__brand-text">
              <span className="sidebar__brand-name">FileSure</span>
              <span className="sidebar__brand-sub">Company Story</span>
            </div>
          </div>
          <button
            type="button"
            className="sidebar__close-btn"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <nav className="sidebar__nav">
          <span className="sidebar__section-label">Analytics</span>
          <ul className="sidebar__menu">
            {ROUTES.map((item) => {
              const Icon = ROUTE_ICONS[item.key] ?? DashboardIcon;
              const isActive = activeRoute === item.key;
              const showBadge = item.key === 'data-quality' && warningCount > 0;

              return (
                <li key={item.key}>
                  <a
                    href={item.path}
                    className={`sidebar__link ${isActive ? 'is-active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={(event) => handleLinkClick(event, item.key)}
                  >
                    <Icon size={18} className="sidebar__link-icon" />
                    <span className="sidebar__link-label">{item.label}</span>
                    {showBadge && (
                      <span
                        className={`sidebar__badge ${highWarningCount > 0 ? 'sidebar__badge--high' : ''}`}
                        title={`${warningCount} validation warning(s)`}
                      >
                        {warningCount}
                      </span>
                    )}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="sidebar__footer">
          <div className="sidebar__company-card">
            <span className="sidebar__company-label">Active company</span>
            <span className="sidebar__company-name">
              {company || 'Company Filings'}
            </span>
            <span className="sidebar__company-meta">Units in INR lakhs</span>
          </div>
        </div>
      </aside>
    </>
  );
}
