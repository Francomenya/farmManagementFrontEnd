import { describe, expect, it } from 'vitest';
import { periodParams } from './usePeriod';

describe('periodParams', () => {
  it('always sends the financial year explicitly (finance and report endpoints default to all time)', () => {
    expect(periodParams('fy', '2026-12-30')).toEqual({ financial_year: '2026' });
    expect(periodParams('fy', '2027-03-15')).toEqual({ financial_year: '2026' });
    expect(periodParams('fy', '2027-07-01')).toEqual({ financial_year: '2027' });
  });
  it('all time is an explicit wide range', () => { expect(periodParams('all', '2026-12-30')).toEqual({ date_from: '2000-01-01', date_to: '2026-12-30' }); });
  it('computes ranges in Nairobi dates', () => {
    expect(periodParams('month', '2026-12-30')).toEqual({ date_from: '2026-12-01', date_to: '2026-12-30' });
    expect(periodParams('30', '2026-12-30')).toEqual({ date_from: '2026-11-30', date_to: '2026-12-30' });
  });
});
