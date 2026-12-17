import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileDown, Eye, Plus, Lock } from 'lucide-react';
import { apiRequest, openPdfUrl } from '../api/client.js';
import { formatINR, formatDate } from '../utils/formatters.js';

export default function ProjectInvoices({ summary }) {
  const { project, rooms } = summary;
  const [invoices, setInvoices] = useState([]);
  const [scopeType, setScopeType] = useState('project');
  const [scopeId, setScopeId] = useState('');
  const [documentType, setDocumentType] = useState('Invoice');
  const [creating, setCreating] = useState(false);

  const isProjectHierarchy = project?.hierarchyMode === 'project';
  const allFlats = (rooms || []).flatMap((r) =>
    (r.units || []).map((u) => ({ ...u, roomName: r.name }))
  );
  const allWindows = allFlats.flatMap((u) =>
    (u.windows || []).map((w) => ({ ...w, flatName: u.name, roomName: u.roomName }))
  );
  const windowChoices = isProjectHierarchy ? allWindows : allFlats;

  async function loadInvoices() {
    const list = await apiRequest(`/invoices?projectId=${project._id}`);
    setInvoices(list);
  }

  useEffect(() => {
    loadInvoices();
  }, [project._id]);

  async function handleCreateSnapshot(e) {
    e.preventDefault();
    setCreating(true);
    try {
      await apiRequest(`/projects/${project._id}/invoices`, {
        method: 'POST',
        body: {
          scopeType,
          scopeId: scopeType === 'project' ? project._id : scopeId,
          documentType,
        },
      });
      await loadInvoices();
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-blue-50 p-2.5 text-blue-800">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900">
              Generate Immutable Bill / Estimate Snapshot
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Saved snapshots freeze rates and quantities permanently—even if default rates change in the future.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateSnapshot} className="flex flex-wrap items-end gap-2.5">
          <div className="flex-1 min-w-[165px]">
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Bill Scope</label>
            <select
              value={scopeType}
              onChange={(e) => {
                const next = e.target.value;
                setScopeType(next);
                if (next === 'window' && windowChoices[0]) setScopeId(windowChoices[0]._id);
                if (next === 'flat' && allFlats[0]) setScopeId(allFlats[0]._id);
                if (next === 'room' && rooms[0]) setScopeId(rooms[0]._id);
              }}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white focus:border-blue-600 focus:outline-none"
            >
              <option value="project">Full Consolidated Project</option>
              <option value="room">{isProjectHierarchy ? 'Single Floor / Area' : 'Single Flat / Room'}</option>
              {isProjectHierarchy && <option value="flat">Single Flat / Room</option>}
              <option value="window">Single Window / Wall</option>
            </select>
          </div>

          {scopeType === 'room' && (
            <div className="flex-1 min-w-[165px]">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {isProjectHierarchy ? 'Select Floor / Area' : 'Select Flat / Room'}
              </label>
              <select
                value={scopeId}
                onChange={(e) => setScopeId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white focus:border-blue-600 focus:outline-none"
                required
              >
                {rooms.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {scopeType === 'flat' && (
            <div className="flex-1 min-w-[165px]">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Select Flat / Room</label>
              <select
                value={scopeId}
                onChange={(e) => setScopeId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white focus:border-blue-600 focus:outline-none"
                required
              >
                {allFlats.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.roomName} › {u.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {scopeType === 'window' && (
            <div className="flex-1 min-w-[165px]">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Select Window / Wall
              </label>
              <select
                value={scopeId}
                onChange={(e) => setScopeId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white focus:border-blue-600 focus:outline-none"
                required
              >
                {windowChoices.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.roomName} › {u.flatName ? `${u.flatName} › ` : ''}{u.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex-1 min-w-[165px]">
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Document Type</label>
            <select
              value={documentType}
              onChange={(e) => setDocumentType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white focus:border-blue-600 focus:outline-none"
            >
              <option value="Invoice">Final Bill / Invoice</option>
              <option value="Estimate">Estimate / Quotation</option>
              <option value="Measurement Sheet">Measurement Sheet</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="w-full sm:w-auto shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 shadow-xs"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span>{creating ? 'Saving...' : 'Generate Snapshot'}</span>
          </button>
        </form>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-slate-900">
          Saved Bills & Estimates ({invoices.length})
        </div>
        {invoices.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No frozen invoice snapshots created yet. Generate one above or download live PDFs from the Register.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {invoices.map((inv) => (
              <div
                key={inv._id}
                className="px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
              >
                <div className="min-w-[220px] flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="shrink-0 whitespace-nowrap font-mono text-xs font-bold text-blue-800 bg-blue-50 px-2 py-0.5 rounded">
                      {inv.invoiceNumber}
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-sm font-bold text-slate-900">
                      {inv.documentType}
                    </span>
                    <span
                      title={`${inv.scopeType}: ${inv.scopeName}`}
                      className="max-w-full truncate rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 uppercase"
                    >
                      {inv.scopeType}: {inv.scopeName}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    Created: {formatDate(inv.billDate)} • Status: <strong className="text-slate-700">{inv.status}</strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0 ml-auto">
                  <div className="text-right whitespace-nowrap mr-1">
                    <div className="text-sm font-extrabold text-slate-900">{formatINR(inv.netPayable)}</div>
                    {inv.scopeType === 'project' && (
                      <div className="text-[11px] text-rose-700 font-semibold">
                        Bal: {formatINR(inv.balanceSnapshot)}
                      </div>
                    )}
                  </div>
                  <Link
                    to={`/invoices/${inv._id}`}
                    className="whitespace-nowrap inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Eye className="h-3.5 w-3.5 shrink-0" /> Preview
                  </Link>
                  <button
                    type="button"
                    onClick={() => openPdfUrl(`/invoices/${inv._id}/pdf`)}
                    className="whitespace-nowrap inline-flex items-center gap-1 rounded-lg bg-blue-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <FileDown className="h-3.5 w-3.5 shrink-0" /> PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
