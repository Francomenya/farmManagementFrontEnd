// Access token lives in memory only. Refresh token is persisted (localStorage when
// "remember me" is ticked, otherwise sessionStorage).
const KEY = 'fms.refresh';
let access = null;

const safe = (fn, fallback = null) => {
  try { return fn(); } catch { return fallback; }
};
const ls = () => window.localStorage;
const ss = () => window.sessionStorage;

export const tokenStore = {
  STORAGE_KEY: KEY,
  getAccess: () => access,
  setAccess: (t) => { access = t || null; },
  getRefresh: () => safe(() => ls().getItem(KEY) || ss().getItem(KEY)),
  isPersistent: () => !!safe(() => ls().getItem(KEY)),
  hasRefresh: () => !!tokenStore.getRefresh(),
  setTokens(tokens, remember) {
    access = tokens.access_token || null;
    if (!tokens.refresh_token) return;
    const persistent = remember === undefined ? tokenStore.isPersistent() : !!remember;
    safe(() => { ls().removeItem(KEY); ss().removeItem(KEY); });
    safe(() => (persistent ? ls() : ss()).setItem(KEY, tokens.refresh_token));
  },
  clear() {
    access = null;
    safe(() => { ls().removeItem(KEY); ss().removeItem(KEY); });
  },
};
