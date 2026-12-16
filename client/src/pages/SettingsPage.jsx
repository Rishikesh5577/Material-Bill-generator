import React, { useEffect, useState } from 'react';
import { Save, Building2, SlidersHorizontal, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useApp } from '../context/AppContext.jsx';

export default function SettingsPage() {
  const { settings, isAdmin, refreshSettings } = useApp();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (settings) setForm({ ...settings });
  }, [settings]);

  if (!form) return <div className="p-8 text-sm text-slate-500">Loading settings...</div>;

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    setSaveError('');
    try {
      await apiRequest('/settings', { method: 'PATCH', body: form });
      await refreshSettings();
      setSavedMsg('Settings saved successfully.');
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-5 w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Business &amp; Software Settings
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Customize your shop details shown on PDFs and default measurement calculation rules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {savedMsg && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
              <CheckCircle2 className="h-3.5 w-3.5" /> {savedMsg}
            </span>
          )}
          {saveError && (
            <span className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-lg">
              {saveError}
            </span>
          )}
          {isAdmin ? (
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 px-5 py-2.5 text-sm font-bold text-white shadow-xs disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          ) : (
            <span className="text-xs text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg">
              Only Admin can edit settings.
            </span>
          )}
        </div>
      </div>

      {/* Responsive 2-Column Layout on Desktop, Stacked on Mobile/Tablet */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Business Details */}
        <div className="xl:col-span-7 rounded-2xl bg-white border border-slate-200 p-4 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="h-9 w-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
              <Building2 className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-sm sm:text-base">Business Details</h2>
              <p className="text-[11px] text-slate-500">Shown at the top of generated bills &amp; PDFs</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Business Name</label>
              <input
                type="text"
                value={form.businessName || ''}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                placeholder="e.g. Shree Ganesh Works"
                disabled={!isAdmin}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Tagline</label>
              <input
                type="text"
                value={form.tagline || ''}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                placeholder="e.g. Stone, Tile & Interior Works"
                disabled={!isAdmin}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Phone / Mobile</label>
              <input
                type="text"
                value={form.phone || ''}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="e.g. 9322330456"
                disabled={!isAdmin}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">GSTIN (Optional)</label>
              <input
                type="text"
                value={form.gstNumber || ''}
                onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
                placeholder="Enter GSTIN if applicable"
                disabled={!isAdmin}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono focus:border-red-500 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Business Address</label>
              <input
                type="text"
                value={form.address || ''}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Shop address, city, pincode"
                disabled={!isAdmin}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Default Bill Footer Notes</label>
              <input
                type="text"
                value={form.termsAndNotes || ''}
                onChange={(e) => setForm({ ...form, termsAndNotes: e.target.value })}
                placeholder="e.g. Thank you for your business. Measurements verified on site."
                disabled={!isAdmin}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none disabled:bg-slate-50"
              />
            </div>
          </div>
        </div>

        {/* Right: Calculation & Prefix Preferences */}
        <div className="xl:col-span-5 rounded-2xl bg-white border border-slate-200 p-4 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <SlidersHorizontal className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-sm sm:text-base">
                Calculation &amp; Numbering
              </h2>
              <p className="text-[11px] text-slate-500">Applied as default for newly created bills</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Default Feet-Inches Formula
              </label>
              <select
                value={form.calculationMode || 'exact_inches'}
                onChange={(e) => setForm({ ...form, calculationMode: e.target.value })}
                disabled={!isAdmin}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:border-red-500 focus:outline-none disabled:bg-slate-50"
              >
                <option value="exact_inches">Exact Inch Math (4.10 × 3 = 14.50)</option>
                <option value="notebook_truncate">Register 2-Decimal Truncate (4.83 × 3 = 14.49)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Rupee Rounding Rule
              </label>
              <select
                value={form.amountRounding || 'nearest'}
                onChange={(e) => setForm({ ...form, amountRounding: e.target.value })}
                disabled={!isAdmin}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:border-red-500 focus:outline-none disabled:bg-slate-50"
              >
                <option value="nearest">Nearest ₹</option>
                <option value="floor">Drop Paise (Floor ₹)</option>
                <option value="exact">Exact Paise</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Job Prefix</label>
                <input
                  type="text"
                  value={form.billPrefix || 'JOB-'}
                  onChange={(e) => setForm({ ...form, billPrefix: e.target.value })}
                  disabled={!isAdmin}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono focus:border-red-500 focus:outline-none disabled:bg-slate-50"
                  placeholder="JOB-"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Invoice Prefix</label>
                <input
                  type="text"
                  value={form.invoicePrefix || 'INV-'}
                  onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
                  disabled={!isAdmin}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono focus:border-red-500 focus:outline-none disabled:bg-slate-50"
                  placeholder="INV-"
                />
              </div>
            </div>
          </div>

          {isAdmin && (
            <div className="pt-2 border-t border-slate-100 xl:hidden">
              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 px-5 py-2.5 text-sm font-bold text-white shadow-xs disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}
