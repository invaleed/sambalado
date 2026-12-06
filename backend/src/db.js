const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const { hashPassword } = require('./auth');

const dbPath = path.join(__dirname, '..', 'data', 'observability.db');
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS applications (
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
  );

  CREATE TABLE IF NOT EXISTS onboarding_items (
    item_id TEXT PRIMARY KEY,
    app_id TEXT NOT NULL,
    target_level TEXT NOT NULL,
    gap_components TEXT NOT NULL,
    target_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Backlog',
    FOREIGN KEY (app_id) REFERENCES applications(app_id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS sla_policies (
    criticality TEXT PRIMARY KEY,
    required_level TEXT NOT NULL,
    rationale TEXT
  );

  CREATE TABLE IF NOT EXISTS tool_urls (
    tool_name TEXT PRIMARY KEY,
    base_url TEXT NOT NULL,
    scope TEXT
  );

  CREATE TABLE IF NOT EXISTS monthly_trends (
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
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin', 'viewer')),
    password_hash TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    role TEXT NOT NULL,
    action TEXT NOT NULL,
    target TEXT,
    details TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

function ensureDefaultUsers() {
  const count = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  if (count > 0) return;

  const insertUser = db.prepare(`
    INSERT INTO users (username, full_name, role, password_hash, is_active)
    VALUES (?, ?, ?, ?, 1)
  `);

  const tx = db.transaction(() => {
    insertUser.run('admin', 'Administrator', 'admin', hashPassword('admin123'));
    insertUser.run('viewer', 'Non-Admin Viewer', 'viewer', hashPassword('viewer123'));
  });
  tx();
  console.log('[DB] Seeded default users (admin & viewer).');
}

function seedIfEmpty() {
  const count = db.prepare('SELECT COUNT(*) AS cnt FROM applications').get().cnt;
  if (count > 0) return;

  const seedFile = path.join(__dirname, '..', 'data', 'seed_data.json');
  const raw = JSON.parse(fs.readFileSync(seedFile, 'utf-8'));

  const insertApp = db.prepare(`
    INSERT INTO applications (
      app_id, domain, criticality, owner,
      server, db, network, uptime, metrics, event, log, trace, biz, rum, tools_json
    ) VALUES (
      @app_id, @domain, @criticality, @owner,
      @server, @db, @network, @uptime, @metrics, @event, @log, @trace, @biz, @rum, @tools_json
    )
  `);

  const insertOb = db.prepare(`
    INSERT INTO onboarding_items (item_id, app_id, target_level, gap_components, target_date, status)
    VALUES (@item_id, @app_id, @target_level, @gap_components, @target_date, @status)
  `);

  const insertPolicy = db.prepare(`
    INSERT INTO sla_policies (criticality, required_level, rationale)
    VALUES (@criticality, @required_level, @rationale)
  `);

  const insertTool = db.prepare(`
    INSERT INTO tool_urls (tool_name, base_url, scope)
    VALUES (@tool_name, @base_url, @scope)
  `);

  const insertTrend = db.prepare(`
    INSERT INTO monthly_trends (period, total_apps, blind, partial, o0, o1, o2, o3, sla_rate, avg_score)
    VALUES (@period, @total_apps, @blind, @partial, @o0, @o1, @o2, @o3, @sla_rate, @avg_score)
  `);

  const tx = db.transaction(() => {
    for (const a of raw.apps) {
      insertApp.run({
        ...a,
        tools_json: JSON.stringify(a.tools || {})
      });
    }
    for (const ob of raw.onboarding) insertOb.run(ob);
    for (const p of raw.sla_policies) insertPolicy.run(p);
    for (const t of raw.tool_urls) insertTool.run(t);
    for (const tr of raw.monthly_trends) insertTrend.run(tr);
  });

  tx();
  console.log('[DB] Seeded 127 applications, SLA policies, tool URLs, and onboarding items.');
}

seedIfEmpty();
ensureDefaultUsers();

module.exports = db;
