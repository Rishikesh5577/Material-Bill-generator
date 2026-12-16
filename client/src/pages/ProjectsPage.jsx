import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search, Trash2, FileDown, Phone, ChevronLeft, ChevronRight } from 'lucide-react';
import { apiRequest, openPdfUrl } from '../api/client.js';
import { formatINR, formatDate, PROJECT_STATUS_STYLES } from '../utils/formatters.js';
import ProjectModal from '../components/ProjectModal.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';

const PAGE_SIZE = 20;

export default function ProjectsPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
      });
      if (statusFilter) params.set('status', statusFilter);
      if (debouncedSearch) params.set('q', debouncedSearch);

      const res = await apiRequest(`/projects?${params.toString()}`);
      const items = Array.isArray(res) ? res : res.items || [];
      setProjects(items);
      setTotalCount(res.totalCount ?? items.length);
      setTotalPages(res.totalPages ?? 1);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, debouncedSearch]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  async function handleDelete() {
    if (!deleting) return;
    await apiRequest(`/projects/${deleting._id}`, { method: 'DELETE' });
    setDeleting(null);
    if (projects.length === 1 && page > 1) {
      setPage((prev) => prev - 1);
    } else {
      loadProjects();
    }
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
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 shadow-xs shrink-0"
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
                onClick={() => {
                  setStatusFilter(opt.value);
                  setPage(1);
                }}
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
        ) : projects.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {!statusFilter && !debouncedSearch ? (
              <>
                No projects found. Click <strong>New Bill / Project</strong> to create one.
              </>
            ) : (
              'No bills match the current filter.'
            )}
          </div>
        ) : (
          <>
            {/* Mobile Bills List (< md) */}
            <div className="md:hidden divide-y divide-slate-100">
              {projects.map((p, idx) => {
                const net = p.totals?.netPayable || 0;
                const paid = p.totals?.totalPaid || 0;
                const bal = p.totals?.remainingBalance || 0;
                const rowNumber = (page - 1) * PAGE_SIZE + idx + 1;
                const st = PROJECT_STATUS_STYLES[p.status] || PROJECT_STATUS_STYLES.Draft;
                return (
                  <div key={p._id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono text-slate-400">#{rowNumber}</span>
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
                        <div className="text-xs text-slate-600 truncate">{p.projectName}</div>
                      </div>
                      <div className="text-right text-[11px] text-slate-400 shrink-0">
                        <div>{formatDate(p.billDate)}</div>
                        <div className="mt-0.5">{p.roomCount || 0} rooms</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                      <div>
                        <div className="text-[10px] uppercase text-slate-400 font-semibold">Net Total</div>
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
                      <span className="text-[11px] text-slate-400 truncate">
                        {p.customer?.mobile ? (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3" /> {p.customer.mobile}
                          </span>
                        ) : (
                          'No mobile'
                        )}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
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
                        <button
                          type="button"
                          onClick={() => setDeleting(p)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete project"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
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
                  {projects.map((p, idx) => {
                    const net = p.totals?.netPayable || 0;
                    const paid = p.totals?.totalPaid || 0;
                    const bal = p.totals?.remainingBalance || 0;
                    const rowNumber = (page - 1) * PAGE_SIZE + idx + 1;
                    return (
                      <tr key={p._id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3.5 text-xs text-slate-400 font-mono">
                          {rowNumber}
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
            </table>
          </div>

          <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
            <div>
              Showing{' '}
              <span className="font-bold text-slate-900">
                {(page - 1) * PAGE_SIZE + 1}–{(page - 1) * PAGE_SIZE + projects.length}
              </span>{' '}
              of <span className="font-bold text-slate-900">{totalCount}</span> bills
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <span className="px-2 font-semibold text-slate-700">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          </>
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
