import { describe, expect, it } from 'vitest';
import { fmtDate, fmtDateTime, fmtKg, fmtMoney, fmtMoneyCompact, fmtPercent, humanize, initials, addDays, fmtMonth } from './format';

describe('format', () => {
  it('formats KES', () => {
    expect(fmtMoney(12345.6)).toBe('KES 12,345.60');
    expect(fmtMoneyCompact(2500000)).toBe('KES 2.5M');
    expect(fmtMoneyCompact(950)).toBe('KES 950');
  });
  it('shows an em dash for missing values', () => {
    expect(fmtMoney(null)).toBe('—');
    expect(fmtKg(undefined)).toBe('—');
    expect(fmtDate(null)).toBe('—');
  });
  it('treats API percentages as 0-100', () => { expect(fmtPercent(12.34)).toBe('12.3%'); });
  it('does not shift date-only strings', () => { expect(fmtDate('2026-12-31')).toBe('31 Dec 2026'); });
  it('converts UTC datetimes to Nairobi time', () => { expect(fmtDateTime('2026-12-30 21:30:00')).toBe('31 Dec 2026, 00:30'); });
  it('helpers', () => {
    expect(humanize('PARTIALLY_PAID')).toBe('Partially paid');
    expect(initials('Wanjiru Kamau Njoroge')).toBe('WK');
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(fmtMonth('2026-12')).toBe('Dec 2026');
  });
});
