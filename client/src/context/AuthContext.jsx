import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, TOKEN_KEY } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [household, setHousehold] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  const clear = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    setHousehold(null);
  }, []);

  const applySession = useCallback((session) => {
    if (session.token) localStorage.setItem(TOKEN_KEY, session.token);
    setUser(session.user);
    setHousehold(session.household);
  }, []);

  /** Re-fetch user + household (e.g. after creating/joining a household). */
  const refresh = useCallback(async () => {
    const session = await authApi.me();
    applySession(session);
    return session;
  }, [applySession]);

  // Restore the session on page load.
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    refresh()
      .catch(clear)
      .finally(() => setLoading(false));
  }, [refresh, clear]);

  // The axios interceptor fires this on any 401.
  useEffect(() => {
    window.addEventListener('auth:logout', clear);
    return () => window.removeEventListener('auth:logout', clear);
  }, [clear]);

  const login = useCallback(async (creds) => applySession(await authApi.login(creds)), [applySession]);
  const register = useCallback(async (body) => applySession(await authApi.register(body)), [applySession]);

  const myRole = useMemo(() => {
    if (!household || !user) return null;
    return household.members.find((m) => (m.user?._id ?? m.user) === user._id)?.role ?? null;
  }, [household, user]);

  const value = useMemo(
    () => ({ user, household, myRole, loading, login, register, logout: clear, refresh, setHousehold }),
    [user, household, myRole, loading, login, register, clear, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
