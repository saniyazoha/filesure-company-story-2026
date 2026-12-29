/**
 * Pure display formatting helpers for dashboard UI components.
 * Keeps presentation formatting separate from data processing logic.
 */

const INDIAN_NUMBER_FORMAT = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const INDIAN_INT_FORMAT = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatLakhs(value, { showUnit = true, showSign = false } = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }
  const abs = Math.abs(value);
  const sign = value < 0 ? '−' : showSign && value > 0 ? '+' : '';
  const suffix = showUnit ? ' L' : '';
  return `${sign}₹${INDIAN_NUMBER_FORMAT.format(abs)}${suffix}`;
}

export function formatCompactLakhs(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }
  if (value === 0) return '0';
  const sign = value < 0 ? '−' : '';
  const abs = Math.abs(value);
  if (abs >= 1000) {
    return `${sign}${INDIAN_INT_FORMAT.format(Math.round(abs))}`;
  }
  return `${sign}${abs % 1 === 0 ? abs.toFixed(0) : abs.toFixed(1)}`;
}

export function formatPct(value, { showSign = false, decimals = 2 } = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }
  const sign = value < 0 ? '−' : showSign && value > 0 ? '+' : '';
  return `${sign}${Math.abs(value).toFixed(decimals)}%`;
}

export function formatRawAmount(value, unit) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }
  const formatted =
    unit === 'rupees'
      ? INDIAN_INT_FORMAT.format(value)
      : new Intl.NumberFormat('en-IN', { maximumFractionDigits: 4 }).format(value);
  return unit ? `${formatted} ${unit}` : formatted;
}

export function formatDateLabel(isoDate) {
  if (typeof isoDate !== 'string') return 'Unknown date';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const month = MONTHS[monthIdx];
  if (!month) return isoDate;
  return `${day} ${month} ${year}`;
}

export function formatFYLabel(fy) {
  if (!fy) return '—';
  return `FY ${fy}`;
}

export function humanizeCode(code) {
  if (!code || typeof code !== 'string') return 'Notice';
  return code
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function slugify(text, fallback = 'company-story') {
  if (!text || typeof text !== 'string') return fallback;
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || fallback;
}
