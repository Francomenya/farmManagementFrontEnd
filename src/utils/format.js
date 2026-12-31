import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { TIMEZONE, CURRENCY } from '../config';

dayjs.extend(utc);
dayjs.extend(timezone);

const DASH = '—';
const isNil = (v) => v === null || v === undefined || v === '' || Number.isNaN(Number(v));
const nf = (min, max) => new Intl.NumberFormat('en-KE', { minimumFractionDigits: min, maximumFractionDigits: max });

export const fmtNumber = (v, d = 0) => (isNil(v) ? DASH : nf(d, d).format(Number(v)));
export const fmtMoney = (v) => (isNil(v) ? DASH : `${CURRENCY} ${nf(2, 2).format(Number(v))}`);
export function fmtMoneyCompact(v) {
  if (isNil(v)) return DASH;
  const n = Number(v), a = Math.abs(n);
  if (a >= 1e9) return `${CURRENCY} ${(n / 1e9).toFixed(1)}B`;
  if (a >= 1e6) return `${CURRENCY} ${(n / 1e6).toFixed(1)}M`;
  if (a >= 1e3) return `${CURRENCY} ${(n / 1e3).toFixed(1)}K`;
  return `${CURRENCY} ${nf(0, 0).format(n)}`;
}
export const fmtKg = (v) => (isNil(v) ? DASH : `${nf(0, 1).format(Number(v))} kg`);
export const fmtAcres = (v) => (isNil(v) ? DASH : `${nf(0, 2).format(Number(v))} ac`);
export const fmtPercent = (v, d = 1) => (isNil(v) ? DASH : `${Number(v).toFixed(d)}%`); // API gives 0-100
export const fmtTemp = (v) => (isNil(v) ? DASH : `${Number(v).toFixed(1)}°C`);
export const fmtMm = (v) => (isNil(v) ? DASH : `${Number(v).toFixed(1)} mm`);

// Date-only strings (YYYY-MM-DD) are formatted as-is, never shifted by timezone.
export function fmtDate(v) {
  if (!v) return DASH;
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return dayjs(v).format('D MMM YYYY');
  const d = dayjs(v);
  return d.isValid() ? d.tz(TIMEZONE).format('D MMM YYYY') : DASH;
}
export function fmtDateTime(v) {
  if (!v) return DASH;
  const s = typeof v === 'string' && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(v) ? `${v.replace(' ', 'T')}Z` : v;
  const d = dayjs(s);
  return d.isValid() ? d.tz(TIMEZONE).format('D MMM YYYY, HH:mm') : DASH;
}
export const todayNairobi = () => dayjs().tz(TIMEZONE).format('YYYY-MM-DD');
export const addDays = (date, n) => dayjs(date).add(n, 'day').format('YYYY-MM-DD');
export const startOfMonth = (date = todayNairobi()) => dayjs(date).startOf('month').format('YYYY-MM-DD');
export const fmtMonth = (m) => (m ? dayjs(`${m}-01`).format('MMM YYYY') : DASH);
export const humanize = (s) =>
  !s ? DASH : String(s).replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
export const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?';
