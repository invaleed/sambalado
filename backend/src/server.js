const express = require('express');
const cors = require('cors');
const multer = require('multer');
const XLSX = require('xlsx');
const db = require('./db');
const { COMPONENTS, computeAppMetrics, enrichOnboarding } = require('./logic');
const {
  hashPassword,
  verifyPassword,
  signToken,
  createAuthMiddleware,
  logAudit
} = require('./auth');

const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const PORT = process.env.PORT || 4000;
const { requireAuth, requireAdmin } = createAuthMiddleware(db);

app.use(cors());
app.use(express.json());

const asyncHandler = fn => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Ensure schema, seed data, and default users exist on first request (Vercel & local)
app.use('/api', asyncHandler(async (req, res, next) => {
  await db.ensureInitialized();
  next();
}));

const DEFAULT_TOOLS = {
  server: 'SolarWinds', db: 'SolarWinds', network: 'SolarWinds',
  uptime: 'OpenSearch', metrics: 'OpenSearch', event: 'OpenSearch',
  log: 'OpenSearch', trace: 'OpenSearch', biz: 'OpenSearch', rum: 'OpenSearch'
};

async function getMaps() {
  const [policies, tools] = await Promise.all([
    db.all('SELECT * FROM sla_policies'),
    db.all('SELECT * FROM tool_urls')
  ]);
  const policyMap = {};
  const toolUrlMap = {};
  policies.forEach(p => { policyMap[p.criticality] = p.required_level; });
  tools.forEach(t => { toolUrlMap[t.tool_name] = t.base_url; });
  return { policies, tools, policyMap, toolUrlMap };
}

async function getAllEnrichedApps() {
  const [{ policyMap, toolUrlMap }, rows] = await Promise.all([
    getMaps(),
    db.all('SELECT * FROM applications ORDER BY app_id ASC')
  ]);
  return rows.map(r => computeAppMetrics(r, policyMap, toolUrlMap));
}

// ============================================================
// 0. HEALTH & AUTHENTICATION ENDPOINTS
// ============================================================
app.get('/api/health', asyncHandler(async (req, res) => {
  res.json({
    ok: true,
    mode: process.env.TURSO_DATABASE_URL ? 'turso' : 'sqlite-local'
  });
}));

app.post('/api/auth/login', asyncHandler(async (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');

  if (!username || !password) {
    return res.status(400).json({ error: 'Username dan password wajib diisi.' });
  }

  const user = await db.get('SELECT * FROM users WHERE username = ?', [username]);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Username atau password salah.' });
  }
  if (Number(user.is_active) !== 1) {
    return res.status(403).json({ error: 'Akun Anda dinonaktifkan. Hubungi Administrator.' });
  }

  const normalizedUser = {
    id: Number(user.id),
    username: user.username,
    full_name: user.full_name,
    role: user.role
  };

  const token = signToken({
    uid: normalizedUser.id,
    username: normalizedUser.username,
    role: normalizedUser.role
  });
  await logAudit(db, normalizedUser, 'LOGIN', normalizedUser.username, `Login berhasil (${normalizedUser.role})`);

  res.json({
    token,
    user: normalizedUser
  });
}));

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

app.post('/api/auth/change-password', requireAuth, asyncHandler(async (req, res) => {
  const currentPassword = String(req.body?.current_password || '');
  const newPassword = String(req.body?.new_password || '');

  if (!currentPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
  }

  const row = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!row || !verifyPassword(currentPassword, row.password_hash)) {
    return res.status(400).json({ error: 'Password saat ini tidak sesuai.' });
  }

  await db.run('UPDATE users SET password_hash = ? WHERE id = ?', [hashPassword(newPassword), req.user.id]);
  await logAudit(db, req.user, 'CHANGE_PASSWORD', req.user.username, 'User mengubah password sendiri');
  res.json({ ok: true });
}));

// ============================================================
// 1. GET Full Dashboard Analytics + All Entities (All Authenticated Users)
// ============================================================
app.get('/api/dashboard', requireAuth, asyncHandler(async (req, res) => {
  const [apps, rawOb, maps, pastTrends] = await Promise.all([
    getAllEnrichedApps(),
    db.all('SELECT * FROM onboarding_items ORDER BY item_id ASC'),
    getMaps(),
    db.all('SELECT * FROM monthly_trends ORDER BY period ASC')
  ]);

  const { policies, tools } = maps;
  const appMap = Object.fromEntries(apps.map(a => [a.app_id, a]));
  const onboarding = rawOb.map(item => enrichOnboarding(item, appMap));

  const total = apps.length;
  const statusCounts = { 'Blind': 0, 'Partial (<O-0)': 0, 'O-0': 0, 'O-1': 0, 'O-2': 0, 'O-3': 0 };
  let compliantCount = 0;
  let scoreSum = 0;

  apps.forEach(a => {
    statusCounts[a.status] = (statusCounts[a.status] || 0) + 1;
    if (a.sla_compliance === 'Compliant') compliantCount++;
    scoreSum += a.coverage_score;
  });

  const o0Plus = statusCounts['O-0'] + statusCounts['O-1'] + statusCounts['O-2'] + statusCounts['O-3'];
  const o1Plus = statusCounts['O-1'] + statusCounts['O-2'] + statusCounts['O-3'];
  const o2Plus = statusCounts['O-2'] + statusCounts['O-3'];
  const o3Count = statusCounts['O-3'];

  const kpis = {
    total_apps: total,
    o0_count: o0Plus,
    o0_rate: total ? +(o0Plus / total * 100).toFixed(1) : 0,
    o1_count: o1Plus,
    o1_rate: total ? +(o1Plus / total * 100).toFixed(1) : 0,
    o2_count: o2Plus,
    o2_rate: total ? +(o2Plus / total * 100).toFixed(1) : 0,
    o3_count: o3Count,
    o3_rate: total ? +(o3Count / total * 100).toFixed(1) : 0,
    blind_count: statusCounts['Blind'],
    blind_rate: total ? +(statusCounts['Blind'] / total * 100).toFixed(1) : 0,
    partial_count: statusCounts['Partial (<O-0)'],
    sla_compliant_count: compliantCount,
    sla_non_compliant_count: total - compliantCount,
    sla_compliance_rate: total ? +(compliantCount / total * 100).toFixed(1) : 0,
    avg_coverage_score: total ? +(scoreSum / total).toFixed(1) : 0,
    overdue_onboarding: onboarding.filter(o => o.aging === 'Overdue').length,
    due_soon_onboarding: onboarding.filter(o => o.aging === 'Due Soon').length
  };

  const domainNames = ['Manufacture & Core', 'Supporting', 'Customer Touch Point', 'Middleware', 'Data & AI', 'Regulatory & Payment'];
  const extraDomains = Array.from(new Set(apps.map(a => a.domain))).filter(d => !domainNames.includes(d));
  const byDomain = [...domainNames, ...extraDomains].map(d => {
    const sub = apps.filter(a => a.domain === d);
    const cnt = sub.length;
    const avgScore = cnt ? +(sub.reduce((s, x) => s + x.coverage_score, 0) / cnt).toFixed(1) : 0;
    const o2p = sub.filter(x => x.status === 'O-2' || x.status === 'O-3').length;
    const comp = sub.filter(x => x.sla_compliance === 'Compliant').length;
    const blind = sub.filter(x => x.status === 'Blind').length;
    return {
      domain: d,
      apps: cnt,
      avg_score: avgScore,
      o2_plus: o2p,
      o2_rate: cnt ? +(o2p / cnt * 100).toFixed(1) : 0,
      sla_compliant: comp,
      sla_rate: cnt ? +(comp / cnt * 100).toFixed(1) : 0,
      blind_apps: blind,
      non_compliant: cnt - comp
    };
  });

  const critNames = ['Critical', 'Very Important', 'Important', 'Necessary', 'Others'];
  const byCriticality = critNames.map(c => {
    const sub = apps.filter(a => a.criticality === c);
    const cnt = sub.length;
    const comp = sub.filter(x => x.sla_compliance === 'Compliant').length;
    return {
      criticality: c,
      policy_target: policies.find(p => p.criticality === c)?.required_level || 'O-0',
      count: cnt,
      blind: sub.filter(x => x.status === 'Blind').length,
      partial: sub.filter(x => x.status === 'Partial (<O-0)').length,
      o0: sub.filter(x => x.status === 'O-0').length,
      o1: sub.filter(x => x.status === 'O-1').length,
      o2: sub.filter(x => x.status === 'O-2').length,
      o3: sub.filter(x => x.status === 'O-3').length,
      sla_rate: cnt ? +(comp / cnt * 100).toFixed(1) : 0
    };
  });

  const owners = Array.from(new Set(apps.map(a => a.owner))).sort();
  const byOwner = owners.map(ow => {
    const sub = apps.filter(a => a.owner === ow);
    const cnt = sub.length;
    const avgScore = cnt ? +(sub.reduce((s, x) => s + x.coverage_score, 0) / cnt).toFixed(1) : 0;
    const comp = sub.filter(x => x.sla_compliance === 'Compliant').length;
    const blind = sub.filter(x => x.status === 'Blind').length;
    const overdue = onboarding.filter(o => o.owner === ow && o.aging === 'Overdue').length;
    return {
      owner: ow,
      apps: cnt,
      avg_score: avgScore,
      sla_rate: cnt ? +(comp / cnt * 100).toFixed(1) : 0,
      blind_apps: blind,
      overdue_tasks: overdue
    };
  });

  const critViApps = apps.filter(a => a.criticality === 'Critical' || a.criticality === 'Very Important');
  const byComponent = COMPONENTS.map(comp => {
    const active = apps.filter(a => a[comp.key] === 1).length;
    const gap = total - active;
    const critViGap = critViApps.filter(a => a[comp.key] === 0).length;
    const critViCov = critViApps.length ? +((1 - critViGap / critViApps.length) * 100).toFixed(1) : 0;
    return {
      key: comp.key,
      code: comp.label,
      name: comp.fullName,
      level: comp.level,
      active,
      gap,
      coverage_rate: total ? +(active / total * 100).toFixed(1) : 0,
      crit_vi_gap: critViGap,
      crit_vi_coverage: critViCov
    };
  });

  const toolCounts = {};
  const toolApps = {};
  apps.forEach(a => {
    Object.values(a.monitor_links).forEach(ml => {
      if (ml.active) {
        toolCounts[ml.tool] = (toolCounts[ml.tool] || 0) + 1;
        if (!toolApps[ml.tool]) toolApps[ml.tool] = new Set();
        toolApps[ml.tool].add(a.app_id);
      }
    });
  });
  const totalActiveLinks = Object.values(toolCounts).reduce((s, v) => s + v, 0);
  const byTool = tools.map(t => ({
    tool_name: t.tool_name,
    scope: t.scope,
    active_links: toolCounts[t.tool_name] || 0,
    share: totalActiveLinks ? +(((toolCounts[t.tool_name] || 0) / totalActiveLinks) * 100).toFixed(1) : 0,
    app_footprint: toolApps[t.tool_name] ? toolApps[t.tool_name].size : 0
  }));

  const watchlist = critViApps
    .slice()
    .sort((a, b) => {
      if (a.status_rank !== b.status_rank) return a.status_rank - b.status_rank;
      if (a.criticality !== b.criticality) return a.criticality === 'Critical' ? -1 : 1;
      return a.coverage_score - b.coverage_score;
    })
    .slice(0, 12);

  const liveTrend = {
    period: '2026-12 (Live)',
    total_apps: total,
    blind: statusCounts['Blind'],
    partial: statusCounts['Partial (<O-0)'],
    o0: statusCounts['O-0'],
    o1: statusCounts['O-1'],
    o2: statusCounts['O-2'],
    o3: statusCounts['O-3'],
    sla_rate: kpis.sla_compliance_rate,
    avg_score: kpis.avg_coverage_score
  };

  res.json({
    kpis,
    status_distribution: Object.entries(statusCounts).map(([status, count]) => ({
      status,
      count,
      share: total ? +(count / total * 100).toFixed(1) : 0
    })),
    by_domain: byDomain,
    by_criticality: byCriticality,
    by_owner: byOwner,
    by_component: byComponent,
    by_tool: byTool,
    multi_tool_apps_count: apps.filter(a => a.tool_count >= 3).length,
    watchlist,
    trends: [...pastTrends, liveTrend],
    policies,
    tool_urls: tools
  });
}));

// ============================================================
// 2. Applications CRUD (Read: All, Mutate: Admin Only)
// ============================================================
app.get('/api/apps', requireAuth, asyncHandler(async (req, res) => {
  res.json(await getAllEnrichedApps());
}));

app.post('/api/apps', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const appId = String(b.app_id || '').trim();
  if (!appId) return res.status(400).json({ error: 'App ID wajib diisi.' });

  const existing = await db.get('SELECT app_id FROM applications WHERE app_id = ?', [appId]);
  if (existing) {
    return res.status(409).json({ error: `App ID "${appId}" sudah terdaftar.` });
  }

  const toolsJson = JSON.stringify({ ...DEFAULT_TOOLS, ...(b.tools || {}) });
  await db.run(
    `INSERT INTO applications (app_id, domain, criticality, owner, server, db, network, uptime, metrics, event, log, trace, biz, rum, tools_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      appId, b.domain || 'Supporting', b.criticality || 'Necessary', b.owner || 'Tim SRE',
      b.server ? 1 : 0, b.db ? 1 : 0, b.network ? 1 : 0, b.uptime ? 1 : 0,
      b.metrics ? 1 : 0, b.event ? 1 : 0, b.log ? 1 : 0, b.trace ? 1 : 0,
      b.biz ? 1 : 0, b.rum ? 1 : 0, toolsJson
    ]
  );

  await logAudit(db, req.user, 'CREATE_APP', appId, `Domain=${b.domain || 'Supporting'}, Criticality=${b.criticality || 'Necessary'}`);
  const created = (await getAllEnrichedApps()).find(a => a.app_id === appId);
  res.status(201).json(created);
}));

app.put('/api/apps/:appId', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const { appId } = req.params;
  const existing = await db.get('SELECT * FROM applications WHERE app_id = ?', [appId]);
  if (!existing) return res.status(404).json({ error: 'Aplikasi tidak ditemukan.' });

  const b = req.body || {};
  let existingTools = {};
  try { existingTools = JSON.parse(existing.tools_json || '{}'); } catch (_) { existingTools = {}; }
  const toolsObj = b.tools ? { ...DEFAULT_TOOLS, ...existingTools, ...b.tools } : existingTools;

  await db.run(
    `UPDATE applications SET
      domain = ?, criticality = ?, owner = ?,
      server = ?, db = ?, network = ?, uptime = ?,
      metrics = ?, event = ?, log = ?, trace = ?,
      biz = ?, rum = ?, tools_json = ?, updated_at = CURRENT_TIMESTAMP
    WHERE app_id = ?`,
    [
      b.domain ?? existing.domain,
      b.criticality ?? existing.criticality,
      b.owner ?? existing.owner,
      b.server !== undefined ? (b.server ? 1 : 0) : Number(existing.server),
      b.db !== undefined ? (b.db ? 1 : 0) : Number(existing.db),
      b.network !== undefined ? (b.network ? 1 : 0) : Number(existing.network),
      b.uptime !== undefined ? (b.uptime ? 1 : 0) : Number(existing.uptime),
      b.metrics !== undefined ? (b.metrics ? 1 : 0) : Number(existing.metrics),
      b.event !== undefined ? (b.event ? 1 : 0) : Number(existing.event),
      b.log !== undefined ? (b.log ? 1 : 0) : Number(existing.log),
      b.trace !== undefined ? (b.trace ? 1 : 0) : Number(existing.trace),
      b.biz !== undefined ? (b.biz ? 1 : 0) : Number(existing.biz),
      b.rum !== undefined ? (b.rum ? 1 : 0) : Number(existing.rum),
      JSON.stringify(toolsObj),
      appId
    ]
  );

  const changedKeys = Object.keys(b).join(', ');
  await logAudit(db, req.user, 'UPDATE_APP', appId, `Updated fields: ${changedKeys}`);
  const updated = (await getAllEnrichedApps()).find(a => a.app_id === appId);
  res.json(updated);
}));

app.delete('/api/apps/:appId', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const { appId } = req.params;
  const existing = await db.get('SELECT app_id FROM applications WHERE app_id = ?', [appId]);
  if (!existing) return res.status(404).json({ error: 'Aplikasi tidak ditemukan.' });

  await db.batch([
    { sql: 'DELETE FROM onboarding_items WHERE app_id = ?', args: [appId] },
    { sql: 'DELETE FROM applications WHERE app_id = ?', args: [appId] }
  ]);
  await logAudit(db, req.user, 'DELETE_APP', appId, 'Menghapus aplikasi dan item onboarding terkait');
  res.json({ ok: true });
}));

app.post('/api/apps/bulk-delete', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const appIds = Array.isArray(req.body?.app_ids) ? req.body.app_ids.filter(Boolean) : [];
  if (appIds.length === 0) return res.status(400).json({ error: 'Pilih minimal satu App ID.' });

  const stmts = [];
  for (const id of appIds) {
    stmts.push({ sql: 'DELETE FROM onboarding_items WHERE app_id = ?', args: [id] });
    stmts.push({ sql: 'DELETE FROM applications WHERE app_id = ?', args: [id] });
  }
  await db.batch(stmts);

  await logAudit(db, req.user, 'BULK_DELETE_APP', `${appIds.length} apps`, appIds.slice(0, 10).join(', '));
  res.json({ ok: true, deleted: appIds.length });
}));

app.post('/api/apps/bulk-update', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const appIds = Array.isArray(req.body?.app_ids) ? req.body.app_ids.filter(Boolean) : [];
  const patch = req.body?.patch || {};
  if (appIds.length === 0) return res.status(400).json({ error: 'Pilih minimal satu App ID.' });

  const allowedMeta = ['domain', 'criticality', 'owner'];
  const allowedComps = COMPONENTS.map(c => c.key);
  const setClauses = [];
  const params = [];

  for (const field of allowedMeta) {
    if (patch[field] !== undefined && String(patch[field]).trim() !== '') {
      setClauses.push(`${field} = ?`);
      params.push(String(patch[field]).trim());
    }
  }
  for (const comp of allowedComps) {
    if (patch[comp] === 0 || patch[comp] === 1 || typeof patch[comp] === 'boolean') {
      setClauses.push(`${comp} = ?`);
      params.push(patch[comp] ? 1 : 0);
    }
  }

  if (setClauses.length === 0) {
    return res.status(400).json({ error: 'Tidak ada perubahan yang dipilih.' });
  }

  setClauses.push('updated_at = CURRENT_TIMESTAMP');
  const sql = `UPDATE applications SET ${setClauses.join(', ')} WHERE app_id = ?`;

  await db.batch(appIds.map(id => ({ sql, args: [...params, id] })));

  await logAudit(db, req.user, 'BULK_UPDATE_APP', `${appIds.length} apps`, JSON.stringify(patch));
  res.json({ ok: true, updated: appIds.length });
}));

// ============================================================
// 3. Onboarding Tracker CRUD (Read: All, Mutate: Admin Only)
// ============================================================
app.get('/api/onboarding', requireAuth, asyncHandler(async (req, res) => {
  const [apps, rows] = await Promise.all([
    getAllEnrichedApps(),
    db.all('SELECT * FROM onboarding_items ORDER BY item_id ASC')
  ]);
  const appMap = Object.fromEntries(apps.map(a => [a.app_id, a]));
  res.json(rows.map(r => enrichOnboarding(r, appMap)));
}));

app.post('/api/onboarding', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const appId = String(b.app_id || '').trim();
  if (!appId || !b.target_level || !b.target_date) {
    return res.status(400).json({ error: 'App ID, Target Level, dan Due Date wajib diisi.' });
  }

  const appExists = await db.get('SELECT app_id FROM applications WHERE app_id = ?', [appId]);
  if (!appExists) {
    return res.status(404).json({ error: `Aplikasi "${appId}" tidak ditemukan.` });
  }

  let itemId = String(b.item_id || '').trim();
  if (!itemId) {
    const rows = await db.all('SELECT item_id FROM onboarding_items');
    const maxNum = rows.reduce((max, r) => {
      const m = /^OB-(\d+)$/i.exec(r.item_id);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 0);
    itemId = `OB-${String(maxNum + 1).padStart(3, '0')}`;
  }

  const dup = await db.get('SELECT item_id FROM onboarding_items WHERE item_id = ?', [itemId]);
  if (dup) return res.status(409).json({ error: `Item ID "${itemId}" sudah ada.` });

  await db.run(
    `INSERT INTO onboarding_items (item_id, app_id, target_level, gap_components, target_date, status)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [itemId, appId, b.target_level, b.gap_components || '-', b.target_date, b.status || 'Backlog']
  );

  await logAudit(db, req.user, 'CREATE_ONBOARDING', itemId, `App=${appId}, Target=${b.target_level}`);
  res.status(201).json({ ok: true, item_id: itemId });
}));

app.put('/api/onboarding/:itemId', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const { itemId } = req.params;
  const existing = await db.get('SELECT * FROM onboarding_items WHERE item_id = ?', [itemId]);
  if (!existing) return res.status(404).json({ error: 'Item onboarding tidak ditemukan.' });

  const b = req.body || {};
  const nextAppId = b.app_id ?? existing.app_id;
  if (nextAppId !== existing.app_id) {
    const appExists = await db.get('SELECT app_id FROM applications WHERE app_id = ?', [nextAppId]);
    if (!appExists) return res.status(404).json({ error: `Aplikasi "${nextAppId}" tidak ditemukan.` });
  }

  await db.run(
    `UPDATE onboarding_items SET app_id = ?, target_level = ?, gap_components = ?, target_date = ?, status = ?
     WHERE item_id = ?`,
    [
      nextAppId,
      b.target_level ?? existing.target_level,
      b.gap_components ?? existing.gap_components,
      b.target_date ?? existing.target_date,
      b.status ?? existing.status,
      itemId
    ]
  );

  await logAudit(db, req.user, 'UPDATE_ONBOARDING', itemId, `Status=${b.status ?? existing.status}`);
  res.json({ ok: true });
}));

app.delete('/api/onboarding/:itemId', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const { itemId } = req.params;
  const existing = await db.get('SELECT item_id FROM onboarding_items WHERE item_id = ?', [itemId]);
  if (!existing) return res.status(404).json({ error: 'Item onboarding tidak ditemukan.' });

  await db.run('DELETE FROM onboarding_items WHERE item_id = ?', [itemId]);
  await logAudit(db, req.user, 'DELETE_ONBOARDING', itemId, 'Menghapus task onboarding');
  res.json({ ok: true });
}));

// ============================================================
// 4. Policy SLA & Tool Base URL Settings (Admin Only)
// ============================================================
app.put('/api/policies', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const { policies, tool_urls } = req.body || {};
  const stmts = [];
  if (Array.isArray(policies)) {
    policies.forEach(p => {
      stmts.push({
        sql: 'UPDATE sla_policies SET required_level = ?, rationale = ? WHERE criticality = ?',
        args: [p.required_level, p.rationale ?? '', p.criticality]
      });
    });
  }
  if (Array.isArray(tool_urls)) {
    tool_urls.forEach(t => {
      stmts.push({
        sql: 'UPDATE tool_urls SET base_url = ?, scope = ? WHERE tool_name = ?',
        args: [t.base_url, t.scope ?? '', t.tool_name]
      });
    });
  }
  await db.batch(stmts);
  await logAudit(db, req.user, 'UPDATE_POLICY', 'SLA & Tool URLs', 'Memperbarui konfigurasi Policy SLA dan Base URL');
  res.json({ ok: true });
}));

// ============================================================
// 5. Excel Import (Admin Only) & Export (All Authenticated Users)
// ============================================================
app.post('/api/excel/import', requireAuth, requireAdmin, upload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Tidak ada file Excel yang diunggah.' });
  const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
  const sheetName = wb.SheetNames.includes('Data Input (Apps)') ? 'Data Input (Apps)' : wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { range: 3, defval: '' });

  const sql = `
    INSERT INTO applications (app_id, domain, criticality, owner, server, db, network, uptime, metrics, event, log, trace, biz, rum)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(app_id) DO UPDATE SET
      domain=excluded.domain, criticality=excluded.criticality, owner=excluded.owner,
      server=excluded.server, db=excluded.db, network=excluded.network, uptime=excluded.uptime,
      metrics=excluded.metrics, event=excluded.event, log=excluded.log, trace=excluded.trace,
      biz=excluded.biz, rum=excluded.rum, updated_at=CURRENT_TIMESTAMP
  `;

  const stmts = [];
  for (const r of rows) {
    const appId = String(r['App ID'] || '').trim();
    if (!appId) continue;
    stmts.push({
      sql,
      args: [
        appId,
        String(r['Domain'] || 'Supporting').trim(),
        String(r['Criticality'] || 'Necessary').trim(),
        String(r['Owner / PIC'] || 'Tim SRE').trim(),
        Number(r['Server']) === 1 ? 1 : 0,
        Number(r['DB']) === 1 ? 1 : 0,
        Number(r['Network']) === 1 ? 1 : 0,
        Number(r['Uptime']) === 1 ? 1 : 0,
        Number(r['Metrics']) === 1 ? 1 : 0,
        Number(r['Event']) === 1 ? 1 : 0,
        Number(r['Log']) === 1 ? 1 : 0,
        Number(r['Trace']) === 1 ? 1 : 0,
        Number(r['Biz']) === 1 ? 1 : 0,
        Number(r['RUM']) === 1 ? 1 : 0
      ]
    });
  }

  await db.batch(stmts);
  await logAudit(db, req.user, 'IMPORT_EXCEL', req.file.originalname || 'upload.xlsx', `Imported/Updated ${stmts.length} apps`);
  res.json({ ok: true, imported: stmts.length });
}));

app.get('/api/excel/export', requireAuth, asyncHandler(async (req, res) => {
  const apps = await getAllEnrichedApps();
  const data = apps.map(a => ({
    'App ID': a.app_id,
    'Domain': a.domain,
    'Criticality': a.criticality,
    'Owner / PIC': a.owner,
    'Server': a.server,
    'DB': a.db,
    'Network': a.network,
    'Uptime': a.uptime,
    'Metrics': a.metrics,
    'Event': a.event,
    'Log': a.log,
    'Trace': a.trace,
    'Biz': a.biz,
    'RUM': a.rum,
    'Coverage Score (%)': a.coverage_score,
    'Highest Status': a.status,
    'Policy Target': a.policy_target,
    'SLA Compliance': a.sla_compliance,
    'Active Tools': a.active_tools.join(', ')
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Input (Apps)');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Disposition', 'attachment; filename="Observability_Coverage_Export.xlsx"');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
}));

// ============================================================
// 6. ADMIN MANAGEMENT CONSOLE: USERS, AUDIT LOGS, BACKUP (Admin Only)
// ============================================================
app.get('/api/admin/users', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const rows = await db.all(
    'SELECT id, username, full_name, role, is_active, created_at FROM users ORDER BY id ASC'
  );
  res.json(rows.map(u => ({ ...u, id: Number(u.id), is_active: Number(u.is_active) })));
}));

app.post('/api/admin/users', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase();
  const fullName = String(req.body?.full_name || '').trim();
  const role = req.body?.role === 'admin' ? 'admin' : 'viewer';
  const password = String(req.body?.password || '');

  if (!username || !fullName || password.length < 6) {
    return res.status(400).json({ error: 'Username, nama lengkap, dan password (min. 6 karakter) wajib diisi.' });
  }
  if (!/^[a-z0-9._-]+$/.test(username)) {
    return res.status(400).json({ error: 'Username hanya boleh berisi huruf kecil, angka, titik, underscore, atau strip.' });
  }

  const dup = await db.get('SELECT id FROM users WHERE username = ?', [username]);
  if (dup) return res.status(409).json({ error: `Username "${username}" sudah digunakan.` });

  const info = await db.run(
    `INSERT INTO users (username, full_name, role, password_hash, is_active) VALUES (?, ?, ?, ?, 1)`,
    [username, fullName, role, hashPassword(password)]
  );

  await logAudit(db, req.user, 'CREATE_USER', username, `Role=${role}, Name=${fullName}`);
  const created = await db.get(
    'SELECT id, username, full_name, role, is_active, created_at FROM users WHERE id = ?',
    [info.lastInsertRowid]
  );
  res.status(201).json({ ...created, id: Number(created.id), is_active: Number(created.is_active) });
}));

app.put('/api/admin/users/:id', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.get('SELECT * FROM users WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'User tidak ditemukan.' });

  const b = req.body || {};
  const nextRole = b.role === 'admin' ? 'admin' : (b.role === 'viewer' ? 'viewer' : existing.role);
  const nextActive = b.is_active !== undefined ? (b.is_active ? 1 : 0) : Number(existing.is_active);
  const nextName = b.full_name !== undefined && String(b.full_name).trim() ? String(b.full_name).trim() : existing.full_name;

  if (Number(existing.id) === req.user.id && (nextRole !== 'admin' || nextActive !== 1)) {
    return res.status(400).json({ error: 'Tidak dapat menurunkan role atau menonaktifkan akun yang sedang Anda pakai.' });
  }

  if (existing.role === 'admin' && (nextRole !== 'admin' || nextActive !== 1)) {
    const row = await db.get(
      "SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin' AND is_active = 1 AND id != ?",
      [id]
    );
    if (Number(row?.cnt || 0) === 0) {
      return res.status(400).json({ error: 'Minimal harus ada satu akun Admin yang aktif.' });
    }
  }

  if (b.password && String(b.password).length > 0) {
    if (String(b.password).length < 6) {
      return res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
    }
    await db.run(
      'UPDATE users SET full_name = ?, role = ?, is_active = ?, password_hash = ? WHERE id = ?',
      [nextName, nextRole, nextActive, hashPassword(String(b.password)), id]
    );
  } else {
    await db.run(
      'UPDATE users SET full_name = ?, role = ?, is_active = ? WHERE id = ?',
      [nextName, nextRole, nextActive, id]
    );
  }

  await logAudit(db, req.user, 'UPDATE_USER', existing.username, `Role=${nextRole}, Active=${nextActive}${b.password ? ', PasswordReset=yes' : ''}`);
  const updated = await db.get(
    'SELECT id, username, full_name, role, is_active, created_at FROM users WHERE id = ?',
    [id]
  );
  res.json({ ...updated, id: Number(updated.id), is_active: Number(updated.is_active) });
}));

app.delete('/api/admin/users/:id', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.get('SELECT * FROM users WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'User tidak ditemukan.' });

  if (Number(existing.id) === req.user.id) {
    return res.status(400).json({ error: 'Tidak dapat menghapus akun yang sedang digunakan login.' });
  }
  if (existing.role === 'admin') {
    const row = await db.get(
      "SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin' AND is_active = 1 AND id != ?",
      [id]
    );
    if (Number(row?.cnt || 0) === 0) {
      return res.status(400).json({ error: 'Minimal harus tersisa satu Admin aktif.' });
    }
  }

  await db.run('DELETE FROM users WHERE id = ?', [id]);
  await logAudit(db, req.user, 'DELETE_USER', existing.username, `Role=${existing.role}`);
  res.json({ ok: true });
}));

app.get('/api/admin/audit-logs', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const logs = await db.all('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 200');
  res.json(logs.map(l => ({ ...l, id: Number(l.id) })));
}));

app.get('/api/admin/export-json', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const [apps, onboarding, slaPolicies, toolUrls, monthlyTrends] = await Promise.all([
    db.all('SELECT * FROM applications ORDER BY app_id ASC'),
    db.all('SELECT * FROM onboarding_items ORDER BY item_id ASC'),
    db.all('SELECT * FROM sla_policies'),
    db.all('SELECT * FROM tool_urls'),
    db.all('SELECT * FROM monthly_trends ORDER BY period ASC')
  ]);

  const snapshot = {
    exported_at: new Date().toISOString(),
    exported_by: req.user.username,
    apps: apps.map(a => ({
      ...a,
      tools: (() => { try { return JSON.parse(a.tools_json || '{}'); } catch (_) { return {}; } })()
    })),
    onboarding,
    sla_policies: slaPolicies,
    tool_urls: toolUrls,
    monthly_trends: monthlyTrends
  };

  await logAudit(db, req.user, 'EXPORT_JSON', 'observability_backup.json', `Exported ${snapshot.apps.length} apps`);
  res.setHeader('Content-Disposition', 'attachment; filename="observability_backup.json"');
  res.json(snapshot);
}));

app.use((err, req, res, next) => {
  console.error('[API ERROR]', err);
  res.status(500).json({ error: err.message || 'Internal Server Error' });
});

if (require.main === module) {
  db.ensureInitialized()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`[API] Observability Backend running on http://localhost:${PORT}`);
      });
    })
    .catch(err => {
      console.error('[DB INIT ERROR]', err);
      process.exit(1);
    });
}

module.exports = app;
