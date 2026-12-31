import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import { api, bare, http, setAuthFailureHandler, cleanParams } from './client';
import { tokenStore } from './tokenStore';

let mock, bareMock;
beforeEach(() => { mock = new MockAdapter(http); bareMock = new MockAdapter(bare); tokenStore.setTokens({ access_token: 'old', refresh_token: 'r1' }, false); });
afterEach(() => { mock.restore(); bareMock.restore(); tokenStore.clear(); setAuthFailureHandler(null); });

describe('http client', () => {
  it('adds the bearer token and unwraps the envelope', async () => {
    mock.onGet('/farms').reply((cfg) => [200, { success: true, message: 'ok', data: [{ id: 1 }], meta: { total: 1 }, authHeader: cfg.headers.Authorization }]);
    const r = await api.get('/farms');
    expect(r.data).toEqual([{ id: 1 }]);
    expect(r.meta.total).toBe(1);
    expect(mock.history.get[0].headers.Authorization).toBe('Bearer old');
  });

  it('refreshes once on 401 and replays the request', async () => {
    mock.onGet('/farms').replyOnce(401, { message: 'expired' }).onGet('/farms').reply(200, { data: ['ok'] });
    bareMock.onPost('/auth/refresh').reply(200, { data: { access_token: 'new', refresh_token: 'r2' } });
    const r = await api.get('/farms');
    expect(r.data).toEqual(['ok']);
    expect(mock.history.get[1].headers.Authorization).toBe('Bearer new');
    expect(tokenStore.getRefresh()).toBe('r2');
    expect(bareMock.history.post).toHaveLength(1);
  });

  it('shares one refresh between concurrent 401s (single-flight)', async () => {
    mock.onGet(/\/a|\/b|\/c/).reply((cfg) => (cfg.headers.Authorization === 'Bearer new' ? [200, { data: cfg.url }] : [401, {}]));
    bareMock.onPost('/auth/refresh').reply(200, { data: { access_token: 'new', refresh_token: 'r2' } });
    const out = await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);
    expect(out.map((o) => o.data)).toEqual(['/a', '/b', '/c']);
    expect(bareMock.history.post).toHaveLength(1);
  });

  it('signs out when the refresh fails', async () => {
    const handler = vi.fn(); setAuthFailureHandler(handler);
    mock.onGet('/farms').reply(401, { message: 'expired' });
    bareMock.onPost('/auth/refresh').reply(401, { message: 'revoked' });
    await expect(api.get('/farms')).rejects.toMatchObject({ status: 401 });
    expect(handler).toHaveBeenCalledWith('session_expired');
    expect(tokenStore.hasRefresh()).toBe(false);
  });

  it('does not retry forever when the replay is also 401', async () => {
    mock.onGet('/farms').reply(401, {});
    bareMock.onPost('/auth/refresh').reply(200, { data: { access_token: 'n', refresh_token: 'r2' } });
    await expect(api.get('/farms')).rejects.toMatchObject({ status: 401 });
    expect(mock.history.get).toHaveLength(2);
  });

  it('never tries to refresh for login (skipAuthRefresh)', async () => {
    mock.onPost('/auth/login').reply(401, { message: 'Invalid credentials' });
    await expect(api.post('/auth/login', {}, { skipAuth: true, skipAuthRefresh: true })).rejects.toMatchObject({ message: 'Invalid credentials' });
    expect(bareMock.history.post).toHaveLength(0);
  });

  it('reports a forced password change', async () => {
    const handler = vi.fn(); setAuthFailureHandler(handler);
    mock.onGet('/farms').reply(403, { message: 'You must change your password before using the system' });
    await expect(api.get('/farms')).rejects.toMatchObject({ passwordChangeRequired: true });
    expect(handler).toHaveBeenCalledWith('password_change_required');
  });

  it('drops empty params', () => {
    expect(cleanParams({ a: 1, b: '', c: null, d: undefined, e: 0 })).toEqual({ a: 1, e: 0 });
  });
});
