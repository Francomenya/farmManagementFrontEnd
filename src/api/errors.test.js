import { describe, expect, it, vi } from 'vitest';
import { ApiError, applyServerErrors, normalizeError } from './errors';

const resp = (status, data, headers = {}) => ({ response: { status, data, headers } });

describe('normalizeError', () => {
  it('maps the backend envelope and field errors', () => {
    const e = normalizeError(resp(422, { success: false, message: 'Validation failed', errors: [{ field: 'email', message: 'Invalid' }] }));
    expect(e).toBeInstanceOf(ApiError);
    expect(e.status).toBe(422);
    expect(e.fieldErrors.email).toBe('Invalid');
    expect(e.isValidation).toBe(true);
  });
  it('flags forced password change on 403', () => {
    const e = normalizeError(resp(403, { message: 'You must change your password before continuing' }));
    expect(e.passwordChangeRequired).toBe(true);
    const other = normalizeError(resp(403, { message: 'Permission denied' }));
    expect(other.passwordChangeRequired).toBe(false);
  });
  it('handles network failures and timeouts', () => {
    expect(normalizeError({ message: 'Network Error' }).isNetwork).toBe(true);
    expect(normalizeError({ code: 'ECONNABORTED', message: 'timeout of 30000ms exceeded' }).isTimeout).toBe(true);
  });
  it('reads Retry-After on 429', () => {
    expect(normalizeError(resp(429, { message: 'Too many' }, { 'retry-after': '30' })).retryAfter).toBe(30);
  });
  it('falls back to a friendly message when the body is empty', () => {
    expect(normalizeError(resp(500, '')).message).toMatch(/went wrong/i);
  });
});

describe('applyServerErrors', () => {
  it('sets known fields and returns the rest', () => {
    const setError = vi.fn();
    const err = new ApiError('x', { status: 422, errors: [{ field: 'email', message: 'bad' }, { field: 'other', message: 'misc' }, { message: 'general' }] });
    const left = applyServerErrors(setError, err, ['email']);
    expect(setError).toHaveBeenCalledWith('email', { type: 'server', message: 'bad' });
    expect(left).toEqual(['misc', 'general']);
  });
});
