import React from 'react';
import {
  Activity, ShieldCheck, AlertTriangle, EyeOff, Clock, Layers,
  ExternalLink, Server, Wrench, TrendingUp, Users
} from 'lucide-react';
import { StatusBadge, AgingBadge } from './Badges';

export default function ManagementDashboard({ data, onJumpToLinks }) {
  if (!data) return null;
  const {
    kpis, status_distribution, by_domain, by_criticality,
    by_owner, by_component, by_tool, multi_tool_apps_count, watchlist, trends
  } = data;

  const kpiCards = [
    { label: 'TOTAL APPS', value: kpis.total_apps, sub: 'Active portfolio', icon: Layers, tone: 'blue' },
    { label: 'O-0 · INFRA READY', value: `${kpis.o0_rate}%`, sub: `${kpis.o0_count} apps (Server/DB/Net)`, icon: Server, tone: 'indigo' },
    { label: 'O-2 · APM READY', value: `${kpis.o2_rate}%`, sub: `${kpis.o2_count} apps (O-2 & O-3)`, icon: Activity, tone: 'cyan' },
    { label: 'O-3 · BIZ & RUM', value: `${kpis.o3_rate}%`, sub: `${kpis.o3_count} apps full 10/10`, icon: ShieldCheck, tone: 'emerald' },
    { label: 'POLICY SLA COMPLIANCE', value: `${kpis.sla_compliance_rate}%`, sub: `${kpis.sla_non_compliant_count} non-compliant`, icon: ShieldCheck, tone: 'amber' },
    { label: 'BLIND (NO MONITOR)', value: kpis.blind_count, sub: `${kpis.blind_rate}% zero monitoring`, icon: EyeOff, tone: 'rose' },
    { label: 'OVERDUE ONBOARDING', value: kpis.overdue_onboarding, sub: `${kpis.due_soon_onboarding} due within 7 days`, icon: Clock, tone: 'rose' },
    { label: 'AVG COVERAGE SCORE', value: `${kpis.avg_coverage_score}%`, sub: 'Mean across 10 pillars', icon: TrendingUp, tone: 'sky' },
  ];

  const toneBorder = {
    blue: 'border-blue-500/30 bg-slate-900/80',
    indigo: 'border-indigo-500/30 bg-slate-900/80',
    cyan: 'border-cyan-500/30 bg-slate-900/80',
    emerald: 'border-emerald-500/30 bg-emerald-950/20',
    amber: 'border-amber-500/30 bg-amber-950/20',
    rose: 'border-rose-500/40 bg-rose-950/25',
    sky: 'border-sky-500/30 bg-slate-900/80'
  };

  const statusColors = {
    'Blind': 'bg-rose-500',
    'Partial (<O-0)': 'bg-purple-500',
    'O-0': 'bg-orange-500',
    'O-1': 'bg-amber-400',
    'O-2': 'bg-lime-400',
    'O-3': 'bg-emerald-500'
  };

  return (
    <div className="space-y-6">
      {/* KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((k, idx) => {
          const Icon = k.icon;
          return (
            <div key={idx} className={`rounded-xl border p-4 shadow-sm ${toneBorder[k.tone]}`}>
              <div className="flex items-center justify-between text-xs font-semibold tracking-wider text-slate-400">
                <span>{k.label}</span>
                <Icon className="w-4 h-4 text-slate-400" />
              </div>
              <div className={`mt-2 text-2xl font-bold ${k.tone === 'rose' ? 'text-rose-400' : 'text-slate-100'}`}>
                {k.value}
              </div>
              <div className="mt-1 text-xs text-slate-400">{k.sub}</div>
            </div>
          );
        })}
      </div>

      {/* ROW 1: STATUS DISTRIBUTION & DOMAIN SLA COMPLIANCE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-1">
            1. Observability Status Distribution
          </h2>
          <p className="text-xs text-slate-400 mb-4">
            Blind = 0 monitoring (O-0 s/d O-3 = 0). Partial = sebagian aktif, O-0 belum lengkap.
          </p>

          {/* Stacked Bar */}
          <div className="w-full h-4 rounded-full overflow-hidden flex bg-slate-800 mb-5">
            {status_distribution.map(s => (
              <div
                key={s.status}
                style={{ width: `${s.share}%` }}
                className={`${statusColors[s.status] || 'bg-slate-600'} transition-all`}
                title={`${s.status}: ${s.count} apps (${s.share}%)`}
              />
            ))}
          </div>

          <div className="space-y-2.5">
            {status_distribution.map(s => (
              <div key={s.status} className="flex items-center justify-between text-sm py-1.5 border-b border-slate-800/70 last:border-0">
                <div className="flex items-center gap-2.5">
                  <span className={`w-3 h-3 rounded-sm ${statusColors[s.status]}`} />
                  <StatusBadge status={s.status} />
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-bold text-slate-100">{s.count} apps</span>
                  <span className="text-xs text-slate-400 w-12 text-right">{s.share}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-1">
            2. Coverage Score & Policy SLA Compliance per Domain
          </h2>
          <p className="text-xs text-slate-400 mb-4">
            Perbandingan rata-rata skor 10 pilar dengan tingkat kepatuhan kebijakan minimum per Criticality.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase">
                  <th className="py-2.5 pr-3">Domain</th>
                  <th className="py-2.5 px-2 text-right">Apps</th>
                  <th className="py-2.5 px-2 text-right">Avg Score</th>
                  <th className="py-2.5 px-2 text-right">≥ O-2</th>
                  <th className="py-2.5 px-2 text-right">SLA Rate</th>
                  <th className="py-2.5 pl-2 text-right">Blind</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {by_domain.map(d => (
                  <tr key={d.domain} className="hover:bg-slate-800/40">
                    <td className="py-2.5 pr-3 font-semibold text-slate-200">{d.domain}</td>
                    <td className="py-2.5 px-2 text-right text-slate-300">{d.apps}</td>
                    <td className="py-2.5 px-2 text-right">
                      <span className={`font-bold ${d.avg_score >= 70 ? 'text-emerald-400' : d.avg_score >= 50 ? 'text-amber-300' : 'text-rose-400'}`}>
                        {d.avg_score}%
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-300">{d.o2_plus} ({d.o2_rate}%)</td>
                    <td className="py-2.5 px-2 text-right">
                      <div className="inline-flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div className="h-full bg-blue-500" style={{ width: `${d.sla_rate}%` }} />
                        </div>
                        <span className="font-semibold text-slate-200 w-10 text-right">{d.sla_rate}%</span>
                      </div>
                    </td>
                    <td className="py-2.5 pl-2 text-right font-bold text-rose-400">{d.blind_apps}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ROW 2: CRITICALITY MATRIX & OWNER PIC PERFORMANCE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-3">
            3. Criticality × Observability Status & Policy Target
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase">
                  <th className="py-2 pr-2">Criticality</th>
                  <th className="py-2 px-2 text-center">SLA Target</th>
                  <th className="py-2 px-2 text-right">Total</th>
                  <th className="py-2 px-2 text-right text-rose-400">Blind</th>
                  <th className="py-2 px-2 text-right text-purple-300">Partial</th>
                  <th className="py-2 px-2 text-right">O-0</th>
                  <th className="py-2 px-2 text-right">O-1</th>
                  <th className="py-2 px-2 text-right text-emerald-400">O-2/O-3</th>
                  <th className="py-2 pl-2 text-right">SLA %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {by_criticality.map(c => (
                  <tr key={c.criticality} className="hover:bg-slate-800/40">
                    <td className="py-2.5 pr-2 font-semibold text-slate-200">{c.criticality}</td>
                    <td className="py-2.5 px-2 text-center"><StatusBadge status={c.policy_target} /></td>
                    <td className="py-2.5 px-2 text-right font-bold text-slate-100">{c.count}</td>
                    <td className="py-2.5 px-2 text-right text-rose-400 font-semibold">{c.blind}</td>
                    <td className="py-2.5 px-2 text-right text-purple-300">{c.partial}</td>
                    <td className="py-2.5 px-2 text-right text-slate-300">{c.o0}</td>
                    <td className="py-2.5 px-2 text-right text-slate-300">{c.o1}</td>
                    <td className="py-2.5 px-2 text-right text-emerald-400 font-semibold">{c.o2 + c.o3}</td>
                    <td className="py-2.5 pl-2 text-right font-bold text-slate-100">{c.sla_rate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">
              4. Owner / PIC Team Performance
            </h2>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase">
                  <th className="py-2 pr-2">Team PIC</th>
                  <th className="py-2 px-2 text-right">Apps</th>
                  <th className="py-2 px-2 text-right">Avg Score</th>
                  <th className="py-2 px-2 text-right">SLA %</th>
                  <th className="py-2 px-2 text-right">Blind</th>
                  <th className="py-2 pl-2 text-right">Overdue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {by_owner.map(o => (
                  <tr key={o.owner} className="hover:bg-slate-800/40">
                    <td className="py-2.5 pr-2 font-semibold text-slate-200">{o.owner}</td>
                    <td className="py-2.5 px-2 text-right text-slate-300">{o.apps}</td>
                    <td className="py-2.5 px-2 text-right font-bold text-sky-400">{o.avg_score}%</td>
                    <td className="py-2.5 px-2 text-right text-slate-200">{o.sla_rate}%</td>
                    <td className="py-2.5 px-2 text-right text-rose-400">{o.blind_apps}</td>
                    <td className="py-2.5 pl-2 text-right">
                      <span className={`px-2 py-0.5 rounded font-semibold ${o.overdue_tasks > 0 ? 'bg-rose-500/20 text-rose-400' : 'text-slate-400'}`}>
                        {o.overdue_tasks}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ROW 3: COMPONENT BOTTLENECK & PRIORITY WATCHLIST */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-3">
            5. Component Bottleneck & Gap Analysis (10 Telemetry Pillars)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase">
                  <th className="py-2 pr-2">Component</th>
                  <th className="py-2 px-2 text-center">Level</th>
                  <th className="py-2 px-2 text-right">Active (1)</th>
                  <th className="py-2 px-2 text-right">Gap (0)</th>
                  <th className="py-2 px-2 text-right">Overall %</th>
                  <th className="py-2 pl-2 text-right">Crit/VI Cov %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {by_component.map(comp => (
                  <tr key={comp.key} className="hover:bg-slate-800/40">
                    <td className="py-2 pr-2 font-semibold text-slate-200">{comp.code} <span className="text-slate-500 font-normal">({comp.name})</span></td>
                    <td className="py-2 px-2 text-center text-slate-400">{comp.level}</td>
                    <td className="py-2 px-2 text-right text-emerald-400 font-semibold">{comp.active}</td>
                    <td className="py-2 px-2 text-right text-rose-400">{comp.gap}</td>
                    <td className="py-2 px-2 text-right font-bold text-slate-200">{comp.coverage_rate}%</td>
                    <td className="py-2 pl-2 text-right">
                      <span className={`font-bold ${comp.crit_vi_coverage < 50 ? 'text-rose-400' : comp.crit_vi_coverage < 80 ? 'text-amber-300' : 'text-emerald-400'}`}>
                        {comp.crit_vi_coverage}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              6. Priority Watchlist: Critical & Very Important
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase">
                  <th className="py-2 pr-2">App ID</th>
                  <th className="py-2 px-2">Domain</th>
                  <th className="py-2 px-2">Criticality</th>
                  <th className="py-2 px-2 text-center">Status</th>
                  <th className="py-2 px-2 text-right">Score</th>
                  <th className="py-2 pl-2 text-center">Links</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {watchlist.map(w => (
                  <tr key={w.app_id} className="hover:bg-slate-800/40">
                    <td className="py-2 pr-2 font-bold text-slate-100">{w.app_id}</td>
                    <td className="py-2 px-2 text-slate-300">{w.domain}</td>
                    <td className="py-2 px-2 text-slate-300">{w.criticality}</td>
                    <td className="py-2 px-2 text-center"><StatusBadge status={w.status} /></td>
                    <td className="py-2 px-2 text-right font-bold text-slate-200">{w.coverage_score}%</td>
                    <td className="py-2 pl-2 text-center">
                      <button
                        onClick={() => onJumpToLinks(w.app_id)}
                        className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 font-semibold"
                      >
                        Links <ExternalLink className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ROW 4: TOOL UTILIZATION & MONTHLY TREND TRAJECTORY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">
              7. Tool Utilization & Consolidation
            </h2>
            <Wrench className="w-4 h-4 text-slate-400" />
          </div>
          <table className="w-full text-left text-xs mb-3">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 uppercase">
                <th className="py-2 pr-2">Monitoring Tool</th>
                <th className="py-2 px-2 text-right">Active Links</th>
                <th className="py-2 px-2 text-right">Share</th>
                <th className="py-2 pl-2 text-right">Footprint</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {by_tool.map(t => (
                <tr key={t.tool_name}>
                  <td className="py-2.5 pr-2 font-semibold text-slate-200">{t.tool_name}</td>
                  <td className="py-2.5 px-2 text-right font-bold text-sky-400">{t.active_links}</td>
                  <td className="py-2.5 px-2 text-right text-slate-300">{t.share}%</td>
                  <td className="py-2.5 pl-2 text-right text-slate-300">{t.app_footprint} apps</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700/70 flex items-center justify-between text-xs">
            <span className="text-slate-400">Multi-Tool Sprawl (Apps using ≥ 3 tools):</span>
            <span className="font-bold text-amber-300">{multi_tool_apps_count} apps</span>
          </div>
        </div>

        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-3">
            8. Monthly Observability Maturity Trajectory
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase">
                  <th className="py-2 pr-2">Period</th>
                  <th className="py-2 px-2 text-right">Apps</th>
                  <th className="py-2 px-2 text-right text-rose-400">Blind</th>
                  <th className="py-2 px-2 text-right">O-0</th>
                  <th className="py-2 px-2 text-right">O-1</th>
                  <th className="py-2 px-2 text-right">O-2</th>
                  <th className="py-2 px-2 text-right text-emerald-400">O-3</th>
                  <th className="py-2 px-2 text-right">SLA %</th>
                  <th className="py-2 pl-2 text-right">Avg Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {trends.map((tr, i) => {
                  const isLive = i === trends.length - 1;
                  return (
                    <tr key={tr.period} className={isLive ? 'bg-blue-950/30 font-semibold' : 'hover:bg-slate-800/40'}>
                      <td className="py-2 pr-2 text-slate-200">{tr.period}</td>
                      <td className="py-2 px-2 text-right text-slate-300">{tr.total_apps}</td>
                      <td className="py-2 px-2 text-right text-rose-400">{tr.blind}</td>
                      <td className="py-2 px-2 text-right text-slate-300">{tr.o0}</td>
                      <td className="py-2 px-2 text-right text-slate-300">{tr.o1}</td>
                      <td className="py-2 px-2 text-right text-slate-300">{tr.o2}</td>
                      <td className="py-2 px-2 text-right text-emerald-400">{tr.o3}</td>
                      <td className="py-2 px-2 text-right text-sky-400">{tr.sla_rate}%</td>
                      <td className="py-2 pl-2 text-right text-slate-100">{tr.avg_score}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
