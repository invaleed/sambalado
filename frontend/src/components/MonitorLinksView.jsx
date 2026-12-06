import React, { useState, useEffect } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { StatusBadge } from './Badges';

const COMP_KEYS = [
  { key: 'server', label: 'Server' },
  { key: 'db', label: 'DB' },
  { key: 'network', label: 'Network' },
  { key: 'uptime', label: 'Uptime' },
  { key: 'metrics', label: 'Metrics' },
  { key: 'event', label: 'Event' },
  { key: 'log', label: 'Log' },
  { key: 'trace', label: 'Trace' },
  { key: 'biz', label: 'Biz' },
  { key: 'rum', label: 'RUM' },
];

export default function MonitorLinksView({ apps, initialSearch = '' }) {
  const [search, setSearch] = useState(initialSearch);

  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);

  const filtered = apps.filter(a =>
    !search || a.app_id.toLowerCase().includes(search.toLowerCase()) || a.domain.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Filter App ID (e.g. APP-001)..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-blue-500"
          />
        </div>
        <span className="text-xs text-slate-400">
          Link dashboard aktif otomatis untuk setiap komponen yang bernilai <strong className="text-emerald-400">1</strong>.
        </span>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto max-h-[650px]">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 bg-slate-950 z-10 border-b border-slate-800 text-slate-400 uppercase">
              <tr>
                <th className="py-3 px-3">App ID</th>
                <th className="py-3 px-2">Domain</th>
                <th className="py-3 px-2 text-center">Status</th>
                {COMP_KEYS.map(c => (
                  <th key={c.key} className="py-3 px-2 text-center">{c.label} Link</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map(app => (
                <tr key={app.app_id} className="hover:bg-slate-800/40">
                  <td className="py-2.5 px-3 font-bold text-slate-100 whitespace-nowrap">{app.app_id}</td>
                  <td className="py-2.5 px-2 text-slate-300 whitespace-nowrap">{app.domain}</td>
                  <td className="py-2.5 px-2 text-center whitespace-nowrap"><StatusBadge status={app.status} /></td>
                  {COMP_KEYS.map(c => {
                    const linkObj = app.monitor_links[c.key];
                    return (
                      <td key={c.key} className="py-2 px-2 text-center whitespace-nowrap">
                        {linkObj && linkObj.active ? (
                          <a
                            href={linkObj.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 font-semibold"
                          >
                            {linkObj.tool} <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-slate-600 italic">No monitor</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
