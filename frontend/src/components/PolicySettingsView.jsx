import React, { useState, useEffect } from 'react';
import { Save, Lock } from 'lucide-react';

export default function PolicySettingsView({ policies, toolUrls, isAdmin, onSaveSettings }) {
  const [localPolicies, setLocalPolicies] = useState(policies || []);
  const [localTools, setLocalTools] = useState(toolUrls || []);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    setLocalPolicies(policies || []);
  }, [policies]);

  useEffect(() => {
    setLocalTools(toolUrls || []);
  }, [toolUrls]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    await onSaveSettings(localPolicies, localTools);
    setSavedMsg('Konfigurasi SLA & Base URL berhasil disimpan!');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      {!isAdmin && (
        <div className="bg-slate-900 border border-sky-500/30 rounded-xl p-3.5 flex items-center gap-2 text-xs text-sky-300">
          <Lock className="w-4 h-4 shrink-0" />
          <span>Mode Read-Only (Non-Admin): Anda hanya dapat melihat kebijakan SLA dan Base URL. Perubahan hanya dapat dilakukan oleh Admin.</span>
        </div>
      )}

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-1">
          1. Kebijakan Target Minimum per Criticality (Policy SLA)
        </h2>
        <p className="text-xs text-slate-400 mb-4">
          Mengubah standar di bawah akan otomatis menghitung ulang status Compliant / Non-Compliant di seluruh aplikasi.
        </p>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400 uppercase">
              <th className="py-2 pr-3">Criticality</th>
              <th className="py-2 px-3">Required Minimum Level</th>
              <th className="py-2 pl-3">Policy Rationale</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {localPolicies.map((p, idx) => (
              <tr key={p.criticality}>
                <td className="py-2.5 pr-3 font-bold text-slate-200 whitespace-nowrap">{p.criticality}</td>
                <td className="py-2.5 px-3">
                  <select
                    value={p.required_level}
                    disabled={!isAdmin}
                    onChange={e => {
                      const copy = [...localPolicies];
                      copy[idx] = { ...copy[idx], required_level: e.target.value };
                      setLocalPolicies(copy);
                    }}
                    className="px-3 py-1 bg-slate-950 border border-slate-700 rounded text-slate-100 font-semibold disabled:opacity-60"
                  >
                    {['O-0', 'O-1', 'O-2', 'O-3'].map(lvl => <option key={lvl} value={lvl}>{lvl}</option>)}
                  </select>
                </td>
                <td className="py-2.5 pl-3">
                  <input
                    type="text"
                    value={p.rationale || ''}
                    disabled={!isAdmin}
                    onChange={e => {
                      const copy = [...localPolicies];
                      copy[idx] = { ...copy[idx], rationale: e.target.value };
                      setLocalPolicies(copy);
                    }}
                    className="w-full px-2.5 py-1 bg-slate-950 border border-slate-800 rounded text-slate-300 disabled:opacity-60"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-1">
          2. Konfigurasi Base URL Tool Monitoring
        </h2>
        <p className="text-xs text-slate-400 mb-4">
          Seluruh hyperlink pada tab Monitor Links akan mengarah ke Base URL ini.
        </p>
        <div className="space-y-3">
          {localTools.map((t, idx) => (
            <div key={t.tool_name} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <div className="sm:col-span-3 font-bold text-sm text-slate-200">{t.tool_name}</div>
              <div className="sm:col-span-9">
                <input
                  type="text"
                  value={t.base_url}
                  disabled={!isAdmin}
                  onChange={e => {
                    const copy = [...localTools];
                    copy[idx] = { ...copy[idx], base_url: e.target.value };
                    setLocalTools(copy);
                  }}
                  className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-sky-400 disabled:opacity-60"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {isAdmin && (
        <div className="flex items-center gap-4">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold"
          >
            <Save className="w-4 h-4" /> Save Configuration
          </button>
          {savedMsg && <span className="text-xs font-semibold text-emerald-400">{savedMsg}</span>}
        </div>
      )}
    </form>
  );
}
