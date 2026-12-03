import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import {
  clearSession,
  getStoredSession,
  saveSession,
  setUnauthorizedHandler,
} from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => getStoredSession());

  const logout = useCallback(() => {
    clearSession();
    setSession({ token: null, user: null, pharmacy: null });
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const login = useCallback((authPayload) => {
    const next = {
      token: authPayload.token,
      user: authPayload.user,
      pharmacy: authPayload.pharmacy,
    };
    saveSession(next);
    setSession(next);
  }, []);

  const updatePharmacy = useCallback((patch) => {
    setSession((prev) => {
      if (!prev.token) return prev;
      const next = {
        ...prev,
        pharmacy: { ...prev.pharmacy, ...patch },
      };
      saveSession(next);
      return next;
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        token: session.token,
        user: session.user,
        pharmacy: session.pharmacy,
        isAuthenticated: Boolean(session.token),
        login,
        logout,
        updatePharmacy,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

export function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return children;
}
