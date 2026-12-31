// Turn form values into an API payload: drop blanks, convert numeric fields.
export function toPayload(values, numeric = [], keep = []) {
  const out = {};
  for (const [k, v] of Object.entries(values)) {
    if (v === '' || v === null || v === undefined) { if (keep.includes(k)) out[k] = null; continue; }
    out[k] = numeric.includes(k) ? Number(v) : typeof v === 'string' ? v.trim() : v;
  }
  return out;
}
// Optional numeric string field with a range, used by zod schemas.
import { z } from 'zod';
export const optNum = (label, min, max) =>
  z.string().trim().refine((v) => v === '' || (!Number.isNaN(Number(v)) && Number(v) >= min && Number(v) <= max), `${label} must be between ${min} and ${max}`);
export const reqNum = (label, { gt = null, min = 0, max }) =>
  z.string().trim().min(1, `Enter ${label.toLowerCase()}`).refine((v) => !Number.isNaN(Number(v)) && (gt !== null ? Number(v) > gt : Number(v) >= min) && Number(v) <= max, `${label} is not valid`);
