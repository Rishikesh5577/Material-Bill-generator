import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  FolderKanban,
  Layers,
  Settings,
  Ruler,
  Plus,
  Search,
  LogOut,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { apiRequest } from '../api/client.js';
import ProjectModal from './ProjectModal.jsx';

export default function Layout() {
  const { settings, user, hasToken, logout } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [projects, setProjects] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [newBillOpen, setNewBillOpen] = useState(false);

  useEffect(() => {
    apiRequest('/projects')
      .then(setProjects)
      .catch(() => {});
  }, [location.pathname]);

  const filteredProjects = searchQuery.trim()
    ? projects.filter(
        (p) =>
          p.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.projectNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (p.customer?.name || '').toLowerCase().includes(searchQuery.toLowerCase())
      )
    : projects.slice(0, 6);

  const navItems = [
    { to: '/', title: 'Dashboard', icon: LayoutDashboard, end: true },
    {
      to: projects[0] ? `/projects/${projects[0]._id}` : '/projects',
      title: 'Billing Terminal',
      icon: Ruler,
      matchPrefix: '/projects/',
    },
    { to: '/projects', title: 'All Bills & Projects', icon: FolderKanban, end: true },
    { to: '/customers', title: 'Customers', icon: Users },
    { to: '/categories', title: 'Categories & Rates', icon: Layers },
    { to: '/settings', title: 'Settings', icon: Settings },
  ];

  const isTerminalPage =
    location.pathname.startsWith('/projects/') && location.pathname.split('/').length === 3;

  return (
    <div className="h-screen flex flex-col bg-[#F1F5F9] overflow-hidden">
      {/* Compact Top Bar (52px, POS style) */}
      <header className="no-print h-13 shrink-0 bg-white border-b border-slate-200 px-3 flex items-center justify-between gap-3 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-lg bg-red-600 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-xs">
            MB
          </div>
          <div className="hidden sm:block font-extrabold text-slate-900 text-base tracking-tight truncate">
            {settings?.businessName || 'MeasureBill'}
          </div>
          <button
            type="button"
            onClick={() => setNewBillOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 text-xs font-bold shadow-xs shrink-0"
          >
            <Plus className="h-3.5 w-3.5" /> New Bill
          </button>

          {/* Quick Bill / Customer Switcher */}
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
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-bold text-emerald-800">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {user?.name || 'Owner'}
          </div>

          {settings?.requireAuth && hasToken && (
            <button
              type="button"
              onClick={logout}
              title="Logout"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {/* Main Shell: Slim 56px Icon Rail + Content */}
      <div className="flex-1 flex min-h-0">
        <aside className="no-print w-14 shrink-0 bg-white border-r border-slate-200 flex flex-col items-center py-3 gap-2">
          {navItems.map((item) => {
            const customActive = item.matchPrefix && location.pathname.startsWith(item.matchPrefix);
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
          className={`flex-1 min-w-0 ${
            isTerminalPage ? 'overflow-y-auto lg:overflow-hidden' : 'overflow-y-auto p-4 sm:p-6'
          }`}
        >
          <Outlet />
        </main>
      </div>

      <ProjectModal
        open={newBillOpen}
        onClose={() => setNewBillOpen(false)}
        onCreated={(created) => navigate(`/projects/${created.project._id}`)}
      />
    </div>
  );
}
