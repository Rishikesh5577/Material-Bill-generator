export const APP_PAGES = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    description: 'KPIs, charts, and billing overview',
    path: '/',
  },
  {
    key: 'terminal',
    label: 'Billing Terminal',
    description: 'Measurement entry, live sum-up, and checkout',
    path: '/projects',
  },
  {
    key: 'projects',
    label: 'All Bills & Projects',
    description: 'Browse, search, and download project bills',
    path: '/projects',
  },
  {
    key: 'customers',
    label: 'Customers',
    description: 'Customer directory, contacts, and balances',
    path: '/customers',
  },
  {
    key: 'categories',
    label: 'Categories & Rates',
    description: 'Work categories and default rate settings',
    path: '/categories',
  },
  {
    key: 'settings',
    label: 'Settings',
    description: 'Business details and calculation preferences',
    path: '/settings',
  },
];

export const DEFAULT_STAFF_PAGES = ['dashboard', 'terminal', 'projects', 'customers'];

export function checkPageAccess(user, pageKey) {
  if (!user) return false;
  if (user.role === 'admin' || user.isLocalMode) return true;
  if (pageKey === 'access-control') return false;
  return Array.isArray(user.allowedPages) && user.allowedPages.includes(pageKey);
}

export function getFirstAllowedPath(user) {
  if (!user) return '/';
  if (user.role === 'admin' || user.isLocalMode) return '/';
  const match = APP_PAGES.find((p) => checkPageAccess(user, p.key));
  return match ? match.path : '/no-access';
}
