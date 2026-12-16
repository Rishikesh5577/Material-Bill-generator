import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  IndianRupee,
  Wallet,
  Plus,
  ArrowRight,
  FileText,
  Search,
  CheckCircle2,
  FileDown,
  Phone,
  PieChart,
  TrendingUp,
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

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowCustModal(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs"
          >
            <Plus className="h-4 w-4 text-blue-700" />
            New Customer
          </button>
          <button
            type="button"
            onClick={() => setShowProjModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 shadow-xs"
          >
            <Plus className="h-4 w-4" />
            New Bill / Project
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Total Billed */}
        <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Total Billed
            </span>
            <div className="h-9 w-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <IndianRupee className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-extrabold text-slate-900">
              {formatINR(metrics.totalBilled)}
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>
                Across {projects.length} bill{projects.length === 1 ? '' : 's'}
              </span>
              <span className="font-semibold text-slate-700">{metrics.collectionPct}% paid</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${metrics.collectionPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Collected */}
        <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Amount Collected
            </span>
            <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-extrabold text-emerald-700">
              {formatINR(metrics.totalPaid)}
            </div>
            <div className="mt-2 text-xs text-slate-500">
              {metrics.settledCount > 0
                ? `${metrics.settledCount} bill${metrics.settledCount === 1 ? '' : 's'} fully settled`
                : 'No settled bills yet'}
            </div>
          </div>
        </div>

        {/* Remaining Balance */}
        <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Pending Balance
            </span>
            <div className="h-9 w-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <Wallet className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-extrabold text-rose-600">
              {formatINR(metrics.totalBalance)}
            </div>
            <div className="mt-2 text-xs text-slate-500">
              {metrics.pendingCount > 0
                ? `${metrics.pendingCount} bill${metrics.pendingCount === 1 ? '' : 's'} awaiting payment`
                : 'All customer dues cleared'}
            </div>
          </div>
        </div>

        {/* Directory */}
        <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Directory
            </span>
            <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <Users className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Link
              to="/projects"
              className="rounded-xl bg-slate-50 hover:bg-slate-100 p-2.5 transition-colors"
            >
              <div className="text-xl font-extrabold text-slate-900">{projects.length}</div>
              <div className="text-[11px] font-semibold text-blue-700 flex items-center gap-1 mt-0.5">
                Bills / Jobs <ArrowRight className="h-3 w-3" />
              </div>
            </Link>
            <Link
              to="/customers"
              className="rounded-xl bg-slate-50 hover:bg-slate-100 p-2.5 transition-colors"
            >
              <div className="text-xl font-extrabold text-slate-900">{customerCount}</div>
              <div className="text-[11px] font-semibold text-blue-700 flex items-center gap-1 mt-0.5">
                Customers <ArrowRight className="h-3 w-3" />
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Chart 1: Collection Ratio Donut */}
        <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs p-5 flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-3">
            <div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <PieChart className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Collection Ratio</h2>
              <p className="text-[11px] text-slate-500">Paid vs pending share</p>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center my-2">
            <div className="relative h-36 w-36 flex items-center justify-center">
              <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke="#FFE4E6"
                  strokeWidth="12"
                />
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={`${paidArc} ${circumference}`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-extrabold text-slate-900">
                  {metrics.collectionPct}%
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Collected
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Collected
              </span>
              <span className="font-bold text-emerald-700">{formatINR(metrics.totalPaid)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400" /> Pending
              </span>
              <span className="font-bold text-rose-600">{formatINR(metrics.totalBalance)}</span>
            </div>
          </div>
        </div>

        {/* Chart 2: Bill Status Breakdown */}
        <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs p-5 flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-3">
            <div className="h-8 w-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
              <TrendingUp className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Jobs by Status</h2>
              <p className="text-[11px] text-slate-500">{projects.length} total bills</p>
            </div>
          </div>

          <div className="space-y-3.5 my-auto">
            {metrics.statusStats.map((st) => (
              <div key={st.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    <span className={`h-2 w-2 rounded-full ${st.dot}`} />
                    {st.label}
                    <span className="text-slate-400 font-normal">({st.count})</span>
                  </span>
                  <span className="font-bold text-slate-900">{formatINR(st.amount)}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${st.bar} transition-all duration-300`}
                    style={{ width: `${st.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>Settled bills</span>
            <span className="font-bold text-slate-800">
              {metrics.settledCount} / {projects.length}
            </span>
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
