import { dayjs } from './format';

// inMusic serial format from the scoping document:
//   (21)B5 2509 2670 00066 -> 2-char prefix, YYMM, 4-digit product ID, 5-digit unique manufacture number.
const RE = /^(?:\(21\))?([A-Z0-9]{2})(\d{2})(\d{2})(\d{4})(\d{5})$/;

export interface DecodedSerial {
  valid: boolean;
  tba?: boolean;
  prefix?: string;
  pid?: string;
  unit?: string;
  built?: string;
  /** "Manufactured: March 2025" - shown on hover of a serial (WBS row 43). */
  label?: string;
  parts?: { prefix: string; yymm: string; pid: string; unit: string };
}

export function decodeSerial(raw?: string | null): DecodedSerial | null {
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
    valid: true, prefix, pid, unit, built: built.toISOString(),
    label: `Manufactured ${built.format('MMMM YYYY')}`,
    parts: { prefix, yymm: `${yy}${mm}`, pid, unit },
  };
}

export function makeSerial(pid: string, monthsAgo: number, unit: number) {
  const d = dayjs().subtract(monthsAgo, 'month');
  return `(21)B5${d.format('YYMM')}${pid}${String(unit).padStart(5, '0')}`;
}

export function prettySerial(raw?: string | null) {
  const d = decodeSerial(raw);
  if (!d || !d.valid || !d.parts) return raw || '-';
  return `(21)${d.parts.prefix} ${d.parts.yymm} ${d.parts.pid} ${d.parts.unit}`;
}

export const normSerial = (s?: string | null) => String(s || '').replace(/\s+/g, '').toUpperCase();
