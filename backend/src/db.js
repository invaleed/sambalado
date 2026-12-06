const path = require('path');
const fs = require('fs');
const { hashPassword } = require('./auth');

let clientInstance = null;
let initPromise = null;

function getClient() {
  if (clientInstance) return clientInstance;

  const tursoUrl = (process.env.TURSO_DATABASE_URL || '').trim();
  const tursoToken = (process.env.TURSO_AUTH_TOKEN || '').trim();

  if (tursoUrl) {
    // Pure JS/HTTP client for Turso Cloud (ideal for Vercel Serverless Functions)
    const { createClient } = require('@libsql/client/web');
    clientInstance = createClient({
      url: tursoUrl,
      authToken: tursoToken || undefined
    });
    return clientInstance;
  }

  // Local / Docker SQLite file mode
  const dataDir = path.join(__dirname, '..', 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dbPath = path.join(dataDir, 'observability.db');
  const { createClient } = require('@libsql/client');
  clientInstance = createClient({
    url: `file:${dbPath}`
  });
  return clientInstance;
}

function normalizeRow(row) {
  if (!row) return null;
  return { ...row };
}

async function all(sql, args = []) {
  const client = getClient();
  const res = await client.execute({ sql, args });
  return (res.rows || []).map(normalizeRow);
}

async function get(sql, args = []) {
  const rows = await all(sql, args);
  return rows.length > 0 ? rows[0] : null;
}

async function run(sql, args = []) {
  const client = getClient();
  const res = await client.execute({ sql, args });
  return {
    changes: Number(res.rowsAffected || 0),
    lastInsertRowid: res.lastInsertRowid !== undefined ? Number(res.lastInsertRowid) : null
  };
}

async function batch(statements) {
  if (!statements || statements.length === 0) return [];
  const client = getClient();
  return client.batch(statements, 'write');
}

async function transaction(fn) {
  const client = getClient();
  const tx = await client.transaction('write');
  const txApi = {
    all: async (sql, args = []) => {
      const res = await tx.execute({ sql, args });
      return (res.rows || []).map(normalizeRow);
    },
    get: async (sql, args = []) => {
      const res = await tx.execute({ sql, args });
      return res.rows && res.rows.length > 0 ? normalizeRow(res.rows[0]) : null;
    },
    run: async (sql, args = []) => {
      const res = await tx.execute({ sql, args });
      return {
        changes: Number(res.rowsAffected || 0),
        lastInsertRowid: res.lastInsertRowid !== undefined ? Number(res.lastInsertRowid) : null
      };
    }
  };

  try {
    const result = await fn(txApi);
    await tx.commit();
    return result;
  } catch (err) {
    try {
      await tx.rollback();
    } catch (_) {}
    throw err;
  } finally {
    tx.close();
  }
}

async function createTables() {
  const statements = [
    `PRAGMA foreign_keys = ON`,
    `CREATE TABLE IF NOT EXISTS applications (
      app_id TEXT PRIMARY KEY,
      domain TEXT NOT NULL,
      criticality TEXT NOT NULL,
      owner TEXT NOT NULL,
      server INTEGER NOT NULL DEFAULT 0 CHECK (server IN (0, 1)),
      db INTEGER NOT NULL DEFAULT 0 CHECK (db IN (0, 1)),
      network INTEGER NOT NULL DEFAULT 0 CHECK (network IN (0, 1)),
      uptime INTEGER NOT NULL DEFAULT 0 CHECK (uptime IN (0, 1)),
      metrics INTEGER NOT NULL DEFAULT 0 CHECK (metrics IN (0, 1)),
      event INTEGER NOT NULL DEFAULT 0 CHECK (event IN (0, 1)),
      log INTEGER NOT NULL DEFAULT 0 CHECK (log IN (0, 1)),
      trace INTEGER NOT NULL DEFAULT 0 CHECK (trace IN (0, 1)),
      biz INTEGER NOT NULL DEFAULT 0 CHECK (biz IN (0, 1)),
      rum INTEGER NOT NULL DEFAULT 0 CHECK (rum IN (0, 1)),
      tools_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS onboarding_items (
      item_id TEXT PRIMARY KEY,
      app_id TEXT NOT NULL,
      target_level TEXT NOT NULL,
      gap_components TEXT NOT NULL,
      target_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Backlog',
      FOREIGN KEY (app_id) REFERENCES applications(app_id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS sla_policies (
      criticality TEXT PRIMARY KEY,
      required_level TEXT NOT NULL,
      rationale TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS tool_urls (
      tool_name TEXT PRIMARY KEY,
      base_url TEXT NOT NULL,
      scope TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS monthly_trends (
      period TEXT PRIMARY KEY,
      total_apps INTEGER,
      blind INTEGER,
      partial INTEGER,
      o0 INTEGER,
      o1 INTEGER,
      o2 INTEGER,
      o3 INTEGER,
      sla_rate REAL,
      avg_score REAL
    )`,
    `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin', 'viewer')),
      password_hash TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL,
      role TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT,
      details TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`
  ];

  await batch(statements.map(sql => ({ sql, args: [] })));
}

async function seedIfEmpty() {
  const row = await get('SELECT COUNT(*) AS cnt FROM applications');
  if (row && Number(row.cnt) > 0) return;

  const seedFile = path.join(__dirname, '..', 'data', 'seed_data.json');
  const raw = JSON.parse(fs.readFileSync(seedFile, 'utf-8'));

  const stmts = [];

  for (const a of raw.apps) {
    stmts.push({
      sql: `INSERT OR IGNORE INTO applications (
        app_id, domain, criticality, owner,
        server, db, network, uptime, metrics, event, log, trace, biz, rum, tools_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        a.app_id, a.domain, a.criticality, a.owner,
        a.server, a.db, a.network, a.uptime, a.metrics,
        a.event, a.log, a.trace, a.biz, a.rum,
        JSON.stringify(a.tools || {})
      ]
    });
  }

  for (const ob of raw.onboarding) {
    stmts.push({
      sql: `INSERT OR IGNORE INTO onboarding_items (item_id, app_id, target_level, gap_components, target_date, status)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [ob.item_id, ob.app_id, ob.target_level, ob.gap_components, ob.target_date, ob.status]
    });
  }

  for (const p of raw.sla_policies) {
    stmts.push({
      sql: `INSERT OR IGNORE INTO sla_policies (criticality, required_level, rationale)
            VALUES (?, ?, ?)`,
      args: [p.criticality, p.required_level, p.rationale || '']
    });
  }

  for (const t of raw.tool_urls) {
    stmts.push({
      sql: `INSERT OR IGNORE INTO tool_urls (tool_name, base_url, scope)
            VALUES (?, ?, ?)`,
      args: [t.tool_name, t.base_url, t.scope || '']
    });
  }

  for (const tr of raw.monthly_trends) {
    stmts.push({
      sql: `INSERT OR IGNORE INTO monthly_trends (period, total_apps, blind, partial, o0, o1, o2, o3, sla_rate, avg_score)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [tr.period, tr.total_apps, tr.blind, tr.partial, tr.o0, tr.o1, tr.o2, tr.o3, tr.sla_rate, tr.avg_score]
    });
  }

  await batch(stmts);
  console.log('[DB] Seeded initial observability dataset.');
}

async function ensureDefaultUsers() {
  const row = await get('SELECT COUNT(*) AS cnt FROM users');
  if (row && Number(row.cnt) > 0) return;

  await batch([
    {
      sql: `INSERT OR IGNORE INTO users (username, full_name, role, password_hash, is_active) VALUES (?, ?, ?, ?, 1)`,
      args: ['admin', 'Administrator', 'admin', hashPassword('admin123')]
    },
    {
      sql: `INSERT OR IGNORE INTO users (username, full_name, role, password_hash, is_active) VALUES (?, ?, ?, ?, 1)`,
      args: ['viewer', 'Non-Admin Viewer', 'viewer', hashPassword('viewer123')]
    }
  ]);
  console.log('[DB] Seeded default users (admin & viewer).');
}

async function ensureInitialized() {
  if (!initPromise) {
    initPromise = (async () => {
      await createTables();
      await seedIfEmpty();
      await ensureDefaultUsers();
    })().catch(err => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

module.exports = {
  all,
  get,
  run,
  batch,
  transaction,
  ensureInitialized
};
