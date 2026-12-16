import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useApp } from '../context/AppContext.jsx';

export default function ProjectSettingsTab({ summary, onSummaryUpdated }) {
  const { categories } = useApp();
  const { project } = summary;

  const [projectName, setProjectName] = useState(project.projectName);
  const [siteAddress, setSiteAddress] = useState(project.siteAddress || '');
  const [calculationMode, setCalculationMode] = useState(project.calculationMode || 'exact_inches');
  const [amountRounding, setAmountRounding] = useState(project.amountRounding || 'nearest');
  const [notes, setNotes] = useState(project.notes || '');
  const [ratesMap, setRatesMap] = useState({});
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    setProjectName(project.projectName);
    setSiteAddress(project.siteAddress || '');
    setCalculationMode(project.calculationMode || 'exact_inches');
    setAmountRounding(project.amountRounding || 'nearest');
    setNotes(project.notes || '');

    const map = {};
    for (const cat of categories) {
      const existing = (project.categoryRates || []).find(
        (r) => String(r.categoryId) === String(cat._id)
      );
      map[cat._id] = existing ? existing.rate : cat.defaultRate;
    }
    setRatesMap(map);
  }, [project, categories]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      const categoryRates = categories.map((cat) => ({
        categoryId: cat._id,
        categoryName: cat.name,
        rate: Number(ratesMap[cat._id]) || 0,
      }));
      const updated = await apiRequest(`/projects/${project._id}`, {
        method: 'PATCH',
        body: {
          projectName,
          siteAddress,
          calculationMode,
          amountRounding,
          notes,
          categoryRates,
        },
      });
      onSummaryUpdated(updated);
      setSavedMsg('Saved and recalculated all project totals!');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
        <h3 className="font-bold text-slate-900">Project Details & Calculation Rules</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Project Name</label>
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Site Address</label>
            <input
              type="text"
              value={siteAddress}
              onChange={(e) => setSiteAddress(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Feet-Inches Calculation Mode
            </label>
            <select
              value={calculationMode}
              onChange={(e) => setCalculationMode(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="exact_inches">Exact Inch Math (4.10 × 3 = 14.50)</option>
              <option value="notebook_truncate">Register 2-Decimal Truncate (4.83 × 3 = 14.49)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Rupee Amount Rounding
            </label>
            <select
              value={amountRounding}
              onChange={(e) => setAmountRounding(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="nearest">Round to Nearest ₹</option>
              <option value="floor">Drop Paise (Floor ₹ — like manual bill)</option>
              <option value="exact">Keep Paise (2 Decimals)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Project Notes</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
        <div>
          <h3 className="font-bold text-slate-900">Project-Specific Category Rates (₹)</h3>
          <p className="text-xs text-slate-500">
            Changing rates here applies to this project only and recalculates every room/window total automatically.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {categories.map((cat) => (
            <div key={cat._id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-sm text-slate-900 truncate">{cat.name}</div>
                <div className="text-[11px] text-slate-400">per {cat.unitLabel}</div>
              </div>
              <input
                type="number"
                step="any"
                min="0"
                value={ratesMap[cat._id] ?? 0}
                onChange={(e) => setRatesMap({ ...ratesMap, [cat._id]: e.target.value })}
                className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-right font-mono text-sm"
              />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs font-semibold text-emerald-700">{savedMsg}</span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving & Recalculating...' : 'Save Project Rates & Settings'}
          </button>
        </div>
      </div>
    </form>
  );
}
