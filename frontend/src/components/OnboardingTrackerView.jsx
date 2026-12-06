import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Lock } from 'lucide-react';
import { StatusBadge, AgingBadge } from './Badges';
import { OnboardingEditorModal, ConfirmModal } from './AppModals';

export default function OnboardingTrackerView({
  items,
  apps = [],
  isAdmin,
  onUpdateStatus,
  onSaveOnboarding,
  onDeleteOnboarding
}) {
  const [agingFilter, setAgingFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalState, setModalState] = useState({ open: false, item: null });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const filtered = items.filter(it => {
    const matchAg = agingFilter === 'ALL' || it.aging === agingFilter;
    const matchSt = statusFilter === 'ALL' || it.status === statusFilter;
    return matchAg && matchSt;
  });

  const appIds = apps.map(a => a.app_id);

  return (
    <div className="space-y-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={agingFilter}
            onChange={e => setAgingFilter(e.target.value)}
            className="px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-200"
          >
            <option value="ALL">All SLA Aging</option>
            <option value="Overdue">Overdue</option>
            <option value="Due Soon">Due Soon (≤ 7d)</option>
            <option value="On Track">On Track</option>
            <option value="Completed">Completed</option>
          </select>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-200"
          >
            <option value="ALL">All Execution Status</option>
            <option value="Backlog">Backlog</option>
            <option value="In Progress">In Progress</option>
            <option value="Verification">Verification</option>
            <option value="Done">Done</option>
          </select>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-400">
            Showing <strong className="text-slate-200">{filtered.length}</strong> onboarding tasks
          </span>
          {isAdmin ? (
            <button
              onClick={() => setModalState({ open: true, item: null })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" /> Tambah Task
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-slate-400">
              <Lock className="w-3.5 h-3.5 text-sky-400" /> Read-Only
            </span>
          )}
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto max-h-[650px]">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 bg-slate-950 z-10 border-b border-slate-800 text-slate-400 uppercase">
              <tr>
                <th className="py-3 px-3">Item ID</th>
                <th className="py-3 px-2">App ID</th>
                <th className="py-3 px-2">Domain</th>
                <th className="py-3 px-2">Criticality</th>
                <th className="py-3 px-2 text-center">Current</th>
                <th className="py-3 px-2">Target Level</th>
                <th className="py-3 px-2">Gap Components</th>
                <th className="py-3 px-2">PIC</th>
                <th className="py-3 px-2 text-center">Due Date</th>
                <th className="py-3 px-2 text-right">Days Left</th>
                <th className="py-3 px-2 text-center">SLA Aging</th>
                <th className="py-3 px-2 text-center">Status</th>
                {isAdmin && <th className="py-3 px-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map(it => (
                <tr key={it.item_id} className="hover:bg-slate-800/40">
                  <td className="py-2.5 px-3 font-bold text-slate-200">{it.item_id}</td>
                  <td className="py-2.5 px-2 font-semibold text-sky-400">{it.app_id}</td>
                  <td className="py-2.5 px-2 text-slate-300">{it.domain}</td>
                  <td className="py-2.5 px-2 text-slate-300">{it.criticality}</td>
                  <td className="py-2.5 px-2 text-center"><StatusBadge status={it.current_status} /></td>
                  <td className="py-2.5 px-2 text-slate-200 font-medium">{it.target_level}</td>
                  <td className="py-2.5 px-2 text-amber-300">{it.gap_components}</td>
                  <td className="py-2.5 px-2 text-slate-400">{it.owner}</td>
                  <td className="py-2.5 px-2 text-center text-slate-300">{it.target_date}</td>
                  <td className={`py-2.5 px-2 text-right font-bold ${it.days_left < 0 ? 'text-rose-400' : 'text-slate-300'}`}>
                    {it.status === 'Done' ? '0' : `${it.days_left}d`}
                  </td>
                  <td className="py-2.5 px-2 text-center"><AgingBadge aging={it.aging} /></td>
                  <td className="py-2.5 px-2 text-center">
                    {isAdmin ? (
                      <select
                        value={it.status}
                        onChange={e => onUpdateStatus(it.item_id, e.target.value)}
                        className="px-2 py-1 bg-slate-950 border border-slate-700 rounded text-xs font-semibold text-slate-100"
                      >
                        {['Backlog', 'In Progress', 'Verification', 'Done'].map(st => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-semibold">{it.status}</span>
                    )}
                  </td>
                  {isAdmin && (
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setModalState({ open: true, item: it })}
                          title="Edit Onboarding Task"
                          className="p-1.5 rounded bg-slate-800 hover:bg-blue-600/30 border border-slate-700 text-sky-300"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(it)}
                          title="Hapus Onboarding Task"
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
        <OnboardingEditorModal
          item={modalState.item}
          appIds={appIds}
          onSave={onSaveOnboarding}
          onClose={() => setModalState({ open: false, item: null })}
        />
      )}

      {deleteTarget && (
        <ConfirmModal
          title={`Hapus Task ${deleteTarget.item_id}?`}
          message={`Onboarding task ${deleteTarget.item_id} untuk ${deleteTarget.app_id} akan dihapus permanen.`}
          onConfirm={async () => {
            await onDeleteOnboarding(deleteTarget.item_id);
            setDeleteTarget(null);
          }}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
