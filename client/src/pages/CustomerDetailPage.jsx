import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Phone, MapPin, Pencil } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { formatINR, formatDate, PROJECT_STATUS_STYLES } from '../utils/formatters.js';
import CustomerModal from '../components/CustomerModal.jsx';
import ProjectModal from '../components/ProjectModal.jsx';

export default function CustomerDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [projOpen, setProjOpen] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await apiRequest(`/customers/${id}`);
      setData(res);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  if (loading) return <div className="p-8 text-sm text-slate-500">Loading customer details...</div>;
  if (!data) return <div className="p-8 text-sm text-rose-600">Customer not found.</div>;

  const { customer, projects, payments } = data;
  const totalNet = projects.reduce((s, p) => s + (p.totals?.netPayable || 0), 0);
  const totalPaid = projects.reduce((s, p) => s + (p.totals?.totalPaid || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Link to="/customers" className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline mb-1">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Customers
          </Link>
          <h1 className="text-2xl font-extrabold text-slate-900">{customer.name}</h1>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 mt-1">
            {customer.mobile && (
              <span className="flex items-center gap-1">
                <Phone className="h-3.5 w-3.5" /> {customer.mobile}
              </span>
            )}
            {customer.address && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" /> {customer.address}
              </span>
            )}
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Pencil className="h-4 w-4" /> Edit
          </button>
          <button
            type="button"
            onClick={() => setProjOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" /> New Project / Bill
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white p-4 border border-slate-200">
          <div className="text-xs font-semibold text-slate-500">TOTAL BILLED</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">{formatINR(totalNet)}</div>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-slate-200">
          <div className="text-xs font-semibold text-slate-500">TOTAL PAID</div>
          <div className="text-xl font-extrabold text-emerald-700 mt-1">{formatINR(totalPaid)}</div>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-slate-200">
          <div className="text-xs font-semibold text-slate-500">REMAINING BALANCE</div>
          <div className="text-xl font-extrabold text-rose-700 mt-1">{formatINR(totalNet - totalPaid)}</div>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-slate-900">
          Projects / Jobs ({projects.length})
        </div>
        {projects.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No projects for this customer yet.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {projects.map((p) => (
              <div key={p._id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-blue-800 bg-blue-50 px-2 py-0.5 rounded">
                      {p.projectNumber}
                    </span>
                    <span className="font-bold text-slate-900">{p.projectName}</span>
                    {(() => {
                      const st = PROJECT_STATUS_STYLES[p.status] || PROJECT_STATUS_STYLES.Draft;
                      return (
                        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${st.text}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                          {p.status}
                        </span>
                      );
                    })()}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Date: {formatDate(p.billDate)} • Rooms/Areas: {p.roomCount}
                  </div>
                </div>
                <div className="flex items-center gap-5">
                  <div className="text-right text-xs">
                    <div className="font-bold text-slate-900 text-sm">{formatINR(p.totals?.netPayable)}</div>
                    <div className="text-rose-700 font-semibold">Bal: {formatINR(p.totals?.remainingBalance)}</div>
                  </div>
                  <Link
                    to={`/projects/${p._id}`}
                    className="rounded-xl bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    Open Workspace
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {payments.length > 0 && (
        <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-slate-900">
            Payment History ({payments.length})
          </div>
          <div className="divide-y divide-slate-100 text-sm">
            {payments.map((pay) => (
              <div key={pay._id} className="px-5 py-3 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-slate-900">{pay.paymentMode}</span>
                  <span className="text-xs text-slate-500 ml-2">{formatDate(pay.paymentDate)}</span>
                  {pay.note && <div className="text-xs text-slate-500">{pay.note}</div>}
                </div>
                <div className="font-bold text-emerald-700">{formatINR(pay.amount)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <CustomerModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        initialCustomer={customer}
        onSaved={() => load()}
      />
      <ProjectModal
        open={projOpen}
        onClose={() => setProjOpen(false)}
        preselectedCustomerId={customer._id}
        onCreated={(created) => navigate(`/projects/${created.project._id}`)}
      />
    </div>
  );
}
