import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck, Layers, ListTodo, Users, History, Database,
  Plus, Pencil, Trash2, Search, RefreshCw, Upload, Download,
  FileJson, UserPlus, CheckSquare, X
} from 'lucide-react';
import { apiRequest, downloadProtectedFile } from '../api';
import { StatusBadge, ComplianceBadge, AgingBadge } from './Badges';
import {
  AppEditorModal,
  OnboardingEditorModal,
  ConfirmModal,
  DEFAULT_DOMAINS,
  CRITICALITIES
} from './AppModals';

function UserEditorModal({ user, currentUserId, onSave, onClose }) {
  const isEdit = Boolean(user);
  const [form, setForm] = useState({
    username: user?.username || '',
    full_name: user?.full_name || '',
    role: user?.role || 'viewer',
    is_active: user ? user.is_active === 1 : true,
    password: ''
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!isEdit && form.password.length < 6) {
      setError('Password minimal 6 karakter.');
      return;
    }
    if (isEdit && form.password && form.password.length < 6) {
      setError('Password baru minimal 6 karakter.');
      return;
    }
    setSaving(true);
    try {
      await onSave(form, isEdit, user?.id);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const isSelf = isEdit && user.id === currentUserId;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-xl w-full max-w-md p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-sm font-bold text-white">
            {isEdit ? `Edit User: ${user.username}` : 'Tambah User Baru'}
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-400 mb-1">Username</label>
            <input
              type="text"
              value={form.username}
              disabled={isEdit}
              onChange={e => setForm({ ...form, username: e.target.value })}
              placeholder="mis. budi.sre"
              required
              className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white disabled:opacity-60"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Nama Lengkap</label>
            <input
              type="text"
              value={form.full_name}
              onChange={e => setForm({ ...form, full_name: e.target.value })}
              required
              className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Role Akses</label>
              <select
                value={form.role}
                disabled={isSelf}
                onChange={e => setForm({ ...form, role: e.target.value })}
                className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white disabled:opacity-60"
              >
                <option value="admin">Admin (Full Access)</option>
                <option value="viewer">Non-Admin (Read-Only)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Status Akun</label>
              <select
                value={form.is_active ? '1' : '0'}
                disabled={isSelf}
                onChange={e => setForm({ ...form, is_active: e.target.value === '1' })}
                className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white disabled:opacity-60"
              >
                <option value="1">Aktif</option>
                <option value="0">Nonaktif</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              {isEdit ? 'Reset Password (kosongkan jika tidak diubah)' : 'Password (min. 6 karakter)'}
            </label>
            <input
              type="password"
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              required={!isEdit}
              placeholder={isEdit ? '••••••••' : 'Minimal 6 karakter'}
              className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminConsoleView({
  currentUser,
  apps,
  onboarding,
  toolUrls,
  onSaveApp,
  onDeleteApp,
  onBulkDeleteApps,
  onBulkUpdateApps,
  onSaveOnboarding,
  onDeleteOnboarding,
  onExcelImport,
  onRefreshData,
  notify
}) {
  const [section, setSection] = useState('apps');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);

  // Modals
  const [appModal, setAppModal] = useState({ open: false, app: null });
  const [obModal, setObModal] = useState({ open: false, item: null });
  const [userModal, setUserModal] = useState({ open: false, user: null });
  const [confirmState, setConfirmState] = useState(null);
  const [bulkPatch, setBulkPatch] = useState({ domain: '', criticality: '', owner: '' });

  // Admin Users & Audit logs
  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const fileRef = useRef(null);

  const toolOptions = (toolUrls && toolUrls.length > 0)
    ? toolUrls.map(t => t.tool_name)
    : ['SolarWinds', 'OpenSearch', 'Datadog', 'Splunk'];
  const domainOptions = Array.from(new Set(apps.map(a => a.domain)));
  const ownerOptions = Array.from(new Set(apps.map(a => a.owner))).sort();
  const appIds = apps.map(a => a.app_id);

  const loadUsers = async () => {
    setLoadingAdmin(true);
    try {
      const data = await apiRequest('/api/admin/users');
      setUsers(data);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoadingAdmin(false);
    }
  };

  const loadAuditLogs = async () => {
    setLoadingAdmin(true);
    try {
      const data = await apiRequest('/api/admin/audit-logs');
      setAuditLogs(data);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoadingAdmin(false);
    }
  };

  useEffect(() => {
    if (section === 'users') loadUsers();
    if (section === 'audit') loadAuditLogs();
  }, [section]);

  const filteredApps = apps.filter(a => {
    const q = search.toLowerCase();
    return !q || a.app_id.toLowerCase().includes(q) || a.domain.toLowerCase().includes(q) || a.owner.toLowerCase().includes(q);
  });

  const filteredOb = onboarding.filter(it => {
    const q = search.toLowerCase();
    return !q || it.item_id.toLowerCase().includes(q) || it.app_id.toLowerCase().includes(q) || (it.owner || '').toLowerCase().includes(q);
  });

  const filteredLogs = auditLogs.filter(l => {
    const q = search.toLowerCase();
    return !q || l.username.toLowerCase().includes(q) || l.action.toLowerCase().includes(q) || (l.target || '').toLowerCase().includes(q) || (l.details || '').toLowerCase().includes(q);
  });

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredApps.length && filteredApps.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredApps.map(a => a.app_id));
    }
  };

  const toggleSelectOne = (appId) => {
    setSelectedIds(prev => prev.includes(appId) ? prev.filter(id => id !== appId) : [...prev, appId]);
  };

  const handleBulkApply = async () => {
    const patch = {};
    if (bulkPatch.domain) patch.domain = bulkPatch.domain;
    if (bulkPatch.criticality) patch.criticality = bulkPatch.criticality;
    if (bulkPatch.owner.trim()) patch.owner = bulkPatch.owner.trim();
    if (Object.keys(patch).length === 0) {
      notify('Pilih minimal satu kolom untuk diubah secara massal.', 'error');
      return;
    }
    await onBulkUpdateApps(selectedIds, patch);
    setSelectedIds([]);
    setBulkPatch({ domain: '', criticality: '', owner: '' });
  };

  const handleSaveUser = async (form, isEdit, userId) => {
    if (isEdit) {
      const payload = {
        full_name: form.full_name,
        role: form.role,
        is_active: form.is_active
      };
      if (form.password) payload.password = form.password;
      await apiRequest(`/api/admin/users/${userId}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      notify(`User ${form.username} berhasil diperbarui.`, 'success');
    } else {
      await apiRequest('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          username: form.username,
          full_name: form.full_name,
          role: form.role,
          password: form.password
        })
      });
      notify(`User ${form.username} berhasil ditambahkan.`, 'success');
    }
    await loadUsers();
  };

  const handleDeleteUser = async (u) => {
    await apiRequest(`/api/admin/users/${u.id}`, { method: 'DELETE' });
    notify(`User ${u.username} berhasil dihapus.`, 'success');
    await loadUsers();
  };

  const subTabs = [
    { id: 'apps', label: `Kelola Aplikasi (${apps.length})`, icon: Layers },
    { id: 'onboarding', label: `Kelola Onboarding (${onboarding.length})`, icon: ListTodo },
    { id: 'users', label: 'User & Hak Akses', icon: Users },
    { id: 'audit', label: 'Audit Log Aktivitas', icon: History },
    { id: 'backup', label: 'Import & Backup Data', icon: Database }
  ];

  return (
    <div className="space-y-5">
      {/* ADMIN CONSOLE HEADER */}
      <div className="bg-slate-900 border border-amber-500/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              Admin Management Console
            </h2>
            <p className="text-xs text-slate-400">
              Pusat pengelolaan data aplikasi, onboarding tasks, manajemen akun Admin/Non-Admin, audit log, dan backup database.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {subTabs.map(t => {
            const Icon = t.icon;
            const active = section === t.id;
            return (
              <button
                key={t.id}
                onClick={() => { setSection(t.id); setSearch(''); }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  active
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-slate-950 text-slate-300 hover:bg-slate-800 border border-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 1: APPLICATIONS CRUD */}
      {section === 'apps' && (
        <div className="space-y-3">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari App ID, Domain, PIC..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex items-center gap-2">
              {selectedIds.length > 0 && (
                <button
                  onClick={() => setConfirmState({
                    title: `Hapus ${selectedIds.length} Aplikasi Terpilih?`,
                    message: `Tindakan ini akan menghapus ${selectedIds.length} aplikasi beserta item onboarding terkait secara permanen.`,
                    onConfirm: async () => {
                      await onBulkDeleteApps(selectedIds);
                      setSelectedIds([]);
                      setConfirmState(null);
                    }
                  })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Hapus ({selectedIds.length})
                </button>
              )}
              <button
                onClick={() => setAppModal({ open: true, app: null })}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
              >
                <Plus className="w-4 h-4" /> Tambah Aplikasi
              </button>
            </div>
          </div>

          {selectedIds.length > 0 && (
            <div className="bg-amber-950/20 border border-amber-500/30 rounded-xl p-3 flex flex-wrap items-center gap-3 text-xs">
              <span className="font-bold text-amber-300 flex items-center gap-1.5">
                <CheckSquare className="w-4 h-4" /> {selectedIds.length} dipilih · Bulk Update:
              </span>
              <select
                value={bulkPatch.domain}
                onChange={e => setBulkPatch({ ...bulkPatch, domain: e.target.value })}
                className="px-2.5 py-1 bg-slate-950 border border-slate-700 rounded text-slate-200"
              >
                <option value="">-- Ubah Domain --</option>
                {DEFAULT_DOMAINS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
              <select
                value={bulkPatch.criticality}
                onChange={e => setBulkPatch({ ...bulkPatch, criticality: e.target.value })}
                className="px-2.5 py-1 bg-slate-950 border border-slate-700 rounded text-slate-200"
              >
                <option value="">-- Ubah Criticality --</option>
                {CRITICALITIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <input
                type="text"
                placeholder="Ubah Owner / PIC..."
                value={bulkPatch.owner}
                onChange={e => setBulkPatch({ ...bulkPatch, owner: e.target.value })}
                className="px-2.5 py-1 bg-slate-950 border border-slate-700 rounded text-slate-200"
              />
              <button
                onClick={handleBulkApply}
                className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold"
              >
                Terapkan Perubahan
              </button>
              <button
                onClick={() => setSelectedIds([])}
                className="px-2.5 py-1 rounded bg-slate-800 text-slate-300 hover:text-white"
              >
                Batal Pilih
              </button>
            </div>
          )}

          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto max-h-[580px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-950 z-10 border-b border-slate-800 text-slate-400 uppercase">
                  <tr>
                    <th className="py-3 px-3 w-8">
                      <input
                        type="checkbox"
                        checked={filteredApps.length > 0 && selectedIds.length === filteredApps.length}
                        onChange={toggleSelectAll}
                        className="rounded border-slate-600 bg-slate-900"
                      />
                    </th>
                    <th className="py-3 px-2">App ID</th>
                    <th className="py-3 px-2">Domain</th>
                    <th className="py-3 px-2">Criticality</th>
                    <th className="py-3 px-2">PIC</th>
                    <th className="py-3 px-2 text-center">Pilar</th>
                    <th className="py-3 px-2 text-center">Status</th>
                    <th className="py-3 px-2 text-center">SLA</th>
                    <th className="py-3 px-2">Tools Aktif</th>
                    <th className="py-3 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredApps.map(app => (
                    <tr key={app.app_id} className="hover:bg-slate-800/40">
                      <td className="py-2 px-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(app.app_id)}
                          onChange={() => toggleSelectOne(app.app_id)}
                          className="rounded border-slate-600 bg-slate-900"
                        />
                      </td>
                      <td className="py-2 px-2 font-bold text-slate-100 whitespace-nowrap">{app.app_id}</td>
                      <td className="py-2 px-2 text-slate-300 whitespace-nowrap">{app.domain}</td>
                      <td className="py-2 px-2 text-slate-300 whitespace-nowrap">{app.criticality}</td>
                      <td className="py-2 px-2 text-slate-400 whitespace-nowrap">{app.owner}</td>
                      <td className="py-2 px-2 text-center font-semibold text-sky-400">{app.active_count}/10</td>
                      <td className="py-2 px-2 text-center whitespace-nowrap"><StatusBadge status={app.status} /></td>
                      <td className="py-2 px-2 text-center whitespace-nowrap"><ComplianceBadge value={app.sla_compliance} /></td>
                      <td className="py-2 px-2 text-slate-400 max-w-[200px] truncate">
                        {app.active_tools.length > 0 ? app.active_tools.join(', ') : '-'}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => setAppModal({ open: true, app })}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-blue-600/30 border border-slate-700 hover:border-blue-500/40 text-sky-300"
                            title="Edit Aplikasi"
                          >
                            <Pencil className="w-3 h-3" /> Edit
                          </button>
                          <button
                            onClick={() => setConfirmState({
                              title: `Hapus Aplikasi ${app.app_id}?`,
                              message: `Data aplikasi ${app.app_id} (${app.domain}) dan item onboarding terkait akan dihapus permanen.`,
                              onConfirm: async () => {
                                await onDeleteApp(app.app_id);
                                setSelectedIds(prev => prev.filter(id => id !== app.app_id));
                                setConfirmState(null);
                              }
                            })}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-rose-600/30 border border-slate-700 hover:border-rose-500/40 text-rose-400"
                            title="Hapus Aplikasi"
                          >
                            <Trash2 className="w-3 h-3" /> Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: ONBOARDING CRUD */}
      {section === 'onboarding' && (
        <div className="space-y-3">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari Item ID, App ID, PIC..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <button
              onClick={() => setObModal({ open: true, item: null })}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" /> Tambah Onboarding Task
            </button>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto max-h-[580px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-950 z-10 border-b border-slate-800 text-slate-400 uppercase">
                  <tr>
                    <th className="py-3 px-3">Item ID</th>
                    <th className="py-3 px-2">App ID</th>
                    <th className="py-3 px-2">Target Level</th>
                    <th className="py-3 px-2">Gap Components</th>
                    <th className="py-3 px-2 text-center">Due Date</th>
                    <th className="py-3 px-2 text-center">Aging</th>
                    <th className="py-3 px-2 text-center">Status</th>
                    <th className="py-3 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredOb.map(it => (
                    <tr key={it.item_id} className="hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-bold text-slate-100">{it.item_id}</td>
                      <td className="py-2.5 px-2 font-semibold text-sky-400">{it.app_id}</td>
                      <td className="py-2.5 px-2 text-slate-200">{it.target_level}</td>
                      <td className="py-2.5 px-2 text-amber-300">{it.gap_components}</td>
                      <td className="py-2.5 px-2 text-center text-slate-300">{it.target_date}</td>
                      <td className="py-2.5 px-2 text-center"><AgingBadge aging={it.aging} /></td>
                      <td className="py-2.5 px-2 text-center font-semibold text-slate-200">{it.status}</td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => setObModal({ open: true, item: it })}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-blue-600/30 border border-slate-700 text-sky-300"
                          >
                            <Pencil className="w-3 h-3" /> Edit
                          </button>
                          <button
                            onClick={() => setConfirmState({
                              title: `Hapus Task ${it.item_id}?`,
                              message: `Onboarding task ${it.item_id} untuk ${it.app_id} akan dihapus permanen.`,
                              onConfirm: async () => {
                                await onDeleteOnboarding(it.item_id);
                                setConfirmState(null);
                              }
                            })}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-rose-600/30 border border-slate-700 text-rose-400"
                          >
                            <Trash2 className="w-3 h-3" /> Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: USER & RBAC MANAGEMENT */}
      {section === 'users' && (
        <div className="space-y-3">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-400">
              <strong className="text-amber-300">Admin</strong> memiliki akses penuh (CRUD Aplikasi, Onboarding, SLA Policy, Import, &amp; Management Console).{' '}
              <strong className="text-sky-300">Non-Admin (Viewer)</strong> hanya dapat melihat dashboard, matrix, monitor links, dan export Excel.
            </div>
            <button
              onClick={() => setUserModal({ open: true, user: null })}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
            >
              <UserPlus className="w-4 h-4" /> Tambah User
            </button>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-950 border-b border-slate-800 text-slate-400 uppercase">
                <tr>
                  <th className="py-3 px-4">Username</th>
                  <th className="py-3 px-3">Nama Lengkap</th>
                  <th className="py-3 px-3 text-center">Role</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3">Dibuat</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {loadingAdmin ? (
                  <tr><td colSpan={6} className="py-8 text-center text-slate-400">Memuat daftar user...</td></tr>
                ) : users.map(u => {
                  const isSelf = u.id === currentUser.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 font-bold text-white">
                        {u.username} {isSelf && <span className="ml-1 text-[10px] text-emerald-400">(Anda)</span>}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{u.full_name}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          u.role === 'admin'
                            ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                            : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                        }`}>
                          {u.role === 'admin' ? 'Admin' : 'Non-Admin (Viewer)'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          u.is_active === 1 ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                        }`}>
                          {u.is_active === 1 ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-400">{u.created_at}</td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => setUserModal({ open: true, user: u })}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-blue-600/30 border border-slate-700 text-sky-300"
                          >
                            <Pencil className="w-3 h-3" /> Edit
                          </button>
                          <button
                            disabled={isSelf}
                            onClick={() => setConfirmState({
                              title: `Hapus User "${u.username}"?`,
                              message: `Akun ${u.username} (${u.full_name}) akan dihapus permanen dan tidak bisa login lagi.`,
                              onConfirm: async () => {
                                await handleDeleteUser(u);
                                setConfirmState(null);
                              }
                            })}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-rose-600/30 border border-slate-700 text-rose-400 disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Trash2 className="w-3 h-3" /> Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION 4: AUDIT LOGS */}
      {section === 'audit' && (
        <div className="space-y-3">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Filter user, action, target..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>
            <button
              onClick={loadAuditLogs}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh Log
            </button>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto max-h-[580px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-950 z-10 border-b border-slate-800 text-slate-400 uppercase">
                  <tr>
                    <th className="py-3 px-3">Waktu</th>
                    <th className="py-3 px-3">User</th>
                    <th className="py-3 px-2">Role</th>
                    <th className="py-3 px-3">Aksi</th>
                    <th className="py-3 px-3">Target</th>
                    <th className="py-3 px-3">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {loadingAdmin ? (
                    <tr><td colSpan={6} className="py-8 text-center text-slate-400">Memuat audit log...</td></tr>
                  ) : filteredLogs.map(log => (
                    <tr key={log.id} className="hover:bg-slate-800/40">
                      <td className="py-2 px-3 text-slate-400 whitespace-nowrap">{log.created_at}</td>
                      <td className="py-2 px-3 font-semibold text-slate-200">{log.username}</td>
                      <td className="py-2 px-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          log.role === 'admin' ? 'bg-amber-500/15 text-amber-300' : 'bg-sky-500/15 text-sky-300'
                        }`}>
                          {log.role}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-emerald-300">{log.action}</td>
                      <td className="py-2 px-3 font-semibold text-slate-200">{log.target}</td>
                      <td className="py-2 px-3 text-slate-400 max-w-md truncate" title={log.details}>{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 5: IMPORT & BACKUP */}
      {section === 'backup' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Sinkronisasi Excel (.xlsx)</h3>
            <p className="text-xs text-slate-400">
              Upload file Excel untuk menambah atau memperbarui data aplikasi secara massal (upsert berdasarkan App ID), atau export data terkini ke format Excel.
            </p>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                await onExcelImport(file);
                e.target.value = '';
              }}
              className="hidden"
            />
            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
              >
                <Upload className="w-4 h-4" /> Import Excel (.xlsx)
              </button>
              <button
                onClick={() => downloadProtectedFile('/api/excel/export', 'Observability_Coverage_Export.xlsx')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-xs font-semibold text-emerald-300"
              >
                <Download className="w-4 h-4" /> Export Excel (.xlsx)
              </button>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Backup Database Mentah (JSON)</h3>
            <p className="text-xs text-slate-400">
              Unduh seluruh snapshot database SQLite (<code>applications</code>, <code>onboarding_items</code>, <code>sla_policies</code>, <code>tool_urls</code>, dan <code>monthly_trends</code>) dalam satu file JSON.
            </p>
            <div className="pt-2">
              <button
                onClick={async () => {
                  try {
                    await downloadProtectedFile('/api/admin/export-json', 'observability_backup.json');
                    notify('Backup JSON berhasil diunduh.', 'success');
                    onRefreshData();
                  } catch (err) {
                    notify(err.message, 'error');
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-xs font-semibold text-amber-300"
              >
                <FileJson className="w-4 h-4" /> Download Full JSON Backup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      {appModal.open && (
        <AppEditorModal
          app={appModal.app}
          toolOptions={toolOptions}
          domainOptions={domainOptions}
          ownerOptions={ownerOptions}
          onSave={onSaveApp}
          onClose={() => setAppModal({ open: false, app: null })}
        />
      )}

      {obModal.open && (
        <OnboardingEditorModal
          item={obModal.item}
          appIds={appIds}
          onSave={onSaveOnboarding}
          onClose={() => setObModal({ open: false, item: null })}
        />
      )}

      {userModal.open && (
        <UserEditorModal
          user={userModal.user}
          currentUserId={currentUser.id}
          onSave={handleSaveUser}
          onClose={() => setUserModal({ open: false, user: null })}
        />
      )}

      {confirmState && (
        <ConfirmModal
          title={confirmState.title}
          message={confirmState.message}
          onConfirm={confirmState.onConfirm}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </div>
  );
}
