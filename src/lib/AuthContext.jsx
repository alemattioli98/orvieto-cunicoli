import React, { createContext, useContext, useState, useCallback } from 'react';
import { getSession, login as doLogin, logout as doLogout, canEdit } from '@/lib/auth';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getSession());

  const login = useCallback((username, password) => {
    const session = doLogin(username, password);
    if (session) setUser(session);
    return session;
  }, []);

  const logout = useCallback(() => {
    doLogout();
    setUser(null);
  }, []);

  const value = {
    user,
    isAuthenticated: !!user,
    role: user?.role || null,
    canEdit: !!user && canEdit(user.role),
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
