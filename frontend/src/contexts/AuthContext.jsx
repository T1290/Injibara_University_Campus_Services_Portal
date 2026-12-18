import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, tokenStore } from '@/services/api';
import { resolveActiveRole, roleCodesFromUser } from '@/utils/roleRouting';
import { AuthContext } from './useAuth';

const ACTIVE_ROLE_KEY = 'inu-campserve.active-role';

function readSessionRole() {
  try {
    return sessionStorage.getItem(ACTIVE_ROLE_KEY);
  } catch {
    return null;
  }
}

function writeSessionRole(role) {
  try {
    if (role) {
      sessionStorage.setItem(ACTIVE_ROLE_KEY, role);
    } else {
      sessionStorage.removeItem(ACTIVE_ROLE_KEY);
    }
  } catch {
    // Ignore storage quota/privacy restrictions.
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [activeRole, setActiveRoleState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const authGenRef = useRef(0);

  const clearSession = useCallback(() => {
    authGenRef.current += 1;
    tokenStore.clear();
    writeSessionRole(null);
    setUser(null);
    setActiveRoleState(null);
  }, []);

  // Restore the session from the bearer token on refresh. The saved workspace
  // role is honoured only when the backend profile still assigns it.
  useEffect(() => {
    let mounted = true;
    const gen = authGenRef.current;

    const restore = async () => {
      const token = tokenStore.get();
      if (!token) {
        if (mounted && gen === authGenRef.current) setLoading(false);
        return;
      }

      try {
        const response = await api.get('/auth/me');
        if (!mounted || gen !== authGenRef.current) return;
        const restoredUser = response.data.data.user;
        setUser(restoredUser);
        const savedRole = readSessionRole();
        const resolved = resolveActiveRole(restoredUser, savedRole);
        writeSessionRole(resolved);
        setActiveRoleState(resolved);
      } catch {
        if (mounted && gen === authGenRef.current) clearSession();
      } finally {
        if (mounted && gen === authGenRef.current) setLoading(false);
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
    return () =>
      window.removeEventListener('inu-campserve:unauthorized', handleUnauthorized);
  }, [clearSession]);

  const login = useCallback(async (identifier, password) => {
    const gen = ++authGenRef.current;
    const response = await api.post('/auth/login', { identifier, password });
    const payload = response.data.data;
    if (gen !== authGenRef.current) return payload.user;
    tokenStore.set(payload.token);
    writeSessionRole(null);
    setActiveRoleState(null);
    setSessionExpired(false);
    setUser(payload.user);
    setLoading(false);
    return payload.user;
  }, []);

  const logout = useCallback(async () => {
    authGenRef.current += 1;
    try {
      if (tokenStore.get()) await api.post('/auth/logout');
    } finally {
      clearSession();
      setSessionExpired(false);
      setLoading(false);
    }
  }, [clearSession]);

  // Workspace preference only. Backend authorization is unaffected and a role
  // can be selected only if the authenticated profile assigns it.
  const selectRole = useCallback(
    (role) => {
      if (!roleCodesFromUser(user).includes(role)) {
        throw new Error('This account is not assigned the selected role.');
      }
      writeSessionRole(role);
      setActiveRoleState(role);
    },
    [user],
  );

  const updateSession = useCallback((token, updatedUser) => {
    authGenRef.current += 1;
    if (token) tokenStore.set(token);
    setUser(updatedUser);
    setActiveRoleState((current) => {
      const resolved = resolveActiveRole(updatedUser, current);
      writeSessionRole(resolved);
      return resolved;
    });
  }, []);

  const hasRole = useCallback(
    (...roles) => {
      const assigned = roleCodesFromUser(user);
      return roles.flat().some((role) => assigned.includes(role));
    },
    [user],
  );

  const roles = useMemo(() => roleCodesFromUser(user), [user]);

  const value = useMemo(
    () => ({
      user,
      activeRole,
      loading,
      sessionExpired,
      authenticated: Boolean(user && tokenStore.get()),
      roles,
      hasRole,
      login,
      logout,
      selectRole,
      updateSession,
    }),
    [
      user,
      activeRole,
      loading,
      sessionExpired,
      roles,
      hasRole,
      login,
      logout,
      selectRole,
      updateSession,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}