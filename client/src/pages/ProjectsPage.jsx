import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search, Trash2, FileDown, Phone } from 'lucide-react';
import { apiRequest, openPdfUrl } from '../api/client.js';
import { formatINR, formatDate } from '../utils/formatters.js';
import ProjectModal from '../components/ProjectModal.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';

const STATUS_BADGE = {
  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
  'In Progress': 'bg-amber-50 text-amber-800 border-amber-200',
  Completed: 'bg-blue-50 text-blue-800 border-blue-200',
  Billed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export default function ProjectsPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(null);

  async function loadProjects() {
    setLoading(true);
    try {
      const list = await apiRequest('/projects');
      setProjects(list);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProjects();
  }, []);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter === 'Pending Dues' && (p.totals?.remainingBalance || 0) <= 0) {
        return false;
      }
      if (statusFilter && statusFilter !== 'Pending Dues' && p.status !== statusFilter) {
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

  const summaryTotals = useMemo(() => {
    return filteredProjects.reduce(
      (acc, p) => {
        acc.rooms += Number(p.roomCount) || 0;
        acc.net += Number(p.totals?.netPayable) || 0;
        acc.paid += Number(p.totals?.totalPaid) || 0;
        acc.balance += Number(p.totals?.remainingBalance) || 0;
        return acc;
      },
      { rooms: 0, net: 0, paid: 0, balance: 0 }
    );
  }, [filteredProjects]);

  async function handleDelete() {
    if (!deleting) return;
    await apiRequest(`/projects/${deleting._id}`, { method: 'DELETE' });
    setDeleting(null);
    loadProjects();
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Projects &amp; Bills
          </h1>
          <p className="text-sm text-slate-500">
            Open any job to enter room measurements, calculate window bills, or generate consolidated PDFs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 shadow-xs shrink-0"
        >
          <Plus className="h-4 w-4" />
          New Bill / Project
        </button>
      </div>

      {/* Table Card */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
        {/* Filter & Search Toolbar */}
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { label: 'All Statuses', value: '' },
              { label: 'Pending Dues', value: 'Pending Dues' },
              { label: 'Draft', value: 'Draft' },
              { label: 'In Progress', value: 'In Progress' },
              { label: 'Billed', value: 'Billed' },
              { label: 'Completed', value: 'Completed' },
            ].map((opt) => (
              <button
                key={opt.value || 'all'}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  statusFilter === opt.value
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72 shrink-0">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer, bill no, or project..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs focus:bg-white focus:border-slate-400 focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading projects...</div>
        ) : filteredProjects.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {projects.length === 0 ? (
              <>
                No projects found. Click <strong>New Bill / Project</strong> to create one.
              </>
            ) : (
              'No bills match the current filter.'
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 w-10">#</th>
                  <th className="px-4 py-3">Bill / Job No</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Project / Site Name</th>
                  <th className="px-4 py-3 text-center">Rooms</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Net Total</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProjects.map((p, idx) => {
                  const net = p.totals?.netPayable || 0;
                  const paid = p.totals?.totalPaid || 0;
                  const bal = p.totals?.remainingBalance || 0;
                  return (
                    <tr key={p._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3.5 text-xs text-slate-400 font-mono">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <Link
                          to={`/projects/${p._id}`}
                          className="font-mono text-xs font-bold text-blue-700 hover:underline"
                        >
                          {p.projectNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900">
                          {p.customer?.name || 'Customer'}
                        </div>
                        {p.customer?.mobile && (
                          <div className="text-[11px] text-slate-400 inline-flex items-center gap-1 mt-0.5">
                            <Phone className="h-3 w-3" /> {p.customer.mobile}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700 font-medium">
                        {p.projectName}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                          {p.roomCount || 0}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {formatDate(p.billDate)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            STATUS_BADGE[p.status] || STATUS_BADGE.Draft
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold text-slate-900 whitespace-nowrap">
                        {formatINR(net)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-emerald-700 whitespace-nowrap">
                        {formatINR(paid)}
                      </td>
                      <td
                        className={`px-4 py-3.5 text-right font-bold whitespace-nowrap ${
                          bal > 0 ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {formatINR(bal)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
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
                          <button
                            type="button"
                            onClick={() => setDeleting(p)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete project"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-slate-50 border-t border-slate-200 text-xs font-bold text-slate-700">
                <tr>
                  <td colSpan={4} className="px-4 py-3 text-right uppercase tracking-wide text-slate-500">
                    Totals ({filteredProjects.length})
                  </td>
                  <td className="px-4 py-3 text-center text-slate-900">
                    {summaryTotals.rooms}
                  </td>
                  <td colSpan={2} className="px-4 py-3" />
                  <td className="px-4 py-3 text-right text-slate-900 whitespace-nowrap">
                    {formatINR(summaryTotals.net)}
                  </td>
                  <td className="px-4 py-3 text-right text-emerald-700 whitespace-nowrap">
                    {formatINR(summaryTotals.paid)}
                  </td>
                  <td
                    className={`px-4 py-3 text-right whitespace-nowrap ${
                      summaryTotals.balance > 0 ? 'text-rose-600' : 'text-emerald-700'
                    }`}
                  >
                    {formatINR(summaryTotals.balance)}
                  </td>
                  <td className="px-4 py-3" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      <ProjectModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={(created) => navigate(`/projects/${created.project._id}`)}
      />

      <ConfirmModal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Archive Project"
        message={`Are you sure you want to archive "${deleting?.projectNumber} - ${deleting?.projectName}"?`}
      />
    </div>
  );
}
