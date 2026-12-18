const DEFAULT_LOCALE = 'en-US';
const EMPTY_FALLBACK = '—';

function parseValidDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatEnumLabel(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return EMPTY_FALLBACK;
  }
  return value
    .trim()
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatDateTime(value) {
  const date = parseValidDate(value);
  if (!date) return EMPTY_FALLBACK;
  return date.toLocaleString(DEFAULT_LOCALE, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(value) {
  const date = parseValidDate(value);
  if (!date) return EMPTY_FALLBACK;
  return date.toLocaleDateString(DEFAULT_LOCALE, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
