import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  FolderKanban,
  IndianRupee,
  Wallet,
  Plus,
  ArrowRight,
  FileText,
  Search,
  CheckCircle2,
  FileDown,
  Layers,
  Settings,
  Phone,
} from 'lucide-react';
import { apiRequest, openPdfUrl } from '../api/client.js';
import { formatINR, formatDate } from '../utils/formatters.js';
import CustomerModal from '../components/CustomerModal.jsx';
import ProjectModal from '../components/ProjectModal.jsx';

const STATUS_BADGE = {
  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
  'In Progress': 'bg-amber-50 text-amber-800 border-amber-200',
  Completed: 'bg-blue-50 text-blue-800 border-blue-200',
  Billed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

const FILTER_OPTIONS = ['All', 'Pending Dues', 'Draft', 'In Progress', 'Billed', 'Completed'];

export default function DashboardPage() {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showCustModal, setShowCustModal] = useState(false);
  const [showProjModal, setShowProjModal] = useState(false);

  async function loadData() {
    setLoading(true);
    try {
      const [cList, pList] = await Promise.all([apiRequest('/customers'), apiRequest('/projects')]);
      setCustomers(cList);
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
    const totalBalance = projects.reduce((s, p) => s + (p.totals?.remainingBalance || 0), 0);
    const collectionPct = totalBilled > 0 ? Math.min(100, Math.round((totalPaid / totalBilled) * 100)) : 0;

    const pendingProjects = projects
      .filter((p) => (p.totals?.remainingBalance || 0) > 0)
      .sort((a, b) => (b.totals?.remainingBalance || 0) - (a.totals?.remainingBalance || 0));

    const settledCount = projects.filter(
      (p) => (p.totals?.netPayable || 0) > 0 && (p.totals?.remainingBalance || 0) <= 0
    ).length;

    return {
      totalBilled,
      totalPaid,
      totalBalance,
      collectionPct,
      pendingProjects,
      settledCount,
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Billing Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track total billed amounts, payments collected, pending customer dues, and recent jobs.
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
              <span>Across {projects.length} bill{projects.length === 1 ? '' : 's'}</span>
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
              {metrics.pendingProjects.length > 0
                ? `${metrics.pendingProjects.length} bill${metrics.pendingProjects.length === 1 ? '' : 's'} awaiting payment`
                : 'All customer dues cleared'}
            </div>
          </div>
        </div>

        {/* Customers & Jobs Directory */}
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
              <div className="text-xl font-extrabold text-slate-900">{customers.length}</div>
              <div className="text-[11px] font-semibold text-blue-700 flex items-center gap-1 mt-0.5">
                Customers <ArrowRight className="h-3 w-3" />
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Content Grid: Bills Table + Actionable Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        {/* Left 2/3: Projects & Bills Table */}
        <div className="xl:col-span-2 rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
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

              <div className="relative w-full sm:w-56 shrink-0">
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
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Bill #</th>
                    <th className="px-4 py-3">Customer &amp; Project</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Net Total</th>
                    <th className="px-4 py-3 text-right">Paid</th>
                    <th className="px-4 py-3 text-right">Balance</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProjects.slice(0, 10).map((p) => {
                    const net = p.totals?.netPayable || 0;
                    const paid = p.totals?.totalPaid || 0;
                    const bal = p.totals?.remainingBalance || 0;
                    return (
                      <tr key={p._id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3.5 align-top whitespace-nowrap">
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
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              STATUS_BADGE[p.status] || STATUS_BADGE.Draft
                            }`}
                          >
                            {p.status}
                          </span>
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

                        <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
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
          )}
        </div>

        {/* Right 1/3: Pending Dues + Quick Access */}
        <div className="space-y-5">
          {/* Pending Customer Dues */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
                <Wallet className="h-4 w-4 text-rose-600" />
                Pending Dues
              </h2>
              <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700">
                {metrics.pendingProjects.length}
              </span>
            </div>

            {metrics.pendingProjects.length === 0 ? (
              <div className="p-6 text-center text-xs text-emerald-700 font-medium bg-emerald-50/40">
                All customer balances are settled.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {metrics.pendingProjects.slice(0, 5).map((p) => {
                  const net = p.totals?.netPayable || 0;
                  const paid = p.totals?.totalPaid || 0;
                  const bal = p.totals?.remainingBalance || 0;
                  const pct = net > 0 ? Math.min(100, Math.round((paid / net) * 100)) : 0;
                  return (
                    <Link
                      key={p._id}
                      to={`/projects/${p._id}`}
                      className="block px-5 py-3.5 hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-900 truncate">
                            {p.customer?.name || 'Customer'}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {p.projectNumber} · {p.projectName}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-sm font-extrabold text-rose-600">
                            {formatINR(bal)}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            of {formatINR(net)}
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-slate-500">{pct}%</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick Shortcuts */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs p-4">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-3">
              Quick Access
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                to="/categories"
                className="rounded-xl border border-slate-200 p-3 hover:border-slate-300 hover:bg-slate-50 transition-colors"
              >
                <Layers className="h-4 w-4 text-blue-700 mb-1.5" />
                <div className="text-xs font-bold text-slate-900">Categories &amp; Rates</div>
                <div className="text-[11px] text-slate-500">Manage pricing</div>
              </Link>

              <Link
                to="/customers"
                className="rounded-xl border border-slate-200 p-3 hover:border-slate-300 hover:bg-slate-50 transition-colors"
              >
                <Users className="h-4 w-4 text-indigo-700 mb-1.5" />
                <div className="text-xs font-bold text-slate-900">Customers</div>
                <div className="text-[11px] text-slate-500">View contacts</div>
              </Link>

              <Link
                to="/projects"
                className="rounded-xl border border-slate-200 p-3 hover:border-slate-300 hover:bg-slate-50 transition-colors"
              >
                <FolderKanban className="h-4 w-4 text-red-600 mb-1.5" />
                <div className="text-xs font-bold text-slate-900">All Bills</div>
                <div className="text-[11px] text-slate-500">Search &amp; manage</div>
              </Link>

              <Link
                to="/settings"
                className="rounded-xl border border-slate-200 p-3 hover:border-slate-300 hover:bg-slate-50 transition-colors"
              >
                <Settings className="h-4 w-4 text-slate-700 mb-1.5" />
                <div className="text-xs font-bold text-slate-900">Settings</div>
                <div className="text-[11px] text-slate-500">Shop &amp; GST rules</div>
              </Link>
            </div>
          </div>
        </div>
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
