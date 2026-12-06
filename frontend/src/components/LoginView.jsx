import React, { useState } from 'react';
import { Activity, Lock, User, ShieldCheck, Eye, AlertCircle } from 'lucide-react';
import { apiRequest } from '../api';

export default function LoginView({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      onLoginSuccess(data);
    } catch (err) {
      setError(err.message || 'Gagal login');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (user, pass) => {
    setUsername(user);
    setPassword(pass);
    setError('');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center">
            <Activity className="w-7 h-7 text-blue-400" />
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight">
            Observability Coverage Portal
          </h1>
          <p className="text-xs text-slate-400">
            Silakan masuk dengan akun Admin atau Non-Admin (Viewer) untuk mengakses dashboard &amp; management console.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
          {error && (
            <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Username</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="admin atau viewer"
                autoComplete="username"
                required
                className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Masukkan password"
                autoComplete="current-password"
                required
                className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
          >
            {submitting ? 'Memverifikasi...' : 'Masuk ke Portal'}
          </button>
        </form>

        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Akun Default Siap Pakai (Klik untuk isi otomatis)
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => fillDemo('admin', 'admin123')}
              className="p-2.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-left transition-colors"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <ShieldCheck className="w-3.5 h-3.5" /> Admin
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                User: <code className="text-slate-200">admin</code><br />
                Pass: <code className="text-slate-200">admin123</code>
              </div>
              <div className="text-[10px] text-amber-400/80 mt-1">Full CRUD &amp; Console</div>
            </button>

            <button
              type="button"
              onClick={() => fillDemo('viewer', 'viewer123')}
              className="p-2.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-left transition-colors"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
                <Eye className="w-3.5 h-3.5" /> Non-Admin
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                User: <code className="text-slate-200">viewer</code><br />
                Pass: <code className="text-slate-200">viewer123</code>
              </div>
              <div className="text-[10px] text-slate-400 mt-1">Read-Only &amp; Export</div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
