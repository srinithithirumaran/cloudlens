import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [sessionError, setSessionError] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));

  const restoreSession = useCallback(async () => {
    if (!getToken()) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setSessionError(null);
    try {
      const data = await api.get('/auth/me');
      setUser(data.user);
    } catch (error) {
      if (error.status === 401) {
        setToken(null);
        setUser(null);
      } else {
        setSessionError(error);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener('cloudlens:logout', onLogout);
    return () => window.removeEventListener('cloudlens:logout', onLogout);
  }, []);

  const authenticate = useCallback(async (mode, form) => {
    const data = await api.post(`/auth/${mode}`, form);
    setToken(data.token);
    setUser(data.user);
    setSessionError(null);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  return <AuthContext.Provider value={{ user, setUser, loading, sessionError, restoreSession, authenticate, logout }}>{children}</AuthContext.Provider>;
}
