const COMPONENTS = [
  { key: 'server', label: 'Server', fullName: 'Server Infrastructure', level: 'O-0' },
  { key: 'db', label: 'DB', fullName: 'Database', level: 'O-0' },
  { key: 'network', label: 'Network', fullName: 'Network Infrastructure', level: 'O-0' },
  { key: 'uptime', label: 'Uptime', fullName: 'Service Uptime', level: 'O-1' },
  { key: 'metrics', label: 'Metrics', fullName: 'Metrics', level: 'O-2' },
  { key: 'event', label: 'Event', fullName: 'Event', level: 'O-2' },
  { key: 'log', label: 'Log', fullName: 'Log', level: 'O-2' },
  { key: 'trace', label: 'Trace', fullName: 'Tracing', level: 'O-2' },
  { key: 'biz', label: 'Biz', fullName: 'Business Metrics', level: 'O-3' },
  { key: 'rum', label: 'RUM', fullName: 'Real User Monitoring', level: 'O-3' }
];

const STATUS_RANK = {
  'Blind': 0,
  'Partial (<O-0)': 1,
  'O-0': 2,
  'O-1': 3,
  'O-2': 4,
  'O-3': 5
};

function computeAppMetrics(row, policyMap, toolUrlMap) {
  const sum = COMPONENTS.reduce((acc, c) => acc + (Number(row[c.key]) === 1 ? 1 : 0), 0);
  const coverageScore = Math.round((sum / 10) * 1000) / 10; // percentage 0..100

  const isOn = k => Number(row[k]) === 1;
  const o0 = isOn('server') && isOn('db') && isOn('network');
  const o1 = o0 && isOn('uptime');
  const o2 = o1 && isOn('metrics') && isOn('event') && isOn('log') && isOn('trace');
  const o3 = o2 && isOn('biz') && isOn('rum');

  // Blind ONLY if NO monitoring at all across O-0..O-3 (sum === 0)
  let status = 'Partial (<O-0)';
  if (sum === 0) status = 'Blind';
  else if (o3) status = 'O-3';
  else if (o2) status = 'O-2';
  else if (o1) status = 'O-1';
  else if (o0) status = 'O-0';

  let nextTarget = 'O-0 Infra Monitoring';
  if (status === 'O-3') nextTarget = 'All Levels Completed';
  else if (status === 'O-2') nextTarget = 'O-3 Biz Metrics & RUM';
  else if (status === 'O-1') nextTarget = 'O-2 APM';
  else if (status === 'O-0') nextTarget = 'O-1 Service Monitoring';

  const policyTarget = policyMap[row.criticality] || 'O-0';
  const isCompliant = STATUS_RANK[status] >= STATUS_RANK[policyTarget];

  let parsedTools = {};
  try {
    parsedTools = typeof row.tools_json === 'string' ? JSON.parse(row.tools_json) : (row.tools_json || {});
  } catch (_) {
    parsedTools = {};
  }

  const monitorLinks = {};
  const tools = {};
  const activeToolSet = new Set();

  for (const c of COMPONENTS) {
    const defaultTool = c.level === 'O-0' ? 'SolarWinds' : 'OpenSearch';
    const toolName = parsedTools[c.key] || defaultTool;
    tools[c.key] = toolName;
    const isActive = Number(row[c.key]) === 1;
    if (isActive) activeToolSet.add(toolName);
    const baseUrl = toolUrlMap[toolName] || 'https://opensearch.corp.local/_dashboards/';
    monitorLinks[c.key] = {
      active: isActive,
      tool: toolName,
      url: isActive ? `${baseUrl}?app=${encodeURIComponent(row.app_id)}&layer=${c.label}` : null
    };
  }

  const activeTools = Array.from(activeToolSet);

  return {
    app_id: row.app_id,
    domain: row.domain,
    criticality: row.criticality,
    owner: row.owner,
    server: Number(row.server),
    db: Number(row.db),
    network: Number(row.network),
    uptime: Number(row.uptime),
    metrics: Number(row.metrics),
    event: Number(row.event),
    log: Number(row.log),
    trace: Number(row.trace),
    biz: Number(row.biz),
    rum: Number(row.rum),
    active_count: sum,
    coverage_score: coverageScore,
    status,
    status_rank: STATUS_RANK[status],
    policy_target: policyTarget,
    sla_compliance: isCompliant ? 'Compliant' : 'Non-Compliant',
    next_target: nextTarget,
    tools,
    active_tools: activeTools,
    tool_count: activeTools.length,
    monitor_links: monitorLinks,
    updated_at: row.updated_at
  };
}

function enrichOnboarding(item, appMap) {
  const app = appMap[item.app_id] || {};
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(item.target_date + 'T00:00:00');
  const diffDays = Math.round((due - today) / (1000 * 60 * 60 * 24));

  let aging = 'On Track';
  if (item.status === 'Done') aging = 'Completed';
  else if (diffDays < 0) aging = 'Overdue';
  else if (diffDays <= 7) aging = 'Due Soon';

  return {
    ...item,
    domain: app.domain || '-',
    criticality: app.criticality || '-',
    current_status: app.status || '-',
    owner: app.owner || '-',
    days_left: item.status === 'Done' ? 0 : diffDays,
    aging
  };
}

module.exports = { COMPONENTS, STATUS_RANK, computeAppMetrics, enrichOnboarding };
