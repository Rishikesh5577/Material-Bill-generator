import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Phone, Pencil, Trash2, FolderOpen, ChevronLeft, ChevronRight } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { formatINR } from '../utils/formatters.js';
import CustomerModal from '../components/CustomerModal.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';

const PAGE_SIZE = 20;

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [balanceFilter, setBalanceFilter] = useState('All'); // 'All' | 'Due' | 'Settled'
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
      });
      if (balanceFilter !== 'All') params.set('balanceFilter', balanceFilter);
      if (debouncedSearch) params.set('q', debouncedSearch);

      const res = await apiRequest(`/customers?${params.toString()}`);
      const items = Array.isArray(res) ? res : res.items || [];
      setCustomers(items);
      setTotalCount(res.totalCount ?? items.length);
      setTotalPages(res.totalPages ?? 1);
    } finally {
      setLoading(false);
    }
  }, [page, balanceFilter, debouncedSearch]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  async function handleDelete() {
    if (!deleting) return;
    await apiRequest(`/customers/${deleting._id}`, { method: 'DELETE' });
    setDeleting(null);
    if (customers.length === 1 && page > 1) {
      setPage((prev) => prev - 1);
    } else {
      loadCustomers();
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Customers
          </h1>
          <p className="text-sm text-slate-500">
            Manage customers, contact details, billed totals, and pending balances.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 shadow-xs shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Customer
        </button>
      </div>

      {/* Table Card */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
        {/* Filter & Search Toolbar */}
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {['All', 'Due', 'Settled'].map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setBalanceFilter(opt);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  balanceFilter === opt
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {opt === 'Due' ? 'Pending Balance' : opt}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72 shrink-0">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, mobile, or address..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs focus:bg-white focus:border-slate-400 focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading customers...</div>
        ) : customers.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No customers found.{' '}
            {balanceFilter === 'All' && !debouncedSearch && (
              <>
                Click <strong>Add Customer</strong> to create one.
              </>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Customer Cards (< md) */}
            <div className="md:hidden divide-y divide-slate-100">
              {customers.map((c, idx) => {
                const bal = Number(c.remainingBalance) || 0;
                const rowNumber = (page - 1) * PAGE_SIZE + idx + 1;
                return (
                  <div key={c._id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono text-slate-400">#{rowNumber}</span>
                          <Link
                            to={`/customers/${c._id}`}
                            className="font-bold text-slate-900 text-sm hover:text-blue-700 truncate"
                          >
                            {c.name}
                          </Link>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                          {c.mobile && (
                            <a href={`tel:${c.mobile}`} className="inline-flex items-center gap-1 text-blue-700 font-medium">
                              <Phone className="h-3 w-3" /> {c.mobile}
                            </a>
                          )}
                          {c.address && <span className="truncate">{c.address}</span>}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                        {c.projectCount || 0} bills
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                      <div>
                        <div className="text-[10px] uppercase text-slate-400 font-semibold">Billed</div>
                        <div className="font-bold text-slate-900">{formatINR(c.totalBilled)}</div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-slate-400 font-semibold">Paid</div>
                        <div className="font-bold text-emerald-700">{formatINR(c.totalPaid)}</div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-slate-400 font-semibold">Balance</div>
                        <div className={`font-bold ${bal > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                          {formatINR(bal)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-1.5">
                      <Link
                        to={`/customers/${c._id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800"
                      >
                        <FolderOpen className="h-3.5 w-3.5" /> Details
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(c);
                          setModalOpen(true);
                        }}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
                        title="Edit customer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(c)}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete customer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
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
                    <th className="px-4 py-3">Customer Name</th>
                    <th className="px-4 py-3">Mobile</th>
                    <th className="px-4 py-3">Address</th>
                    <th className="px-4 py-3 text-center">Bills / Jobs</th>
                    <th className="px-4 py-3 text-right">Total Billed</th>
                    <th className="px-4 py-3 text-right">Paid</th>
                    <th className="px-4 py-3 text-right">Balance</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customers.map((c, idx) => {
                    const bal = Number(c.remainingBalance) || 0;
                    const rowNumber = (page - 1) * PAGE_SIZE + idx + 1;
                    return (
                      <tr key={c._id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3.5 text-xs text-slate-400 font-mono">
                          {rowNumber}
                        </td>
                      <td className="px-4 py-3.5">
                        <Link
                          to={`/customers/${c._id}`}
                          className="font-bold text-slate-900 hover:text-blue-700 hover:underline"
                        >
                          {c.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {c.mobile ? (
                          <span className="inline-flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 text-slate-400" />
                            {c.mobile}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 max-w-xs truncate">
                        {c.address || <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                          {c.projectCount || 0}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-slate-900 whitespace-nowrap">
                        {formatINR(c.totalBilled)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-emerald-700 whitespace-nowrap">
                        {formatINR(c.totalPaid)}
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
                          <Link
                            to={`/customers/${c._id}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                          >
                            <FolderOpen className="h-3.5 w-3.5" />
                            Details
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(c);
                              setModalOpen(true);
                            }}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            title="Edit customer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(c)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete customer"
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
                {(page - 1) * PAGE_SIZE + 1}–{(page - 1) * PAGE_SIZE + customers.length}
              </span>{' '}
              of <span className="font-bold text-slate-900">{totalCount}</span> customers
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

      <CustomerModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialCustomer={editing}
        onSaved={() => loadCustomers()}
      />

      <ConfirmModal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete Customer"
        message={`Are you sure you want to archive customer "${deleting?.name}"?`}
      />
    </div>
  );
}
