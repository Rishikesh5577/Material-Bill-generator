import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  Gauge,
  Users,
  FolderKanban,
  Layers,
  Settings,
  Shield,
  Calculator,
  Plus,
  Search,
  LogOut,
  X,
  Volume2,
  VolumeX,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { apiRequest } from '../api/client.js';
import { isSoundEnabled, playSound, setSoundEnabled } from '../utils/sounds.js';
import ProjectModal from './ProjectModal.jsx';

export default function Layout() {
  const {
    settings,
    user,
    canAccessPage,
    hasToken,
    logout,
    rightPanelOpen,
    setRightPanelOpen,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [projects, setProjects] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [newBillOpen, setNewBillOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());

  function handleToggleSound() {
    const next = !soundOn;
    setSoundEnabled(next);
    setSoundOn(next);
    if (next) {
      playSound('add', { force: true });
    }
  }

  const canProjectSearch = canAccessPage('terminal') || canAccessPage('projects');

  useEffect(() => {
    if (!canProjectSearch) {
      setProjects([]);
      return undefined;
    }
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ lite: 'true', limit: '20' });
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      apiRequest(`/projects?${params.toString()}`)
        .then((res) => setProjects(Array.isArray(res) ? res : res.items || []))
        .catch(() => {});
    }, searchQuery ? 250 : 0);
    return () => clearTimeout(timer);
  }, [searchQuery, canProjectSearch]);

  const filteredProjects = searchQuery.trim()
    ? projects.filter(
        (p) =>
          p.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.projectNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (p.customer?.name || '').toLowerCase().includes(searchQuery.toLowerCase())
      )
    : projects.slice(0, 6);

  const allNavItems = [
    { pageKey: 'dashboard', to: '/', title: 'Dashboard', shortLabel: 'Home', icon: Gauge, end: true },
    {
      pageKey: 'terminal',
      to: projects[0] ? `/projects/${projects[0]._id}` : '/projects',
      title: 'Billing Terminal',
      shortLabel: 'Terminal',
      icon: Calculator,
      matchPrefix: '/projects/',
    },
    { pageKey: 'projects', to: '/projects', title: 'All Bills & Projects', shortLabel: 'Bills', icon: FolderKanban, end: true },
    { pageKey: 'customers', to: '/customers', title: 'Customers', shortLabel: 'Clients', icon: Users },
    { pageKey: 'categories', to: '/categories', title: 'Categories & Rates', shortLabel: 'Rates', icon: Layers },
    { pageKey: 'settings', to: '/settings', title: 'Settings', shortLabel: 'Settings', icon: Settings },
    { pageKey: 'access-control', to: '/access-control', title: 'Access Control', shortLabel: 'Access', icon: Shield },
  ];

  const navItems = allNavItems.filter((item) => canAccessPage(item.pageKey));

  const isProjectWorkspace =
    location.pathname.startsWith('/projects/') && location.pathname.split('/').length === 3;
  const isTerminalPage = isProjectWorkspace || location.pathname === '/terminal/new';

  return (
    <div className="print-shell h-[100dvh] flex flex-col bg-[#F1F5F9] overflow-hidden">
      {/* Compact Top Bar (POS style) */}
      <header className="no-print shrink-0 bg-white border-b border-slate-200 z-30">
        <div className="h-13 px-3 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-red-600 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-xs">
              MB
            </div>
            <div className="font-extrabold text-slate-900 text-sm sm:text-base tracking-tight truncate max-w-[130px] sm:max-w-none">
              {settings?.businessName || 'MeasureBill'}
            </div>
            {canAccessPage('terminal') && (
              <button
                type="button"
                data-sound="add"
                onClick={() => setNewBillOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-red-600 hover:bg-red-700 text-white px-2.5 sm:px-3 py-1.5 text-xs font-bold shadow-xs shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Bill</span>
              </button>
            )}

            {/* Desktop Quick Bill / Customer Switcher */}
            {canProjectSearch && (
            <div className="relative hidden md:block w-72">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Jump to Customer / Bill #..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs focus:bg-white focus:border-red-500 focus:outline-none"
              />
              {searchOpen && filteredProjects.length > 0 && (
                <div className="absolute left-0 right-0 mt-1 rounded-xl bg-white border border-slate-200 shadow-xl z-50 overflow-hidden max-h-64 overflow-y-auto">
                  {filteredProjects.map((p) => (
                    <button
                      key={p._id}
                      type="button"
                      onMouseDown={() => {
                        setSearchQuery('');
                        setSearchOpen(false);
                        navigate(`/projects/${p._id}`);
                      }}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-red-50 flex items-center justify-between border-b border-slate-100 last:border-0"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">{p.customer?.name}</div>
                        <div className="text-[11px] text-slate-500 truncate">{p.projectName}</div>
                      </div>
                      <span className="font-mono text-[11px] font-bold text-red-700 ml-2 shrink-0">
                        {p.projectNumber}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {canProjectSearch && (
              <button
                type="button"
                onClick={() => setMobileSearchOpen((v) => !v)}
                className={`md:hidden rounded-lg p-2 border ${
                  mobileSearchOpen
                    ? 'bg-red-50 text-red-600 border-red-200'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
                title="Search bills & customers"
                aria-label="Search bills & customers"
              >
                {mobileSearchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
              </button>
            )}

            {isProjectWorkspace && (
              <button
                type="button"
                data-sound="toggle"
                onClick={() => setRightPanelOpen((v) => !v)}
                title={rightPanelOpen ? 'Close Bill Panel' : 'Open Bill Panel'}
                className={`hidden lg:inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                  rightPanelOpen
                    ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    : 'border-red-600 bg-red-600 text-white hover:bg-red-700 shadow-xs'
                }`}
              >
                {rightPanelOpen ? (
                  <>
                    <PanelRightClose className="h-3.5 w-3.5" />
                    <span>Hide Bill</span>
                  </>
                ) : (
                  <>
                    <PanelRightOpen className="h-3.5 w-3.5" />
                    <span>Show Bill</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              data-sound="none"
              onClick={handleToggleSound}
              title={soundOn ? 'Sound effects: On (click to mute)' : 'Sound effects: Muted (click to enable)'}
              aria-label={soundOn ? 'Mute button sounds' : 'Enable button sounds'}
              className={`rounded-lg border p-1.5 transition-colors ${
                soundOn
                  ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  : 'border-slate-200 bg-slate-100 text-slate-400 hover:text-slate-600'
              }`}
            >
              {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>

            <div className="hidden sm:flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-bold text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>{user?.name || 'Owner'}</span>
              {user?.role && !user?.isLocalMode && (
                <span className="text-[10px] uppercase text-emerald-600 font-semibold">
                  ({user.role})
                </span>
              )}
            </div>

            {(settings?.requireAuth || hasToken) && (
              <button
                type="button"
                data-sound="toggle"
                onClick={logout}
                title="Logout"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 sm:px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Expandable Quick Search */}
        {mobileSearchOpen && (
          <div className="md:hidden px-3 pb-2.5 pt-1 border-t border-slate-100 bg-white relative">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                autoFocus
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to Customer / Bill #..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-2 text-xs focus:bg-white focus:border-red-500 focus:outline-none"
              />
            </div>
            {filteredProjects.length > 0 && (
              <div className="mt-1.5 rounded-xl bg-white border border-slate-200 shadow-lg max-h-56 overflow-y-auto divide-y divide-slate-100">
                {filteredProjects.map((p) => (
                  <button
                    key={p._id}
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setMobileSearchOpen(false);
                      navigate(`/projects/${p._id}`);
                    }}
                    className="w-full text-left px-3 py-2.5 text-xs hover:bg-red-50 flex items-center justify-between"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">{p.customer?.name}</div>
                      <div className="text-[11px] text-slate-500 truncate">{p.projectName}</div>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-red-700 ml-2 shrink-0">
                      {p.projectNumber}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </header>

      {/* Main Shell: Desktop 56px Icon Rail + Content */}
      <div className="flex-1 flex min-h-0">
        <aside className="no-print hidden md:flex w-14 shrink-0 bg-white border-r border-slate-200 flex-col items-center py-3 gap-2">
          {navItems.map((item) => {
            const customActive =
              (item.matchPrefix && location.pathname.startsWith(item.matchPrefix)) ||
              (item.pageKey === 'terminal' && location.pathname === '/terminal/new');
            return (
              <NavLink
                key={item.title}
                to={item.to}
                end={item.end}
                title={item.title}
                className={({ isActive }) =>
                  `h-10 w-10 rounded-xl flex items-center justify-center transition-colors ${
                    isActive || customActive
                      ? 'bg-red-50 text-red-600 border border-red-200 shadow-2xs'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <item.icon className="h-5 w-5" />
              </NavLink>
            );
          })}
        </aside>

        <main
          className={`print-shell flex-1 min-w-0 ${
            isTerminalPage
              ? 'overflow-hidden flex flex-col'
              : 'overflow-y-auto p-3.5 sm:p-6 pb-20 md:pb-6'
          }`}
        >
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      {navItems.length > 0 && (
        <nav className="no-print md:hidden shrink-0 bg-white border-t border-slate-200 flex items-center justify-around pb-[env(safe-area-inset-bottom)] z-30">
          {navItems.map((item) => {
            const customActive =
              (item.matchPrefix && location.pathname.startsWith(item.matchPrefix)) ||
              (item.pageKey === 'terminal' && location.pathname === '/terminal/new');
            return (
              <NavLink
                key={item.title}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex-1 min-w-0 py-2 px-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                    isActive || customActive ? 'text-red-600' : 'text-slate-500'
                  }`
                }
              >
                <item.icon className="h-4.5 w-4.5" />
                <span className="truncate max-w-full">{item.shortLabel}</span>
              </NavLink>
            );
          })}
        </nav>
      )}

      <ProjectModal
        open={newBillOpen}
        onClose={() => setNewBillOpen(false)}
        onCreated={(created) => navigate(`/projects/${created.project._id}`)}
      />
    </div>
  );
}
