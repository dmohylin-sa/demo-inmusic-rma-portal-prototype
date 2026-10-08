import { dayjs } from './format.js';

// inMusic serial format from the scoping document:
//   (21)B5 2509 2670 00066  ->  2-char prefix, YYMM, 4-digit product ID, 5-digit unique manufacture no.
// (The spaced example in the scope shows '26700', but the unspaced serial (21)B52509267000066 and the
// Product Database section both give a 4-digit product identifier.)
const RE = /^(?:\(21\))?([A-Z0-9]{2})(\d{2})(\d{2})(\d{4})(\d{5})$/;

export function decodeSerial(raw) {
  if (!raw) return null;
  const s = String(raw).replace(/\s+/g, '').toUpperCase();
  if (s === 'TBA') return { tba: true, valid: false };
  const m = s.match(RE);
  if (!m) return { valid: false };
  const [, prefix, yy, mm, pid, unit] = m;
  const month = Number(mm);
  if (month < 1 || month > 12) return { valid: false };
  const built = dayjs(`20${yy}-${mm}-01`);
  return {
    valid: true,
    prefix,
    pid,
    unit,
    built: built.toISOString(),
    label: `Manufactured: ${built.format('MMMM YYYY')}`,
    parts: { prefix, yymm: `${yy}${mm}`, pid, unit },
  };
}

export function makeSerial(pid, monthsAgo, unit) {
  const d = dayjs().subtract(monthsAgo, 'month');
  return `(21)B5${d.format('YYMM')}${pid}${String(unit).padStart(5, '0')}`;
}

export function prettySerial(raw) {
  const d = decodeSerial(raw);
  if (!d || !d.valid) return raw || '-';
  return `(21)${d.parts.prefix} ${d.parts.yymm} ${d.parts.pid} ${d.parts.unit}`;
}
