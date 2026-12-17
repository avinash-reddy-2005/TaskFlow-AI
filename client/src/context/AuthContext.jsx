import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [needsPasswordSetup, setNeedsPasswordSetup] = useState(false);

  const checkSession = useCallback(async () => {
    setLoading(true);
    try {
      const data = await authService.getMe();
      setUser(data.user);
    } catch (_err) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const login = async (credentials) => {
    const data = await authService.login(credentials);
    setUser(data.user);
    return data.user;
  };

  const loginWithGoogle = async (credential) => {
    const data = await authService.googleLogin(credential);
    setUser(data.user);
    if (data.isNewUser) {
      setNeedsPasswordSetup(true);
    }
    return {
      user: data.user,
      isNewUser: Boolean(data.isNewUser),
    };
  };

  const register = async (payload) => {
    const data = await authService.register(payload);
    setUser(data.user);
    return data.user;
  };

  const resetPassword = async (token, password) => {
    const data = await authService.resetPassword(token, password);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
      setNeedsPasswordSetup(false);
    }
  };

  const value = {
    user,
    loading,
    isAuthenticated: Boolean(user),
    needsPasswordSetup,
    clearPasswordSetup: () => setNeedsPasswordSetup(false),
    login,
    loginWithGoogle,
    register,
    resetPassword,
    logout,
    refreshUser: checkSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
};
