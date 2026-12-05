import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

export { dayjs };

export const nowIso = () => new Date().toISOString();
/** An ISO time `days` ago at a fixed-ish hour, so sample data looks current on every visit. */
export const daysAgoIso = (days: number, hour = 10) =>
  dayjs().subtract(days, 'day').hour(hour).minute((days * 17) % 60).second(0).toISOString();
export const hoursAgoIso = (hours: number) => dayjs().subtract(hours, 'hour').toISOString();

export const fmtDate = (iso?: string | null) => (iso ? dayjs(iso).format('DD MMM YYYY') : '-');
export const fmtDateTime = (iso?: string | null) => (iso ? dayjs(iso).format('DD MMM YYYY, HH:mm') : '-');
export const fmtAgo = (iso?: string | null) => (iso ? dayjs(iso).fromNow() : '-');
export const daysSince = (iso?: string | null) => (iso ? Math.max(0, dayjs().diff(dayjs(iso), 'day')) : 0);

export function fmtDuration(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}
export const fmtHours = (seconds: number) => `${(Math.max(0, seconds || 0) / 3600).toFixed(1)} h`;

export const money = (v: number, cur = 'USD') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(v || 0);

export const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

export const uid = (prefix = 'id') => `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
