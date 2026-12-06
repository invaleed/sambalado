const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SECRET_FILE = path.join(__dirname, '..', 'data', '.auth_secret');
let cachedSecret = null;

function getSecret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (cachedSecret) return cachedSecret;

  if (process.env.VERCEL) {
    console.warn('[AUTH] WARNING: AUTH_SECRET env var is not set on Vercel. Set AUTH_SECRET in Vercel Project Settings so tokens remain valid across serverless instances.');
  }

  try {
    if (fs.existsSync(SECRET_FILE)) {
      const existing = fs.readFileSync(SECRET_FILE, 'utf-8').trim();
      if (existing.length >= 32) {
        cachedSecret = existing;
        return cachedSecret;
      }
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_FILE, generated, { mode: 0o600 });
    cachedSecret = generated;
    return cachedSecret;
  } catch (_) {
    cachedSecret = crypto.randomBytes(32).toString('hex');
    return cachedSecret;
  }
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, originalHex] = storedHash.split(':');
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

function signToken(payload, ttlMs = 1000 * 60 * 60 * 24) {
  const body = {
    ...payload,
    exp: Date.now() + ttlMs
  };
  const encoded = Buffer.from(JSON.stringify(body)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8'));
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch (_) {
    return null;
  }
}

function createAuthMiddleware(db) {
  async function requireAuth(req, res, next) {
    try {
      const header = req.headers.authorization || '';
      const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
      const payload = verifyToken(token);
      if (!payload || !payload.uid) {
        return res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan login kembali.' });
      }

      const user = await db.get(
        'SELECT id, username, full_name, role, is_active FROM users WHERE id = ?',
        [payload.uid]
      );

      if (!user || Number(user.is_active) !== 1) {
        return res.status(401).json({ error: 'Akun tidak ditemukan atau telah dinonaktifkan.' });
      }

      req.user = {
        ...user,
        id: Number(user.id),
        is_active: Number(user.is_active)
      };
      next();
    } catch (err) {
      next(err);
    }
  }

  function requireAdmin(req, res, next) {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({
        error: 'Akses ditolak: fitur ini hanya dapat dijalankan oleh Admin.'
      });
    }
    next();
  }

  return { requireAuth, requireAdmin };
}

async function logAudit(db, user, action, target = '-', details = '') {
  try {
    await db.run(
      `INSERT INTO audit_logs (username, role, action, target, details) VALUES (?, ?, ?, ?, ?)`,
      [
        user?.username || 'system',
        user?.role || 'system',
        action,
        String(target || '-'),
        typeof details === 'string' ? details : JSON.stringify(details)
      ]
    );
  } catch (err) {
    console.error('[AUDIT] Failed to write audit log:', err.message);
  }
}

module.exports = {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  createAuthMiddleware,
  logAudit
};
