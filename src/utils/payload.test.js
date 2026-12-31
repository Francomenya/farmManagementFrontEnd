import { describe, expect, it } from 'vitest';
import { toPayload } from './payload';
import { blockSchema, farmSchema, seasonSchema, userCreateSchema } from './schemas2';
import { COUNTIES } from './counties';

describe('toPayload', () => {
  it('drops blanks, trims and converts numbers', () => {
    expect(toPayload({ a: ' x ', b: '', c: '12.5', d: null }, ['c'])).toEqual({ a: 'x', c: 12.5 });
  });
  it('keeps nulls for fields that must be clearable', () => {
    expect(toPayload({ a: '' }, [], ['a'])).toEqual({ a: null });
  });
});

describe('schemas', () => {
  const farm = { farm_name: 'Naivasha Farm', farm_code: '', county: 'Nakuru', sub_county: '', ward: '', physical_location: '', latitude: '', longitude: '', total_acreage: '', description: '', status: 'ACTIVE' };
  it('knows all 47 counties', () => { expect(COUNTIES).toHaveLength(47); expect(COUNTIES).toContain("Murang'a"); });
  it('farm: coordinates come as a pair and stay in range', () => {
    expect(farmSchema.safeParse(farm).success).toBe(true);
    expect(farmSchema.safeParse({ ...farm, latitude: '-0.7' }).success).toBe(false);
    expect(farmSchema.safeParse({ ...farm, latitude: '95', longitude: '36' }).success).toBe(false);
    expect(farmSchema.safeParse({ ...farm, latitude: '-0.7', longitude: '36.4' }).success).toBe(true);
  });
  it('block: acreage must be positive', () => {
    const b = { farm_id: 'f', block_name: 'A', block_code: '', acreage: '2.5', soil_type: '', irrigation_type: '', description: '', status: 'ACTIVE' };
    expect(blockSchema.safeParse(b).success).toBe(true);
    expect(blockSchema.safeParse({ ...b, acreage: '0' }).success).toBe(false);
    expect(blockSchema.safeParse({ ...b, acreage: 'abc' }).success).toBe(false);
  });
  it('season: end cannot precede start', () => {
    const s = { farm_id: 'f', season_name: 'LR', season_type: 'LONG_RAINS', start_date: '2027-03-01', end_date: '2027-06-30' };
    expect(seasonSchema.safeParse(s).success).toBe(true);
    expect(seasonSchema.safeParse({ ...s, end_date: '2027-02-01' }).success).toBe(false);
  });
  it('user: only ADMIN or AGRONOMIST can be created', () => {
    const u = { full_name: 'Peter Otieno', username: 'potieno', email: 'p@x.com', phone_number: '', role: 'ADMIN', farm_ids: [], temporary_password: '' };
    expect(userCreateSchema.safeParse(u).success).toBe(true);
    expect(userCreateSchema.safeParse({ ...u, role: 'OWNER' }).success).toBe(false);
    expect(userCreateSchema.safeParse({ ...u, username: 'bad name!' }).success).toBe(false);
  });
});
