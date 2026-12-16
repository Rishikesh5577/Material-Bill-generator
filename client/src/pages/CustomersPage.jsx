import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Phone, Pencil, Trash2, FolderOpen } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { formatINR } from '../utils/formatters.js';
import CustomerModal from '../components/CustomerModal.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [balanceFilter, setBalanceFilter] = useState('All'); // 'All' | 'Due' | 'Settled'
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  async function loadCustomers(q = search) {
    setLoading(true);
    try {
      const list = await apiRequest(`/customers${q ? `?q=${encodeURIComponent(q)}` : ''}`);
      setCustomers(list);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCustomers('');
  }, []);

  async function handleDelete() {
    if (!deleting) return;
    await apiRequest(`/customers/${deleting._id}`, { method: 'DELETE' });
    setDeleting(null);
    loadCustomers();
  }

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      const bal = Number(c.remainingBalance) || 0;
      if (balanceFilter === 'Due' && bal <= 0) return false;
      if (balanceFilter === 'Settled' && bal > 0) return false;
      if (!q) return true;
      return (
        (c.name || '').toLowerCase().includes(q) ||
        (c.mobile || '').toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q)
      );
    });
  }, [customers, balanceFilter, search]);

  const summaryTotals = useMemo(() => {
    return filteredCustomers.reduce(
      (acc, c) => {
        acc.projects += Number(c.projectCount) || 0;
        acc.billed += Number(c.totalBilled) || 0;
        acc.paid += Number(c.totalPaid) || 0;
        acc.balance += Number(c.remainingBalance) || 0;
        return acc;
      },
      { projects: 0, billed: 0, paid: 0, balance: 0 }
    );
  }, [filteredCustomers]);

  const totalDue = useMemo(
    () => customers.reduce((s, c) => s + (Number(c.remainingBalance) || 0), 0),
    [customers]
  );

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
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 shadow-xs shrink-0"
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
                onClick={() => setBalanceFilter(opt)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  balanceFilter === opt
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {opt === 'Due' ? 'Pending Balance' : opt}
              </button>
            ))}
            <span className="ml-1 text-xs text-slate-500">
              Showing <strong>{filteredCustomers.length}</strong> of {customers.length} · Total Due:{' '}
              <strong className="text-rose-600">{formatINR(totalDue)}</strong>
            </span>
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
        ) : filteredCustomers.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No customers found.{' '}
            {customers.length === 0 && (
              <>
                Click <strong>Add Customer</strong> to create one.
              </>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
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
                {filteredCustomers.map((c, idx) => {
                  const bal = Number(c.remainingBalance) || 0;
                  return (
                    <tr key={c._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3.5 text-xs text-slate-400 font-mono">
                        {idx + 1}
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
              <tfoot className="bg-slate-50 border-t border-slate-200 text-xs font-bold text-slate-700">
                <tr>
                  <td colSpan={4} className="px-4 py-3 text-right uppercase tracking-wide text-slate-500">
                    Totals ({filteredCustomers.length})
                  </td>
                  <td className="px-4 py-3 text-center text-slate-900">
                    {summaryTotals.projects}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-900 whitespace-nowrap">
                    {formatINR(summaryTotals.billed)}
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
