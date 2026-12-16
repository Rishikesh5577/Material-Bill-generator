import React, { useEffect, useState } from 'react';
import {
  Shield,
  UserPlus,
  Pencil,
  Trash2,
  CheckCircle2,
  XCircle,
  Lock,
  Eye,
  EyeOff,
  Users,
} from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useApp } from '../context/AppContext.jsx';
import { APP_PAGES, DEFAULT_STAFF_PAGES } from '../utils/permissions.js';
import Modal from '../components/Modal.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';

export default function AccessControlPage() {
  const { settings, user: currentUser, refreshSettings } = useApp();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [togglingAuth, setTogglingAuth] = useState(false);
  const [authMsg, setAuthMsg] = useState('');

  // Create user state
  const [newUser, setNewUser] = useState({
    name: '',
    username: '',
    password: '',
    role: 'staff',
    allowedPages: [...DEFAULT_STAFF_PAGES],
  });
  const [showNewPass, setShowNewPass] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createMsg, setCreateMsg] = useState({ type: '', text: '' });

  // Edit user modal state
  const [editing, setEditing] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');
  const [deleting, setDeleting] = useState(null);

  async function loadUsers() {
    setLoading(true);
    try {
      const list = await apiRequest('/auth/users');
      setUsers(list);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function handleToggleRequireAuth(nextValue) {
    setTogglingAuth(true);
    setAuthMsg('');
    try {
      await apiRequest('/settings', {
        method: 'PATCH',
        body: { requireAuth: nextValue },
      });
      await refreshSettings();
      setAuthMsg(nextValue ? 'Login protection enabled.' : 'Login protection disabled.');
    } catch (err) {
      setAuthMsg(err.message);
    } finally {
      setTogglingAuth(false);
    }
  }

  function toggleNewPage(pageKey) {
    setNewUser((prev) => {
      const exists = prev.allowedPages.includes(pageKey);
      return {
        ...prev,
        allowedPages: exists
          ? prev.allowedPages.filter((k) => k !== pageKey)
          : [...prev.allowedPages, pageKey],
      };
    });
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    setCreateMsg({ type: '', text: '' });
    setCreating(true);
    try {
      await apiRequest('/auth/users', {
        method: 'POST',
        body: newUser,
      });
      setNewUser({
        name: '',
        username: '',
        password: '',
        role: 'staff',
        allowedPages: [...DEFAULT_STAFF_PAGES],
      });
      await loadUsers();
      setCreateMsg({ type: 'success', text: 'User account created successfully.' });
    } catch (err) {
      setCreateMsg({ type: 'error', text: err.message });
    } finally {
      setCreating(false);
    }
  }

  function openEditModal(u) {
    setEditError('');
    setEditing({
      _id: u._id,
      name: u.name,
      username: u.username,
      role: u.role,
      isActive: Boolean(u.isActive),
      allowedPages: Array.isArray(u.allowedPages) ? [...u.allowedPages] : [],
      password: '',
    });
  }

  function toggleEditPage(pageKey) {
    setEditing((prev) => {
      if (!prev) return prev;
      const exists = prev.allowedPages.includes(pageKey);
      return {
        ...prev,
        allowedPages: exists
          ? prev.allowedPages.filter((k) => k !== pageKey)
          : [...prev.allowedPages, pageKey],
      };
    });
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editing) return;
    setEditError('');
    setSavingEdit(true);
    try {
      const payload = {
        name: editing.name,
        role: editing.role,
        isActive: editing.isActive,
        allowedPages: editing.allowedPages,
      };
      if (editing.password.trim()) {
        payload.password = editing.password;
      }
      await apiRequest(`/auth/users/${editing._id}`, {
        method: 'PATCH',
        body: payload,
      });
      setEditing(null);
      await loadUsers();
    } catch (err) {
      setEditError(err.message);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteUser() {
    if (!deleting) return;
    await apiRequest(`/auth/users/${deleting._id}`, { method: 'DELETE' });
    setDeleting(null);
    await loadUsers();
  }

  const requireAuth = Boolean(settings?.requireAuth);

  return (
    <div className="space-y-5 w-full">
      {/* Header + Compact Security Switch */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Shield className="h-6 w-6 text-red-600 shrink-0" />
            <span>Access Control &amp; Staff Permissions</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Create staff logins and control exactly which pages each staff member can open.
          </p>
        </div>

        {/* Modern Pill Switch Card */}
        <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3 shadow-2xs flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0">
              <Lock className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900">Require Login on Startup</div>
              <div className="text-[11px] text-slate-500 truncate">
                {authMsg || (requireAuth ? 'Password protection active' : 'Open access mode')}
              </div>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={requireAuth}
            disabled={togglingAuth}
            onClick={() => handleToggleRequireAuth(!requireAuth)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              requireAuth ? 'bg-emerald-500' : 'bg-slate-300'
            } disabled:opacity-60`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                requireAuth ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Main Responsive 2-Column Workspace on Desktop, Stacked on Mobile */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Create Staff / Admin User (7 cols) */}
        <div className="xl:col-span-7 rounded-2xl bg-white border border-slate-200 p-4 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <UserPlus className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-sm sm:text-base">Create User Account</h2>
              <p className="text-[11px] text-slate-500">
                Add a staff member or co-admin with custom page permissions
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateUser} autoComplete="off" className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                  placeholder="e.g. Amit Sharma"
                  autoComplete="off"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Username *</label>
                <input
                  type="text"
                  name="new_staff_username"
                  value={newUser.username}
                  onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                  placeholder="e.g. amit"
                  autoComplete="off"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Password *</label>
                <div className="relative">
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    name="new_staff_password"
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    placeholder="Min 4 characters"
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-slate-300 pl-3.5 pr-10 py-2 text-sm focus:border-red-500 focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    aria-label="Toggle password visibility"
                  >
                    {showNewPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Role</label>
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:border-red-500 focus:outline-none"
                >
                  <option value="staff">Staff (Custom Page Access)</option>
                  <option value="admin">Admin (Full Access)</option>
                </select>
              </div>
            </div>

            {newUser.role === 'staff' ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
                    Allowed Pages ({newUser.allowedPages.length} / {APP_PAGES.length})
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setNewUser((p) => ({ ...p, allowedPages: APP_PAGES.map((pg) => pg.key) }))
                      }
                      className="font-semibold text-blue-700 hover:underline"
                    >
                      Select All
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => setNewUser((p) => ({ ...p, allowedPages: [] }))}
                      className="font-semibold text-slate-500 hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {APP_PAGES.map((pg) => {
                    const checked = newUser.allowedPages.includes(pg.key);
                    return (
                      <label
                        key={pg.key}
                        className={`flex items-start gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-colors ${
                          checked
                            ? 'bg-white border-red-300 shadow-2xs'
                            : 'bg-white/60 border-slate-200 opacity-80'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleNewPage(pg.key)}
                          className="mt-0.5 h-4 w-4 accent-red-600 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900">{pg.label}</div>
                          <div className="text-[11px] text-slate-500 leading-snug">{pg.description}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-blue-50 border border-blue-200 px-3.5 py-2.5 text-xs text-blue-800 font-medium">
                Admin accounts automatically have full access to all pages, including Access Control.
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="min-h-4">
                {createMsg.text && (
                  <span
                    className={`text-xs font-semibold ${
                      createMsg.type === 'error' ? 'text-rose-600' : 'text-emerald-700'
                    }`}
                  >
                    {createMsg.text}
                  </span>
                )}
              </div>
              <button
                type="submit"
                disabled={creating}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" />
                {creating ? 'Creating...' : 'Create User'}
              </button>
            </div>
          </form>
        </div>

        {/* Right: Registered Users List (5 cols) */}
        <div className="xl:col-span-5 rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-slate-600" />
              <h2 className="font-bold text-slate-900 text-sm sm:text-base">
                Registered Users ({users.length})
              </h2>
            </div>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading users...</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {users.map((u) => {
                const isSelf = currentUser?.id && String(currentUser.id) === String(u._id);
                const initials = String(u.name || u.username || 'U')
                  .split(' ')
                  .map((w) => w[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();

                return (
                  <div
                    key={u._id}
                    className={`p-4 space-y-2.5 ${!u.isActive ? 'bg-slate-50 opacity-70' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`h-9 w-9 rounded-xl font-bold text-xs flex items-center justify-center shrink-0 ${
                            u.role === 'admin'
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : 'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}
                        >
                          {initials}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-slate-900 text-sm truncate">{u.name}</span>
                            {isSelf && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                You
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono">@{u.username}</span>
                            <span
                              className={`font-bold uppercase text-[10px] ${
                                u.role === 'admin' ? 'text-red-700' : 'text-blue-700'
                              }`}
                            >
                              {u.role}
                            </span>
                            {u.isActive ? (
                              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" /> Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500">
                                <XCircle className="h-3 w-3" /> Disabled
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Edit</span>
                        </button>
                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => setDeleting(u)}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete user"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pl-11">
                      {u.role === 'admin' ? (
                        <span className="text-[11px] text-slate-500">
                          Full access to all pages + Access Control
                        </span>
                      ) : (u.allowedPages || []).length === 0 ? (
                        <span className="text-[11px] text-rose-600 font-medium">No pages assigned</span>
                      ) : (
                        (u.allowedPages || []).map((key) => {
                          const meta = APP_PAGES.find((p) => p.key === key);
                          return (
                            <span
                              key={key}
                              className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                            >
                              {meta?.label || key}
                            </span>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Edit User & Permissions Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Edit Access: ${editing.name}` : ''}
        subtitle={editing ? `@${editing.username}` : ''}
      >
        {editing && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            {editError && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                {editError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Role</label>
                <select
                  value={editing.role}
                  onChange={(e) => setEditing({ ...editing, role: e.target.value })}
                  disabled={currentUser?.id && String(currentUser.id) === String(editing._id)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white disabled:bg-slate-100"
                >
                  <option value="staff">Staff</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Reset Password (leave blank to keep existing)
              </label>
              <input
                type="password"
                value={editing.password}
                onChange={(e) => setEditing({ ...editing, password: e.target.value })}
                placeholder="Optional new password"
                autoComplete="new-password"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={editing.isActive}
                disabled={currentUser?.id && String(currentUser.id) === String(editing._id)}
                onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })}
                className="h-4 w-4 accent-red-600"
              />
              Account Active (uncheck to block login)
            </label>

            {editing.role === 'staff' && (
              <div className="space-y-2 pt-1">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Allowed Pages
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {APP_PAGES.map((pg) => {
                    const checked = editing.allowedPages.includes(pg.key);
                    return (
                      <label
                        key={pg.key}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                          checked ? 'border-red-300 bg-red-50/40 text-slate-900' : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleEditPage(pg.key)}
                          className="h-4 w-4 accent-red-600"
                        />
                        <span>{pg.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs sm:text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="rounded-lg bg-red-600 hover:bg-red-700 px-5 py-2 text-xs sm:text-sm font-bold text-white disabled:opacity-60"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDeleteUser}
        title="Delete User Account"
        message={`Delete user "${deleting?.name}" (@${deleting?.username})? They will no longer be able to log in.`}
      />
    </div>
  );
}
