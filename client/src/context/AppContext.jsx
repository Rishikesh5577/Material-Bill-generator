import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../api/client.js';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [settings, setSettings] = useState(null);
  const [categories, setCategories] = useState([]);
  const [user, setUser] = useState(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [loading, setLoading] = useState(true);

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const [settingsData, categoriesData, meData] = await Promise.all([
        apiRequest('/settings'),
        apiRequest('/categories'),
        apiRequest('/auth/me'),
      ]);
      setSettings(settingsData);
      setCategories(categoriesData);
      setUser(meData.user);
      setAuthRequired(false);
    } catch (err) {
      if (err.status === 401) {
        setAuthRequired(true);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const refreshSettings = useCallback(async () => {
    const data = await apiRequest('/settings');
    setSettings(data);
    return data;
  }, []);

  const refreshCategories = useCallback(async () => {
    const data = await apiRequest('/categories');
    setCategories(data);
    return data;
  }, []);

  const login = useCallback(
    async (username, password) => {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: { username, password },
      });
      setStoredToken(data.token);
      setUser(data.user);
      setAuthRequired(false);
      await bootstrap();
      return data.user;
    },
    [bootstrap]
  );

  const logout = useCallback(() => {
    setStoredToken('');
    setUser(null);
    if (settings?.requireAuth) {
      setAuthRequired(true);
    }
  }, [settings]);

  return (
    <AppContext.Provider
      value={{
        settings,
        categories,
        user,
        authRequired,
        hasToken: Boolean(getStoredToken()),
        loading,
        refreshSettings,
        refreshCategories,
        login,
        logout,
        bootstrap,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
