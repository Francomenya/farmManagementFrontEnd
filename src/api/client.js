import axios from 'axios';
import { API_BASE_URL } from '../config';
import { tokenStore } from './tokenStore';
import { normalizeError } from './errors';

export const http = axios.create({ baseURL: API_BASE_URL, timeout: 30000 });
// Used only for the refresh call: no interceptors, so it cannot loop.
export const bare = axios.create({ baseURL: API_BASE_URL, timeout: 30000 });

let authFailureHandler = () => {};
export const setAuthFailureHandler = (fn) => { authFailureHandler = fn || (() => {}); };

let refreshing = null;
export function refreshTokens() {
  if (refreshing) return refreshing;
  const refresh_token = tokenStore.getRefresh();
  if (!refresh_token) return Promise.reject(new Error('no refresh token'));
  refreshing = bare
    .post('/auth/refresh', { refresh_token })
    .then((res) => {
      const tokens = res.data.data;
      tokenStore.setTokens(tokens);
      return tokens.access_token;
    })
    .finally(() => { refreshing = null; });
  return refreshing;
}

http.interceptors.request.use((config) => {
  const t = tokenStore.getAccess();
  if (t && !config.skipAuth) config.headers.Authorization = `Bearer ${t}`;
  return config;
});

// Blob responses carry JSON errors as blobs; turn them back into objects.
async function parseBlobError(error) {
  const res = error.response;
  if (res && res.data instanceof Blob && /json/.test(res.data.type || '')) {
    try { res.data = JSON.parse(await res.data.text()); } catch { /* ignore */ }
  }
}

http.interceptors.response.use(
  (r) => r,
  async (error) => {
    await parseBlobError(error);
    const res = error.response;
    const cfg = error.config || {};
    if (res && res.status === 401 && !cfg._retry && !cfg.skipAuthRefresh && tokenStore.hasRefresh()) {
      cfg._retry = true;
      try {
        const token = await refreshTokens();
        cfg.headers = cfg.headers || {};
        cfg.headers.Authorization = `Bearer ${token}`;
        return http(cfg);
      } catch {
        tokenStore.clear();
        authFailureHandler('session_expired');
        return Promise.reject(normalizeError(error));
      }
    }
    const apiErr = normalizeError(error);
    if (apiErr.passwordChangeRequired) authFailureHandler('password_change_required');
    return Promise.reject(apiErr);
  }
);

export const cleanParams = (p = {}) =>
  Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== null && v !== ''));

const unwrap = (res) => ({ data: res.data?.data, meta: res.data?.meta, message: res.data?.message });

export const api = {
  get: (url, params, cfg) => http.get(url, { ...cfg, params: cleanParams(params) }).then(unwrap),
  post: (url, body, cfg) => http.post(url, body, cfg).then(unwrap),
  put: (url, body, cfg) => http.put(url, body, cfg).then(unwrap),
  patch: (url, body, cfg) => http.patch(url, body, cfg).then(unwrap),
  delete: (url, cfg) => http.delete(url, cfg).then(unwrap),
  upload: (url, field, file, extra = {}) => {
    const fd = new FormData();
    fd.append(field, file);
    Object.entries(extra).forEach(([k, v]) => v != null && fd.append(k, v));
    return http.post(url, fd).then(unwrap);
  },
};

export async function downloadFile(url, params, fallbackName = 'download') {
  const res = await http.get(url, { params: cleanParams(params), responseType: 'blob' });
  const cd = res.headers['content-disposition'] || '';
  const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
  const name = m ? decodeURIComponent(m[1]) : fallbackName;
  const href = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = href; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
  return name;
}

export async function fetchBlobUrl(url) {
  const res = await http.get(url, { responseType: 'blob' });
  return URL.createObjectURL(res.data);
}
