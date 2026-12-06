import React, { useState } from 'react';
import { Search, Plus, ExternalLink, Pencil, Trash2, Lock } from 'lucide-react';
import { StatusBadge, ComplianceBadge } from './Badges';
import { AppEditorModal, ConfirmModal, COMP_DEFINITIONS } from './AppModals';

export default function CoverageMatrix({
  apps,
  toolUrls = [],
  isAdmin,
  onToggleComponent,
  onSaveApp,
  onDeleteApp,
  onOpenLinks
}) {
  const [search, setSearch] = useState('');
  const [domainFilter, setDomainFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [slaFilter, setSlaFilter] = useState('ALL');
  const [modalState, setModalState] = useState({ open: false, app: null });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const domains = ['ALL', ...Array.from(new Set(apps.map(a => a.domain)))];
  const statuses = ['ALL', 'Blind', 'Partial (<O-0)', 'O-0', 'O-1', 'O-2', 'O-3'];
  const toolOptions = toolUrls.length > 0 ? toolUrls.map(t => t.tool_name) : ['SolarWinds', 'OpenSearch', 'Datadog', 'Splunk'];
  const ownerOptions = Array.from(new Set(apps.map(a => a.owner))).sort();

  const filtered = apps.filter(a => {
    const q = search.toLowerCase();
    const matchText = !q || a.app_id.toLowerCase().includes(q) || a.owner.toLowerCase().includes(q) || a.domain.toLowerCase().includes(q);
    const matchDom = domainFilter === 'ALL' || a.domain === domainFilter;
    const matchSt = statusFilter === 'ALL' || a.status === statusFilter;
    const matchSla = slaFilter === 'ALL' || a.sla_compliance === slaFilter;
    return matchText && matchDom && matchSt && matchSla;
  });

  return (
    <div className="space-y-4">
      {/* TOOLBAR */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search App ID, Domain, PIC..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={domainFilter}
            onChange={e => setDomainFilter(e.target.value)}
            className="px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-200"
          >
            {domains.map(d => <option key={d} value={d}>{d === 'ALL' ? 'All Domains' : d}</option>)}
          </select>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-200"
          >
            {statuses.map(s => <option key={s} value={s}>{s === 'ALL' ? 'All Statuses' : s}</option>)}
          </select>

          <select
            value={slaFilter}
            onChange={e => setSlaFilter(e.target.value)}
            className="px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-200"
          >
            <option value="ALL">All SLA Compliance</option>
            <option value="Compliant">Compliant</option>
            <option value="Non-Compliant">Non-Compliant</option>
          </select>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-400">
            Showing <strong className="text-slate-200">{filtered.length}</strong> of {apps.length} apps
          </span>
          {isAdmin && (
            <button
              onClick={() => setModalState({ open: true, app: null })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold"
            >
              <Plus className="w-4 h-4" /> Add App
            </button>
          )}
        </div>
      </div>

      {/* MATRIX TABLE */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="p-3 bg-slate-950/60 border-b border-slate-800 text-xs text-slate-400 flex items-center justify-between">
          {isAdmin ? (
            <span>
              Klik tombol <strong className="text-emerald-400">1</strong> / <strong className="text-rose-400">0</strong> pada tiap kolom komponen untuk mengubah status monitoring, atau gunakan tombol Edit/Hapus di kanan.
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-slate-400">
              <Lock className="w-3.5 h-3.5 text-sky-400" />
              Mode Read-Only (Non-Admin): Anda dapat melihat dan memfilter matrix, namun perubahan data hanya dapat dilakukan oleh Admin.
            </span>
          )}
        </div>

        <div className="overflow-x-auto max-h-[650px]">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 bg-slate-950 z-10 border-b border-slate-800 text-slate-400 uppercase">
              <tr>
                <th className="py-3 px-3">App ID</th>
                <th className="py-3 px-2">Domain</th>
                <th className="py-3 px-2">Criticality</th>
                <th className="py-3 px-2">PIC</th>
                {COMP_DEFINITIONS.map(c => (
                  <th key={c.key} className="py-3 px-1.5 text-center">
                    <div className="text-[10px] text-slate-500">{c.grp}</div>
                    <div>{c.label}</div>
                  </th>
                ))}
                <th className="py-3 px-2 text-right">Score</th>
                <th className="py-3 px-2 text-center">Status</th>
                <th className="py-3 px-2 text-center">SLA</th>
                <th className="py-3 px-2 text-center">Links</th>
                {isAdmin && <th className="py-3 px-3 text-right">Manage</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map(app => (
                <tr key={app.app_id} className="hover:bg-slate-800/40">
                  <td className="py-2 px-3 font-bold text-slate-100 whitespace-nowrap">{app.app_id}</td>
                  <td className="py-2 px-2 text-slate-300 whitespace-nowrap">{app.domain}</td>
                  <td className="py-2 px-2 text-slate-300 whitespace-nowrap">{app.criticality}</td>
                  <td className="py-2 px-2 text-slate-400 whitespace-nowrap">{app.owner}</td>
                  {COMP_DEFINITIONS.map(c => {
                    const val = app[c.key];
                    const baseCls = val === 1
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                      : 'bg-rose-500/15 text-rose-400 border-rose-500/30';
                    return (
                      <td key={c.key} className="py-1.5 px-1.5 text-center">
                        {isAdmin ? (
                          <button
                            onClick={() => onToggleComponent(app, c.key)}
                            title={`Toggle ${c.label} (${val === 1 ? '1 = Monitored' : '0 = Not Monitored'})`}
                            className={`w-7 h-7 rounded-md font-bold text-xs transition-all border ${baseCls} ${
                              val === 1 ? 'hover:bg-emerald-500/30' : 'hover:bg-rose-500/25'
                            }`}
                          >
                            {val}
                          </button>
                        ) : (
                          <span className={`inline-flex items-center justify-center w-7 h-7 rounded-md font-bold text-xs border ${baseCls} opacity-90`}>
                            {val}
                          </span>
                        )}
                      </td>
                    );
                  })}
                  <td className="py-2 px-2 text-right font-bold text-slate-100">{app.coverage_score}%</td>
                  <td className="py-2 px-2 text-center whitespace-nowrap"><StatusBadge status={app.status} /></td>
                  <td className="py-2 px-2 text-center whitespace-nowrap"><ComplianceBadge value={app.sla_compliance} /></td>
                  <td className="py-2 px-2 text-center whitespace-nowrap">
                    <button
                      onClick={() => onOpenLinks(app.app_id)}
                      className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 font-semibold"
                    >
                      {app.active_count}/10 <ExternalLink className="w-3 h-3" />
                    </button>
                  </td>
                  {isAdmin && (
                    <td className="py-2 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setModalState({ open: true, app })}
                          title="Edit Aplikasi"
                          className="p-1.5 rounded bg-slate-800 hover:bg-blue-600/30 border border-slate-700 text-sky-300"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(app)}
                          title="Hapus Aplikasi"
                          className="p-1.5 rounded bg-slate-800 hover:bg-rose-600/30 border border-slate-700 text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalState.open && (
        <AppEditorModal
          app={modalState.app}
          toolOptions={toolOptions}
          domainOptions={domains.filter(d => d !== 'ALL')}
          ownerOptions={ownerOptions}
          onSave={onSaveApp}
          onClose={() => setModalState({ open: false, app: null })}
        />
      )}

      {deleteTarget && (
        <ConfirmModal
          title={`Hapus Aplikasi ${deleteTarget.app_id}?`}
          message={`Data aplikasi ${deleteTarget.app_id} (${deleteTarget.domain}) beserta item onboarding terkait akan dihapus permanen.`}
          onConfirm={async () => {
            await onDeleteApp(deleteTarget.app_id);
            setDeleteTarget(null);
          }}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
