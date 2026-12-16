import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, tokenStore } from '@/services/api';
import { resolveActiveRole, roleCodesFromUser } from '@/utils/roleRouting';
import { AuthContext } from './useAuth';

const ACTIVE_ROLE_KEY = 'inu-campserve.active-role';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [activeRole, setActiveRoleState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  const clearSession = useCallback(() => {
    tokenStore.clear();
    sessionStorage.removeItem(ACTIVE_ROLE_KEY);
    setUser(null);
    setActiveRoleState(null);
  }, []);

  // Restore the session from the bearer token on refresh. The saved workspace
  // role is honoured only when the backend profile still assigns it.
  useEffect(() => {
    let mounted = true;

    const restore = async () => {
      const token = tokenStore.get();
      if (!token) {
        if (mounted) setLoading(false);
        return;
      }

      try {
        const response = await api.get('/auth/me');
        if (!mounted) return;
        const restoredUser = response.data.data.user;
        setUser(restoredUser);
        const savedRole = sessionStorage.getItem(ACTIVE_ROLE_KEY);
        const resolved = resolveActiveRole(restoredUser, savedRole);
        if (resolved) {
          sessionStorage.setItem(ACTIVE_ROLE_KEY, resolved);
        } else {
          sessionStorage.removeItem(ACTIVE_ROLE_KEY);
        }
        setActiveRoleState(resolved);
      } catch {
        if (mounted) clearSession();
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void restore();
    return () => {
      mounted = false;
    };
  }, [clearSession]);

  // A 401 from the API client ends the session and flags it for the login page.
  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
      setSessionExpired(true);
    };
    window.addEventListener('inu-campserve:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('inu-campserve:unauthorized', handleUnauthorized);
  }, [clearSession]);

  const login = useCallback(async (email, password) => {
    const response = await api.post('/auth/login', { email, password });
    const payload = response.data.data;
    tokenStore.set(payload.token);
    sessionStorage.removeItem(ACTIVE_ROLE_KEY);
    setActiveRoleState(null);
    setSessionExpired(false);
    setUser(payload.user);
    return payload.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (tokenStore.get()) await api.post('/auth/logout');
    } finally {
      clearSession();
      setSessionExpired(false);
    }
  }, [clearSession]);

  // Workspace preference only. Backend authorization is unaffected and a role
  // can be selected only if the authenticated profile assigns it.
  const selectRole = useCallback(
    (role) => {
      if (!roleCodesFromUser(user).includes(role)) {
        throw new Error('This account is not assigned the selected role.');
      }
      sessionStorage.setItem(ACTIVE_ROLE_KEY, role);
      setActiveRoleState(role);
    },
    [user]
  );

  const updateSession = useCallback((token, updatedUser) => {
    tokenStore.set(token);
    setUser(updatedUser);
    setActiveRoleState((current) => resolveActiveRole(updatedUser, current));
  }, []);

  const hasRole = useCallback(
    (...roles) => {
      const assigned = roleCodesFromUser(user);
      return roles.flat().some((role) => assigned.includes(role));
    },
    [user]
  );

  const value = useMemo(
    () => ({
      user,
      activeRole,
      loading,
      sessionExpired,
      authenticated: Boolean(user && tokenStore.get()),
      roles: roleCodesFromUser(user),
      hasRole,
      login,
      logout,
      selectRole,
      updateSession,
    }),
    [user, activeRole, loading, sessionExpired, hasRole, login, logout, selectRole, updateSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
