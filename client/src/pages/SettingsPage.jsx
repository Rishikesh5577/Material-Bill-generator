import React, { useEffect, useState } from 'react';
import { Save, Download, UserPlus, Shield } from 'lucide-react';
import { apiRequest, getApiUrl } from '../api/client.js';
import { useApp } from '../context/AppContext.jsx';

export default function SettingsPage() {
  const { settings, refreshSettings } = useApp();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  // Staff user management
  const [users, setUsers] = useState([]);
  const [newUser, setNewUser] = useState({ name: '', username: '', password: '', role: 'staff' });
  const [userMsg, setUserMsg] = useState('');

  useEffect(() => {
    if (settings) setForm({ ...settings });
    apiRequest('/auth/users')
      .then(setUsers)
      .catch(() => {});
  }, [settings]);

  if (!form) return <div className="p-8 text-sm text-slate-500">Loading settings...</div>;

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      await apiRequest('/settings', { method: 'PATCH', body: form });
      await refreshSettings();
      setSavedMsg('Settings saved successfully.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    setUserMsg('');
    try {
      await apiRequest('/auth/users', { method: 'POST', body: newUser });
      setNewUser({ name: '', username: '', password: '', role: 'staff' });
      const list = await apiRequest('/auth/users');
      setUsers(list);
      setUserMsg('User added.');
    } catch (err) {
      setUserMsg(err.message);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Business &amp; Software Settings
        </h1>
        <p className="text-sm text-slate-500">
          Customize your business name on PDFs, measurement calculation mode, security, and backups.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
          <h2 className="font-bold text-slate-900">Business Details (Shown on Bills & PDFs)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Business Name</label>
              <input
                type="text"
                value={form.businessName || ''}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Tagline</label>
              <input
                type="text"
                value={form.tagline || ''}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Phone / Mobile</label>
              <input
                type="text"
                value={form.phone || ''}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="e.g. 9322330456"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">GSTIN (Optional)</label>
              <input
                type="text"
                value={form.gstNumber || ''}
                onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Business Address</label>
              <input
                type="text"
                value={form.address || ''}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Default Bill Footer Notes</label>
              <input
                type="text"
                value={form.termsAndNotes || ''}
                onChange={(e) => setForm({ ...form, termsAndNotes: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
          <h2 className="font-bold text-slate-900">Default Calculation & UI Preferences</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Default Feet-Inches Formula
              </label>
              <select
                value={form.calculationMode || 'exact_inches'}
                onChange={(e) => setForm({ ...form, calculationMode: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="exact_inches">Exact Inch Math (4.10 × 3 = 14.50)</option>
                <option value="notebook_truncate">Register 2-Decimal Truncate (4.83 × 3 = 14.49)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Rupee Rounding
              </label>
              <select
                value={form.amountRounding || 'nearest'}
                onChange={(e) => setForm({ ...form, amountRounding: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="nearest">Nearest ₹</option>
                <option value="floor">Drop Paise (Floor ₹)</option>
                <option value="exact">Exact Paise</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Job / Invoice Prefixes</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={form.billPrefix || 'JOB-'}
                  onChange={(e) => setForm({ ...form, billPrefix: e.target.value })}
                  className="w-1/2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="JOB-"
                />
                <input
                  type="text"
                  value={form.invoicePrefix || 'INV-'}
                  onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
                  className="w-1/2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="INV-"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs font-semibold text-emerald-700">{savedMsg}</span>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </div>
      </form>

      {/* Multi-user Security & Backup */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-blue-800" />
            <h2 className="font-bold text-slate-900">Access Control & Data Backup</h2>
          </div>
          <a
            href={getApiUrl('/settings/backup')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-blue-700" /> Download Full JSON Backup
          </a>
        </div>

        <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            checked={Boolean(form.requireAuth)}
            onChange={(e) => setForm({ ...form, requireAuth: e.target.checked })}
          />
          Require login password when opening software (Multi-User Staff Mode)
        </label>
        <p className="text-xs text-slate-500">
          Click &ldquo;Save Settings&rdquo; above after toggling login requirement. Ensure at least one admin user is created below before enabling login.
        </p>

        <div className="pt-3 border-t border-slate-100 space-y-3">
          <h3 className="text-xs font-bold uppercase text-slate-500">Registered Users ({users.length})</h3>
          <div className="flex flex-wrap gap-2">
            {users.map((u) => (
              <span key={u._id} className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                {u.name} (@{u.username}) — {u.role}
              </span>
            ))}
          </div>

          <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-1">
            <input
              type="text"
              placeholder="Staff Name"
              value={newUser.name}
              onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              required
            />
            <input
              type="text"
              placeholder="Username"
              value={newUser.username}
              onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              required
            />
            <input
              type="password"
              placeholder="Password"
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              required
            />
            <select
              value={newUser.role}
              onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
              className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
            >
              <option value="staff">Staff</option>
              <option value="admin">Admin</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
            >
              <UserPlus className="h-3.5 w-3.5" /> Add User
            </button>
          </form>
          {userMsg && <div className="text-xs text-blue-700 font-medium">{userMsg}</div>}
        </div>
      </div>
    </div>
  );
}
