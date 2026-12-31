import { useMemo, useState } from 'react';
import { addDays, startOfMonth, todayNairobi } from '../utils/format';

export const PERIODS = [
  { value: 'fy', label: 'Current financial year' },
  { value: 'month', label: 'This month' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: 'all', label: 'All time' },
];

// Kenyan financial year starts in July (the backend setting `financial_year_start_month`, default 7). Finance and report endpoints treat a request with
// no period as ALL TIME, so the financial year is always sent explicitly rather than relying on a default.
export const FY_START_MONTH = 7;
export const fyYear = (today = todayNairobi()) => { const y = Number(today.slice(0, 4)); return Number(today.slice(5, 7)) >= FY_START_MONTH ? y : y - 1; };

// Returns API params for a preset.
export function periodParams(preset, today = todayNairobi()) {
  if (preset === 'fy') return { financial_year: String(fyYear(today)) };
  if (preset === 'all') return { date_from: '2000-01-01', date_to: today };
  if (preset === 'month') return { date_from: startOfMonth(today), date_to: today };
  if (preset === '30') return { date_from: addDays(today, -30), date_to: today };
  if (preset === '90') return { date_from: addDays(today, -90), date_to: today };
  return {};
}

export function usePeriod(initial = 'fy') {
  const [preset, setPreset] = useState(initial);
  const params = useMemo(() => periodParams(preset), [preset]);
  return { preset, setPreset, params };
}
