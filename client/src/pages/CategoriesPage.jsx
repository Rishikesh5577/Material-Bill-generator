import React, { useState } from 'react';
import { Plus, Pencil, CheckCircle2, XCircle } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { CALC_TYPE_LABELS, formatINR } from '../utils/formatters.js';
import { useApp } from '../context/AppContext.jsx';
import Modal from '../components/Modal.jsx';

export default function CategoriesPage() {
  const { categories, refreshCategories } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    code: '',
    calculationType: 'feet_inches_nag',
    defaultRate: '50',
    unitLabel: 'ft',
    includeInNewUnits: false,
    isActive: true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function openCreate() {
    setEditing(null);
    setForm({
      name: '',
      code: '',
      calculationType: 'feet_inches_nag',
      defaultRate: '50',
      unitLabel: 'ft',
      includeInNewUnits: false,
      isActive: true,
    });
    setError('');
    setModalOpen(true);
  }

  function openEdit(cat) {
    setEditing(cat);
    setForm({
      name: cat.name,
      code: cat.code || '',
      calculationType: cat.calculationType,
      defaultRate: String(cat.defaultRate ?? 0),
      unitLabel: cat.unitLabel || 'ft',
      includeInNewUnits: Boolean(cat.includeInNewUnits),
      isActive: Boolean(cat.isActive),
    });
    setError('');
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        ...form,
        defaultRate: Number(form.defaultRate) || 0,
      };
      if (editing) {
        await apiRequest(`/categories/${editing._id}`, { method: 'PATCH', body: payload });
      } else {
        await apiRequest('/categories', { method: 'POST', body: payload });
      }
      await refreshCategories();
      setModalOpen(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(cat) {
    await apiRequest(`/categories/${cat._id}`, {
      method: 'PATCH',
      body: { isActive: !cat.isActive },
    });
    await refreshCategories();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Work Categories &amp; Default Rates
          </h1>
          <p className="text-sm text-slate-500">
            Configure FB, Atti/Patti, Chappas, Polish, L Groove, Tile sizes, or create new Custom Categories. Changing defaults never alters old bills.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 shadow-sm shrink-0"
        >
          <Plus className="h-4 w-4" /> New Custom Category
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-xs">
        {/* Mobile Category Cards (< md) */}
        <div className="md:hidden divide-y divide-slate-100">
          {categories.map((cat) => {
            const typeInfo = CALC_TYPE_LABELS[cat.calculationType] || {
              en: cat.calculationType,
              example: '',
            };
            return (
              <div
                key={cat._id}
                className={`p-4 space-y-2.5 ${!cat.isActive ? 'opacity-60 bg-slate-50' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 text-sm">{cat.name}</div>
                    <div className="text-xs text-slate-600 mt-0.5">{typeInfo.en}</div>
                    {typeInfo.example && (
                      <div className="text-[11px] font-mono text-slate-400">{typeInfo.example}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleActive(cat)}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      cat.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {cat.isActive ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Active
                      </>
                    ) : (
                      <>
                        <XCircle className="h-3.5 w-3.5" /> Inactive
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-slate-900">
                      {formatINR(cat.defaultRate)}{' '}
                      <span className="font-normal text-slate-500">/ {cat.unitLabel}</span>
                    </span>
                    {cat.includeInNewUnits && (
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                        Auto
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openEdit(cat)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Table (md+) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Category Name</th>
                <th className="px-4 py-3">Calculation Formula</th>
                <th className="px-4 py-3 text-right">Default Rate</th>
                <th className="px-4 py-3 text-center">Auto in New Window</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categories.map((cat) => {
                const typeInfo = CALC_TYPE_LABELS[cat.calculationType] || {
                  en: cat.calculationType,
                  example: '',
                };
                return (
                  <tr key={cat._id} className={!cat.isActive ? 'opacity-50 bg-slate-50' : ''}>
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-900">{cat.name}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-700 text-xs">{typeInfo.en}</div>
                      <div className="text-[11px] font-mono text-slate-400">{typeInfo.example}</div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold text-slate-900">
                      {formatINR(cat.defaultRate)} <span className="text-xs font-normal text-slate-500">/ {cat.unitLabel}</span>
                    </td>
                    <td className="px-4 py-3.5 text-center text-xs">
                      {cat.includeInNewUnits ? (
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-800">
                          Yes
                        </span>
                      ) : (
                        <span className="text-slate-400">On demand</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => toggleActive(cat)}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          cat.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {cat.isActive ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" /> Active
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3.5 w-3.5" /> Inactive
                          </>
                        )}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(cat)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Category: ${editing.name}` : 'Create New Custom Category'}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          {error && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Category Name *</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Machine Patti, Wall (24x48)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Calculation Type</label>
            <select
              value={form.calculationType}
              onChange={(e) => setForm({ ...form, calculationType: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {Object.entries(CALC_TYPE_LABELS).map(([key, info]) => (
                <option key={key} value={key}>
                  {info.en} ({info.example})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Default Rate (₹)</label>
              <input
                type="number"
                step="any"
                min="0"
                value={form.defaultRate}
                onChange={(e) => setForm({ ...form, defaultRate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Unit Label</label>
              <input
                type="text"
                value={form.unitLabel}
                onChange={(e) => setForm({ ...form, unitLabel: e.target.value })}
                placeholder="ft / sq.ft / no"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 pt-1">
            <input
              type="checkbox"
              checked={form.includeInNewUnits}
              onChange={(e) => setForm({ ...form, includeInNewUnits: e.target.checked })}
            />
            Automatically include in every newly created Window / Unit
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-900 px-5 py-2 text-sm font-semibold text-white"
            >
              {saving ? 'Saving...' : 'Save Category'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
