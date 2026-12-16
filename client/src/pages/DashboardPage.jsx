import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  ArrowRight,
  FileText,
  Search,
  FileDown,
  Phone,
} from 'lucide-react';
import { apiRequest, openPdfUrl } from '../api/client.js';
import { formatINR, formatDate, PROJECT_STATUS_STYLES } from '../utils/formatters.js';
import CustomerModal from '../components/CustomerModal.jsx';
import ProjectModal from '../components/ProjectModal.jsx';

const STATUS_META = [
  { key: 'In Progress', label: 'In Progress', bar: 'bg-amber-500', dot: 'bg-amber-500' },
  { key: 'Billed', label: 'Billed', bar: 'bg-emerald-500', dot: 'bg-emerald-500' },
  { key: 'Completed', label: 'Completed', bar: 'bg-blue-600', dot: 'bg-blue-600' },
  { key: 'Draft', label: 'Draft', bar: 'bg-slate-400', dot: 'bg-slate-400' },
];

const FILTER_OPTIONS = ['All', 'Pending Dues', 'Draft', 'In Progress', 'Billed', 'Completed'];

export default function DashboardPage() {
  const navigate = useNavigate();
  const [customerCount, setCustomerCount] = useState(0);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showCustModal, setShowCustModal] = useState(false);
  const [showProjModal, setShowProjModal] = useState(false);

  async function loadData() {
    setLoading(true);
    try {
      const [cRes, pList] = await Promise.all([
        apiRequest('/customers?lite=true&limit=1'),
        apiRequest('/projects'),
      ]);
      setCustomerCount(cRes.totalCount ?? (Array.isArray(cRes) ? cRes.length : 0));
      setProjects(pList);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const metrics = useMemo(() => {
    const totalBilled = projects.reduce((s, p) => s + (p.totals?.netPayable || 0), 0);
    const totalPaid = projects.reduce((s, p) => s + (p.totals?.totalPaid || 0), 0);
    const totalBalance = Math.max(
      0,
      projects.reduce((s, p) => s + (p.totals?.remainingBalance || 0), 0)
    );
    const collectionPct =
      totalBilled > 0 ? Math.min(100, Math.round((totalPaid / totalBilled) * 100)) : 0;

    const pendingCount = projects.filter((p) => (p.totals?.remainingBalance || 0) > 0).length;
    const settledCount = projects.filter(
      (p) => (p.totals?.netPayable || 0) > 0 && (p.totals?.remainingBalance || 0) <= 0
    ).length;

    const statusStats = STATUS_META.map((meta) => {
      const matching = projects.filter((p) => p.status === meta.key);
      const amount = matching.reduce((s, p) => s + (p.totals?.netPayable || 0), 0);
      return {
        ...meta,
        count: matching.length,
        amount,
        pct: projects.length > 0 ? Math.round((matching.length / projects.length) * 100) : 0,
      };
    });

    return {
      totalBilled,
      totalPaid,
      totalBalance,
      collectionPct,
      pendingCount,
      settledCount,
      statusStats,
    };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter === 'Pending Dues' && (p.totals?.remainingBalance || 0) <= 0) {
        return false;
      }
      if (
        statusFilter !== 'All' &&
        statusFilter !== 'Pending Dues' &&
        p.status !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        (p.projectNumber || '').toLowerCase().includes(q) ||
        (p.projectName || '').toLowerCase().includes(q) ||
        (p.customer?.name || '').toLowerCase().includes(q) ||
        (p.customer?.mobile || '').toLowerCase().includes(q)
      );
    });
  }, [projects, search, statusFilter]);

  // Donut ring math (radius = 42, circumference = 2 * pi * 42 ≈ 263.89)
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const paidArc = (metrics.collectionPct / 100) * circumference;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Billing Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track revenue, collections, bill status distribution, and recent jobs.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-2.5 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => setShowCustModal(true)}
            className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl border border-slate-300 bg-white px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-blue-700 shrink-0" />
            <span>New Customer</span>
          </button>
          <button
            type="button"
            onClick={() => setShowProjModal(true)}
            className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl bg-red-600 px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-red-700 shadow-xs whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
            <span>New Bill / Project</span>
          </button>
        </div>
      </div>

      {/* Unified Summary Strip */}
      <div className="rounded-xl bg-white border border-slate-200 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-200 overflow-hidden">
        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Total Billed</div>
          <div className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
            {formatINR(metrics.totalBilled)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {projects.length} bill{projects.length === 1 ? '' : 's'} total
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Amount Collected</div>
          <div className="mt-1.5 text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums tracking-tight">
            {formatINR(metrics.totalPaid)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {metrics.settledCount} bill{metrics.settledCount === 1 ? '' : 's'} settled
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Pending Due</div>
          <div className="mt-1.5 text-xl sm:text-2xl font-bold text-rose-600 tabular-nums tracking-tight">
            {formatINR(metrics.totalBalance)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {metrics.pendingCount > 0
              ? `${metrics.pendingCount} bill${metrics.pendingCount === 1 ? '' : 's'} pending`
              : 'All dues cleared'}
          </div>
        </div>

        <div className="p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">Customers</div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
              {customerCount}
            </div>
          </div>
          <Link
            to="/customers"
            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-red-600 w-fit"
          >
            View directory <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Collection Overview (5 cols) */}
        <div className="lg:col-span-5 rounded-xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900">Payment Collection</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {metrics.settledCount} of {projects.length} settled
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-6 py-4 my-auto">
            <div className="relative h-32 w-32 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="10"
                />
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke="#059669"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={`${paidArc} ${circumference}`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-bold text-slate-900 tabular-nums leading-none">
                  {metrics.collectionPct}%
                </span>
                <span className="text-[11px] text-slate-500 mt-1">collected</span>
              </div>
            </div>

            <div className="w-full flex-1 divide-y divide-slate-100 text-xs">
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" />
                  Collected
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatINR(metrics.totalPaid)}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-slate-300" />
                  Pending
                </span>
                <span className="font-semibold text-rose-600 tabular-nums">
                  {formatINR(metrics.totalBalance)}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-slate-500">Total Billed</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {formatINR(metrics.totalBilled)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Jobs by Status (7 cols) */}
        <div className="lg:col-span-7 rounded-xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900">Bills by Status</h2>
            {statusFilter !== 'All' ? (
              <button
                type="button"
                onClick={() => setStatusFilter('All')}
                className="text-xs font-semibold text-red-600 hover:underline"
              >
                Clear filter ({statusFilter})
              </button>
            ) : (
              <span className="text-xs text-slate-500">Click a row to filter</span>
            )}
          </div>

          <div className="pt-4 space-y-3 my-auto">
            {/* Single Clean Proportional Bar */}
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden flex">
              {metrics.statusStats.map((st) =>
                st.pct > 0 ? (
                  <div
                    key={st.key}
                    className={`h-full ${st.bar}`}
                    style={{ width: `${st.pct}%` }}
                    title={`${st.label}: ${st.count} (${st.pct}%)`}
                  />
                ) : null
              )}
            </div>

            {/* Clean Tabular Breakdown */}
            <div className="divide-y divide-slate-100">
              {metrics.statusStats.map((st) => {
                const isSelected = statusFilter === st.key;
                return (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => setStatusFilter(isSelected ? 'All' : st.key)}
                    className={`w-full py-2.5 px-2 -mx-2 rounded-lg flex items-center justify-between gap-3 text-xs transition-colors ${
                      isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 font-semibold text-slate-800 min-w-[110px]">
                      <span className={`h-2 w-2 rounded-full ${st.dot}`} />
                      {st.label}
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      {st.count} {st.count === 1 ? 'bill' : 'bills'}
                    </span>
                    <span className="text-slate-400 tabular-nums w-10 text-right">{st.pct}%</span>
                    <span className="font-bold text-slate-900 tabular-nums min-w-[80px] text-right">
                      {formatINR(st.amount)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Full-Width Projects & Bills Table */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-red-600" />
              <h2 className="font-bold text-slate-900">Projects &amp; Bills</h2>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                {filteredProjects.length}
              </span>
            </div>
            <Link to="/projects" className="text-xs font-semibold text-blue-700 hover:underline">
              View All →
            </Link>
          </div>

          {/* Search & Status Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setStatusFilter(opt)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    statusFilter === opt
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64 shrink-0">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer, bill #..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs focus:bg-white focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading projects...</div>
        ) : projects.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-500">
              No bills or projects yet. Create your first project to begin billing.
            </p>
            <button
              type="button"
              onClick={() => setShowProjModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
            >
              <Plus className="h-3.5 w-3.5" /> New Bill / Project
            </button>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm text-slate-500">No bills match the current filter.</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStatusFilter('All');
              }}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Bill Cards (< md) */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredProjects.slice(0, 10).map((p) => {
                const net = p.totals?.netPayable || 0;
                const paid = p.totals?.totalPaid || 0;
                const bal = p.totals?.remainingBalance || 0;
                const st = PROJECT_STATUS_STYLES[p.status] || PROJECT_STATUS_STYLES.Draft;
                return (
                  <div key={p._id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/projects/${p._id}`}
                            className="font-mono text-xs font-bold text-blue-700 hover:underline"
                          >
                            {p.projectNumber}
                          </Link>
                          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${st.text}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                            {p.status}
                          </span>
                        </div>
                        <div className="font-bold text-slate-900 text-sm mt-0.5 truncate">
                          {p.customer?.name || 'Customer'}
                        </div>
                        <div className="text-xs text-slate-500 truncate">{p.projectName}</div>
                      </div>
                      <div className="text-[11px] text-slate-400 shrink-0">{formatDate(p.billDate)}</div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                      <div>
                        <div className="text-[10px] uppercase text-slate-400 font-semibold">Net</div>
                        <div className="font-bold text-slate-900">{formatINR(net)}</div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-slate-400 font-semibold">Paid</div>
                        <div className="font-bold text-emerald-700">{formatINR(paid)}</div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-slate-400 font-semibold">Balance</div>
                        <div className={`font-bold ${bal > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                          {formatINR(bal)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-400">
                        {p.roomCount || 0} rooms{p.customer?.mobile ? ` · ${p.customer.mobile}` : ''}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openPdfUrl(`/projects/${p._id}/pdf`)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          <FileDown className="h-3.5 w-3.5 text-slate-500" /> PDF
                        </button>
                        <Link
                          to={`/projects/${p._id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Open
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Bill #</th>
                    <th className="px-4 py-3">Customer &amp; Project</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Net Total</th>
                    <th className="px-4 py-3 text-right">Paid</th>
                    <th className="px-4 py-3 text-right">Balance</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProjects.slice(0, 10).map((p) => {
                    const net = p.totals?.netPayable || 0;
                    const paid = p.totals?.totalPaid || 0;
                    const bal = p.totals?.remainingBalance || 0;
                    return (
                      <tr key={p._id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-5 py-3.5 align-top whitespace-nowrap">
                          <Link
                            to={`/projects/${p._id}`}
                            className="font-mono text-xs font-bold text-blue-700 hover:underline"
                          >
                            {p.projectNumber}
                          </Link>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {formatDate(p.billDate)}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <div className="font-bold text-slate-900">
                            {p.customer?.name || 'Customer'}
                          </div>
                          <div className="text-xs text-slate-500">{p.projectName}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                            {p.customer?.mobile && (
                              <span className="inline-flex items-center gap-1">
                                <Phone className="h-3 w-3" /> {p.customer.mobile}
                              </span>
                            )}
                            <span>{p.roomCount || 0} rooms</span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top whitespace-nowrap">
                          {(() => {
                            const st = PROJECT_STATUS_STYLES[p.status] || PROJECT_STATUS_STYLES.Draft;
                            return (
                              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${st.text}`}>
                                <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                                {p.status}
                              </span>
                            );
                          })()}
                        </td>

                        <td className="px-4 py-3.5 align-top text-right font-bold text-slate-900 whitespace-nowrap">
                          {formatINR(net)}
                        </td>

                        <td className="px-4 py-3.5 align-top text-right font-semibold text-emerald-700 whitespace-nowrap">
                          {formatINR(paid)}
                        </td>

                        <td
                          className={`px-4 py-3.5 align-top text-right font-bold whitespace-nowrap ${
                            bal > 0 ? 'text-rose-600' : 'text-emerald-700'
                          }`}
                        >
                          {formatINR(bal)}
                        </td>

                        <td className="px-5 py-3.5 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openPdfUrl(`/projects/${p._id}/pdf`)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              title="Download / View Bill PDF"
                            >
                              <FileDown className="h-3.5 w-3.5 text-slate-500" />
                              PDF
                            </button>
                            <Link
                              to={`/projects/${p._id}`}
                              className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                            >
                              Open
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <CustomerModal
        open={showCustModal}
        onClose={() => setShowCustModal(false)}
        onSaved={() => loadData()}
      />
      <ProjectModal
        open={showProjModal}
        onClose={() => setShowProjModal(false)}
        onCreated={(created) => navigate(`/projects/${created.project._id}`)}
      />
    </div>
  );
}
