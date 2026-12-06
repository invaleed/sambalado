import React, { useState } from 'react';
import { X, Trash2, AlertTriangle, Save } from 'lucide-react';

export const COMP_DEFINITIONS = [
  { key: 'server', label: 'Server', grp: 'O-0', defaultTool: 'SolarWinds' },
  { key: 'db', label: 'DB', grp: 'O-0', defaultTool: 'SolarWinds' },
  { key: 'network', label: 'Network', grp: 'O-0', defaultTool: 'SolarWinds' },
  { key: 'uptime', label: 'Uptime', grp: 'O-1', defaultTool: 'OpenSearch' },
  { key: 'metrics', label: 'Metrics', grp: 'O-2', defaultTool: 'OpenSearch' },
  { key: 'event', label: 'Event', grp: 'O-2', defaultTool: 'OpenSearch' },
  { key: 'log', label: 'Log', grp: 'O-2', defaultTool: 'OpenSearch' },
  { key: 'trace', label: 'Trace', grp: 'O-2', defaultTool: 'OpenSearch' },
  { key: 'biz', label: 'Biz', grp: 'O-3', defaultTool: 'OpenSearch' },
  { key: 'rum', label: 'RUM', grp: 'O-3', defaultTool: 'OpenSearch' },
];

export const DEFAULT_DOMAINS = [
  'Manufacture & Core',
  'Supporting',
  'Customer Touch Point',
  'Middleware',
  'Data & AI',
  'Regulatory & Payment'
];

export const CRITICALITIES = ['Critical', 'Very Important', 'Important', 'Necessary', 'Others'];

export function ConfirmModal({ title, message, confirmLabel = 'Hapus', onConfirm, onCancel, loading = false }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-rose-500/40 rounded-xl w-full max-w-md p-5 space-y-4 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-rose-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">{title}</h3>
            <p className="text-xs text-slate-300 mt-1">{message}</p>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" /> {loading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AppEditorModal({ app, toolOptions = ['SolarWinds', 'OpenSearch', 'Datadog', 'Splunk'], domainOptions = DEFAULT_DOMAINS, ownerOptions = [], onSave, onClose }) {
  const isEdit = Boolean(app);
  const initialTools = {};
  COMP_DEFINITIONS.forEach(c => {
    initialTools[c.key] = app?.tools?.[c.key] || app?.monitor_links?.[c.key]?.tool || c.defaultTool;
  });

  const [form, setForm] = useState({
    app_id: app?.app_id || '',
    domain: app?.domain || 'Manufacture & Core',
    criticality: app?.criticality || 'Critical',
    owner: app?.owner || 'Tim SRE',
    server: app?.server || 0,
    db: app?.db || 0,
    network: app?.network || 0,
    uptime: app?.uptime || 0,
    metrics: app?.metrics || 0,
    event: app?.event || 0,
    log: app?.log || 0,
    trace: app?.trace || 0,
    biz: app?.biz || 0,
    rum: app?.rum || 0,
    tools: initialTools
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const toggleComp = (key) => {
    setForm(prev => ({ ...prev, [key]: prev[key] === 1 ? 0 : 1 }));
  };

  const setToolFor = (key, value) => {
    setForm(prev => ({
      ...prev,
      tools: { ...prev.tools, [key]: value }
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.app_id.trim()) {
      setError('App ID wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await onSave(form, isEdit);
      onClose();
    } catch (err) {
      setError(err.message || 'Gagal menyimpan aplikasi');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700 rounded-xl w-full max-w-3xl p-5 space-y-4 shadow-2xl my-8">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-sm font-bold text-white">
              {isEdit ? `Edit Aplikasi: ${app.app_id}` : 'Tambah Aplikasi Baru'}
            </h3>
            <p className="text-xs text-slate-400">
              Atur metadata aplikasi, status komponen O-0 s/d O-3, dan tool monitoring masing-masing pilar.
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">App ID</label>
              <input
                type="text"
                value={form.app_id}
                disabled={isEdit}
                onChange={e => setForm({ ...form, app_id: e.target.value })}
                placeholder="APP-128"
                required
                className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Domain</label>
              <select
                value={form.domain}
                onChange={e => setForm({ ...form, domain: e.target.value })}
                className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white"
              >
                {Array.from(new Set([...DEFAULT_DOMAINS, ...domainOptions, form.domain].filter(Boolean))).map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Criticality</label>
              <select
                value={form.criticality}
                onChange={e => setForm({ ...form, criticality: e.target.value })}
                className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white"
              >
                {CRITICALITIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Owner / PIC</label>
              <input
                type="text"
                list="owner-suggestions"
                value={form.owner}
                onChange={e => setForm({ ...form, owner: e.target.value })}
                required
                className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white"
              />
              <datalist id="owner-suggestions">
                {ownerOptions.map(o => <option key={o} value={o} />)}
              </datalist>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-300">
                10 Pilar Monitoring &amp; Tool Assignment
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = { ...form };
                    COMP_DEFINITIONS.forEach(c => { next[c.key] = 1; });
                    setForm(next);
                  }}
                  className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25"
                >
                  Aktifkan Semua (10/10)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = { ...form };
                    COMP_DEFINITIONS.forEach(c => { next[c.key] = 0; });
                    setForm(next);
                  }}
                  className="text-[11px] px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25"
                >
                  Nonaktifkan Semua (0/10)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {COMP_DEFINITIONS.map(c => {
                const active = form[c.key] === 1;
                return (
                  <div
                    key={c.key}
                    className={`p-2.5 rounded-lg border transition-all ${
                      active ? 'bg-emerald-950/20 border-emerald-500/40' : 'bg-slate-950 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <span className="text-[10px] text-slate-500 mr-1">{c.grp}</span>
                        <span className="text-xs font-bold text-slate-200">{c.label}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleComp(c.key)}
                        className={`w-7 h-6 rounded text-xs font-bold border ${
                          active
                            ? 'bg-emerald-500/25 text-emerald-300 border-emerald-500/40'
                            : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                        }`}
                      >
                        {form[c.key]}
                      </button>
                    </div>
                    <select
                      value={form.tools[c.key]}
                      onChange={e => setToolFor(c.key, e.target.value)}
                      className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-[11px] text-slate-200"
                    >
                      {toolOptions.map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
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
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" /> {saving ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Buat Aplikasi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function OnboardingEditorModal({ item, appIds = [], onSave, onClose }) {
  const isEdit = Boolean(item);
  const [form, setForm] = useState({
    item_id: item?.item_id || '',
    app_id: item?.app_id || appIds[0] || '',
    target_level: item?.target_level || 'O-0 Infra Monitoring',
    gap_components: item?.gap_components || '',
    target_date: item?.target_date || new Date().toISOString().slice(0, 10),
    status: item?.status || 'Backlog'
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave(form, isEdit);
      onClose();
    } catch (err) {
      setError(err.message || 'Gagal menyimpan onboarding task');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-xl w-full max-w-lg p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-sm font-bold text-white">
            {isEdit ? `Edit Onboarding Task: ${item.item_id}` : 'Tambah Onboarding Task Baru'}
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Item ID (opsional saat tambah)</label>
              <input
                type="text"
                value={form.item_id}
                disabled={isEdit}
                onChange={e => setForm({ ...form, item_id: e.target.value })}
                placeholder="Auto (OB-xxx)"
                className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">App ID</label>
              <select
                value={form.app_id}
                onChange={e => setForm({ ...form, app_id: e.target.value })}
                required
                className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white"
              >
                {appIds.map(id => <option key={id} value={id}>{id}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Target Level</label>
              <select
                value={form.target_level}
                onChange={e => setForm({ ...form, target_level: e.target.value })}
                className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white"
              >
                <option value="O-0 Infra Monitoring">O-0 Infra Monitoring</option>
                <option value="O-1 Service Monitoring">O-1 Service Monitoring</option>
                <option value="O-2 APM">O-2 APM</option>
                <option value="O-3 Biz Metrics & RUM">O-3 Biz Metrics &amp; RUM</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Due Date</label>
              <input
                type="date"
                value={form.target_date}
                onChange={e => setForm({ ...form, target_date: e.target.value })}
                required
                className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Gap Components</label>
              <input
                type="text"
                value={form.gap_components}
                onChange={e => setForm({ ...form, gap_components: e.target.value })}
                placeholder="e.g. DB, Network, Log"
                className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Execution Status</label>
              <select
                value={form.status}
                onChange={e => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white"
              >
                {['Backlog', 'In Progress', 'Verification', 'Done'].map(st => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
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
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" /> {saving ? 'Menyimpan...' : 'Simpan Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
