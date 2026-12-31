import { describe, expect, it } from 'vitest';
import { tokenStore } from './tokenStore';

describe('tokenStore', () => {
  it('keeps the access token in memory only', () => {
    tokenStore.setTokens({ access_token: 'a', refresh_token: 'r' }, false);
    expect(tokenStore.getAccess()).toBe('a');
    expect(JSON.stringify({ ...localStorage })).not.toContain('"a"');
  });
  it('persists the refresh token in sessionStorage by default', () => {
    tokenStore.setTokens({ access_token: 'a', refresh_token: 'r' }, false);
    expect(sessionStorage.getItem('fms.refresh')).toBe('r');
    expect(localStorage.getItem('fms.refresh')).toBeNull();
    expect(tokenStore.isPersistent()).toBe(false);
  });
  it('uses localStorage when remember is true', () => {
    tokenStore.setTokens({ access_token: 'a', refresh_token: 'r' }, true);
    expect(localStorage.getItem('fms.refresh')).toBe('r');
    expect(sessionStorage.getItem('fms.refresh')).toBeNull();
    expect(tokenStore.isPersistent()).toBe(true);
  });
  it('keeps the current storage mode when remember is undefined (rotation)', () => {
    tokenStore.setTokens({ access_token: 'a', refresh_token: 'r1' }, true);
    tokenStore.setTokens({ access_token: 'b', refresh_token: 'r2' });
    expect(localStorage.getItem('fms.refresh')).toBe('r2');
  });
  it('clear removes everything', () => {
    tokenStore.setTokens({ access_token: 'a', refresh_token: 'r' }, true);
    tokenStore.clear();
    expect(tokenStore.getAccess()).toBeNull();
    expect(tokenStore.hasRefresh()).toBe(false);
  });
});
