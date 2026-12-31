import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '../api/auth';
import { tokenStore } from '../api/tokenStore';
import { setAuthFailureHandler } from '../api/client';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState('loading'); // loading | authenticated | anonymous
  const [profile, setProfile] = useState(null);
  const [notice, setNotice] = useState(null); // e.g. 'session_expired'
  const mounted = useRef(true);

  const clearSession = useCallback((reason = null) => {
    tokenStore.clear();
    qc.clear();
    setProfile(null);
    setStatus('anonymous');
    setNotice(reason);
  }, [qc]);

  const reloadProfile = useCallback(async () => {
    const { data } = await authApi.profile();
    setProfile(data);
    setStatus('authenticated');
    return data;
  }, []);

  // restore session on first load
  useEffect(() => {
    mounted.current = true;
    (async () => {
      if (!tokenStore.hasRefresh()) { setStatus('anonymous'); return; }
      try { await reloadProfile(); } catch { if (mounted.current) clearSession(); }
    })();
    return () => { mounted.current = false; };
  }, [reloadProfile, clearSession]);

  useEffect(() => {
    setAuthFailureHandler((reason) => {
      if (reason === 'password_change_required') {
        setProfile((p) => (p ? { ...p, must_change_password: true } : p));
      } else clearSession(reason);
    });
    return () => setAuthFailureHandler(null);
  }, [clearSession]);

  // sign out in other tabs
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === tokenStore.STORAGE_KEY && !e.newValue && status === 'authenticated') clearSession();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [status, clearSession]);

  const login = useCallback(async ({ identifier, password, remember }) => {
    const { data } = await authApi.login(identifier, password);
    tokenStore.setTokens(data, !!remember);
    setNotice(null);
    return reloadProfile();
  }, [reloadProfile]);

  const logout = useCallback(async () => {
    const rt = tokenStore.getRefresh();
    try { await authApi.logout(rt); } catch { /* sign out locally regardless */ }
    clearSession();
  }, [clearSession]);

  const adoptTokens = useCallback((tokens) => { tokenStore.setTokens(tokens); }, []);

  const perms = useMemo(() => new Set(profile?.permissions || []), [profile]);
  const value = useMemo(() => ({
    status, profile, notice, user: profile,
    isAuthenticated: status === 'authenticated',
    login, logout, adoptTokens, reloadProfile,
    can: (p) => !p || perms.has(p),
    canAny: (...ps) => ps.flat().some((p) => perms.has(p)),
    hasRole: (...roles) => roles.flat().includes(profile?.role),
    dismissNotice: () => setNotice(null),
  }), [status, profile, notice, perms, login, logout, adoptTokens, reloadProfile]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const v = useContext(AuthCtx);
  if (!v) throw new Error('useAuth must be used inside <AuthProvider>');
  return v;
}
