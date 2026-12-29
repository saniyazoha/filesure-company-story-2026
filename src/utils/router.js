import { useEffect, useState } from 'react';

export const ROUTES = [
  { key: 'dashboard', path: '#/dashboard', label: 'Dashboard' },
  { key: 'financials', path: '#/financials', label: 'Financials' },
  { key: 'events', path: '#/events', label: 'Events' },
  { key: 'data-quality', path: '#/data-quality', label: 'Data Quality' },
  { key: 'data', path: '#/data', label: 'Data' },
];

const VALID_KEYS = new Set(ROUTES.map((r) => r.key));

export function parseHashRoute(hash = window.location.hash) {
  const cleaned = String(hash || '').replace(/^#\/?/, '').split('?')[0].trim().toLowerCase();
  if (VALID_KEYS.has(cleaned)) {
    return cleaned;
  }
  return 'dashboard';
}

export function getRoutePath(key) {
  const route = ROUTES.find((r) => r.key === key);
  return route ? route.path : '#/dashboard';
}

export function useHashRoute() {
  const [route, setRoute] = useState(() => parseHashRoute());

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(parseHashRoute());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };

    if (!window.location.hash || !VALID_KEYS.has(window.location.hash.replace(/^#\/?/, '').toLowerCase())) {
      window.history.replaceState(null, '', '#/dashboard');
    }

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigate = (nextKey) => {
    const path = getRoutePath(nextKey);
    if (window.location.hash !== path) {
      window.location.hash = path;
    } else {
      setRoute(nextKey);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  return [route, navigate];
}
