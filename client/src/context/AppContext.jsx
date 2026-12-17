import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiRequest,
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
} from '../api/client.js';
import { checkPageAccess, getFirstAllowedPath } from '../utils/permissions.js';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [settings, setSettings] = useState(null);
  const [categories, setCategories] = useState([]);
  const [user, setUser] = useState(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [authBusinessName, setAuthBusinessName] = useState('MeasureBill');
  const [loading, setLoading] = useState(true);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setStoredToken('');
      setUser(null);
      setAuthRequired(true);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const status = await apiRequest('/auth/status', { skipUnauthorizedHandler: true });
      setNeedsSetup(Boolean(status.needsSetup));
      setAuthBusinessName(status.businessName || 'MeasureBill');

      if (status.requireAuth && !status.authenticated) {
        setUser(null);
        setAuthRequired(true);
        return;
      }

      const [settingsData, categoriesData] = await Promise.all([
        apiRequest('/settings'),
        apiRequest('/categories'),
      ]);
      setSettings(settingsData);
      setCategories(categoriesData);
      setUser(status.user);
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
    if (data?.requireAuth && user?.isLocalMode) {
      setUser(null);
      setAuthRequired(true);
    }
    return data;
  }, [user]);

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
        skipUnauthorizedHandler: true,
      });
      setStoredToken(data.token);
      setUser(data.user);
      setAuthRequired(false);
      await bootstrap();
      return data.user;
    },
    [bootstrap]
  );

  const setupAdmin = useCallback(
    async (name, username, password) => {
      const data = await apiRequest('/auth/setup', {
        method: 'POST',
        body: { name, username, password },
        skipUnauthorizedHandler: true,
      });
      setStoredToken(data.token);
      setUser(data.user);
      setNeedsSetup(false);
      setAuthRequired(false);
      await bootstrap();
      return data.user;
    },
    [bootstrap]
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', skipUnauthorizedHandler: true });
    } catch {
      // Ignore network errors on logout
    }
    setStoredToken('');
    setUser(null);
    setCategories([]);
    if (settings?.requireAuth) {
      setAuthRequired(true);
    } else {
      await bootstrap();
    }
  }, [settings, bootstrap]);

  const canAccessPage = useCallback(
    (pageKey) => checkPageAccess(user, pageKey),
    [user]
  );

  const firstAllowedPath = getFirstAllowedPath(user);

  return (
    <AppContext.Provider
      value={{
        settings,
        categories,
        user,
        isAdmin: Boolean(user?.role === 'admin' || user?.isLocalMode),
        canAccessPage,
        firstAllowedPath,
        authRequired,
        needsSetup,
        authBusinessName,
        hasToken: Boolean(getStoredToken()) || Boolean(user && !user.isLocalMode),
        loading,
        rightPanelOpen,
        setRightPanelOpen,
        refreshSettings,
        refreshCategories,
        login,
        setupAdmin,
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
