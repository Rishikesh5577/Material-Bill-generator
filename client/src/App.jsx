import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext.jsx';
import Layout from './components/Layout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import CustomersPage from './pages/CustomersPage.jsx';
import CustomerDetailPage from './pages/CustomerDetailPage.jsx';
import ProjectsPage from './pages/ProjectsPage.jsx';
import ProjectWorkspacePage from './pages/ProjectWorkspacePage.jsx';
import NewTerminalPage from './pages/NewTerminalPage.jsx';
import CategoriesPage from './pages/CategoriesPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import AccessControlPage from './pages/AccessControlPage.jsx';
import InvoicePreviewPage from './pages/InvoicePreviewPage.jsx';

function RequirePage({ pageKey, anyOf = null, children }) {
  const { canAccessPage, firstAllowedPath } = useApp();
  const allowed = anyOf
    ? anyOf.some((k) => canAccessPage(k))
    : canAccessPage(pageKey);

  if (!allowed) {
    return <Navigate to={firstAllowedPath} replace />;
  }
  return children;
}

function NoAccessPage() {
  const { logout } = useApp();
  return (
    <div className="max-w-md mx-auto mt-16 rounded-2xl bg-white border border-slate-200 p-6 text-center space-y-3 shadow-xs">
      <h2 className="text-lg font-extrabold text-slate-900">No Page Access Assigned</h2>
      <p className="text-xs text-slate-500">
        Your staff account currently has no pages enabled. Please ask your Admin to assign page permissions in Access Control.
      </p>
      <button
        type="button"
        onClick={logout}
        className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
      >
        Logout
      </button>
    </div>
  );
}

function AppRoutes() {
  const { loading, authRequired, firstAllowedPath } = useApp();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm font-semibold text-slate-500">
        Loading MeasureBill...
      </div>
    );
  }

  if (authRequired) {
    return <LoginPage />;
  }

  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route
          index
          element={
            <RequirePage pageKey="dashboard">
              <DashboardPage />
            </RequirePage>
          }
        />
        <Route
          path="customers"
          element={
            <RequirePage pageKey="customers">
              <CustomersPage />
            </RequirePage>
          }
        />
        <Route
          path="customers/:id"
          element={
            <RequirePage pageKey="customers">
              <CustomerDetailPage />
            </RequirePage>
          }
        />
        <Route
          path="projects"
          element={
            <RequirePage pageKey="projects">
              <ProjectsPage />
            </RequirePage>
          }
        />
        <Route
          path="terminal/new"
          element={
            <RequirePage pageKey="terminal">
              <NewTerminalPage />
            </RequirePage>
          }
        />
        <Route
          path="projects/:id"
          element={
            <RequirePage pageKey="terminal">
              <ProjectWorkspacePage />
            </RequirePage>
          }
        />
        <Route
          path="categories"
          element={
            <RequirePage pageKey="categories">
              <CategoriesPage />
            </RequirePage>
          }
        />
        <Route
          path="settings"
          element={
            <RequirePage pageKey="settings">
              <SettingsPage />
            </RequirePage>
          }
        />
        <Route
          path="access-control"
          element={
            <RequirePage pageKey="access-control">
              <AccessControlPage />
            </RequirePage>
          }
        />
        <Route
          path="invoices/:id"
          element={
            <RequirePage anyOf={['terminal', 'projects', 'customers']}>
              <InvoicePreviewPage />
            </RequirePage>
          }
        />
        <Route path="no-access" element={<NoAccessPage />} />
        <Route path="*" element={<Navigate to={firstAllowedPath} replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}
