import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime.js';

dayjs.extend(relativeTime);

export { dayjs };

export const nowIso = () => new Date().toISOString();
export const daysAgoIso = (days, hour = 10) =>
  dayjs().subtract(days, 'day').hour(hour).minute((days * 17) % 60).second(0).toISOString();

export const fmtDate = (iso) => (iso ? dayjs(iso).format('DD MMM YYYY') : '-');
export const fmtDateTime = (iso) => (iso ? dayjs(iso).format('DD MMM YYYY, HH:mm') : '-');
export const fmtAgo = (iso) => (iso ? dayjs(iso).fromNow() : '-');
export const daysSince = (iso) => (iso ? Math.max(0, dayjs().diff(dayjs(iso), 'day')) : 0);

export function fmtDuration(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(sec)}`;
}

export const fmtHours = (seconds) => `${(Math.max(0, seconds || 0) / 3600).toFixed(1)} h`;

export const money = (v, cur = 'USD') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(v || 0);

export const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

export const uid = (prefix = 'id') => `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
