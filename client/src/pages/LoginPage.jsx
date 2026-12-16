import React, { useState } from 'react';
import { Lock, Eye, EyeOff, UserPlus, LogIn } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';

export default function LoginPage() {
  const { login, setupAdmin, needsSetup, authBusinessName } = useApp();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('rishikesh');
  const [password, setPassword] = useState('rishikesh123');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (needsSetup) {
        await setupAdmin(name, username, password);
      } else {
        await login(username, password);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-[#F1F5F9] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 sm:p-8 shadow-xl border border-slate-200">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-11 w-11 rounded-xl bg-red-600 text-white font-black text-base flex items-center justify-center shrink-0 shadow-xs">
            MB
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 truncate">
              {authBusinessName || 'MeasureBill'}
            </h1>
            <p className="text-xs text-slate-500">
              {needsSetup
                ? 'First-time Setup · Create Owner Account'
                : 'Sign in to Measurement & Billing Software'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs sm:text-sm text-rose-700 font-medium">
              {error}
            </div>
          )}

          {needsSetup && (
            <div>
              <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1">
                Owner / Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rishikesh Wakchaure"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none"
                required
                autoFocus
              />
            </div>
          )}

          <div>
            <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              autoComplete="off"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none"
              required
              autoFocus={!needsSetup}
            />
          </div>

          <div>
            <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                autoComplete="off"
                className="w-full rounded-xl border border-slate-300 pl-3.5 pr-10 py-2.5 text-sm focus:border-red-500 focus:outline-none"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-red-600 py-2.5 text-sm font-bold text-white hover:bg-red-700 flex items-center justify-center gap-2 disabled:opacity-60 shadow-xs"
          >
            {needsSetup ? <UserPlus className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
            {submitting
              ? needsSetup
                ? 'Creating Account...'
                : 'Signing in...'
              : needsSetup
              ? 'Create Owner Account & Enter'
              : 'Sign In'}
          </button>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 pt-1">
            <Lock className="h-3 w-3" />
            <span>Secure session authentication</span>
          </div>
        </form>
      </div>
    </div>
  );
}
