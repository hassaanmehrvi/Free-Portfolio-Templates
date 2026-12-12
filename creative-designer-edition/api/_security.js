const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const COOKIE_NAME = 'hassaan_creative_session';
const SESSION_TTL_SEC = 12 * 60 * 60;
const CHALLENGE_TTL_MS = 10 * 60 * 1000;
const LOCAL_AUTH_FILE = path.join(process.cwd(), '.admin-auth.json');

const attemptsByKey = new Map();
const usedChallenges = new Map();

function isVercel() {
  return Boolean(process.env.VERCEL);
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function sha256Equal(a, b) {
  const da = crypto.createHash('sha256').update(String(a)).digest();
  const db = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(da, db);
}

function verifyPassword(password, storedHashOrPlain) {
  if (!password || !storedHashOrPlain) return false;
  const raw = String(storedHashOrPlain);
  if (raw.startsWith('scrypt$')) {
    const parts = raw.split('$');
    if (parts.length !== 3) return false;
    const [, salt, hexHash] = parts;
    const expected = Buffer.from(hexHash, 'hex');
    const actual = crypto.scryptSync(String(password), salt, 64);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  }
  return sha256Equal(password, raw);
}

function ensureLocalAuthStore() {
  if (fs.existsSync(LOCAL_AUTH_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(LOCAL_AUTH_FILE, 'utf8'));
      if (data && data.email && data.passwordHash && data.sessionSecret) return data;
    } catch {}
  }
  const seeded = {
    email: (process.env.ADMIN_EMAIL || 'you@yourdomain.com').trim(),
    passwordHash: process.env.ADMIN_PASSWORD_HASH || hashPassword(process.env.ADMIN_PASSWORD || 'Hassaan@2026'),
    sessionSecret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  };
  fs.writeFileSync(LOCAL_AUTH_FILE, JSON.stringify(seeded, null, 2), 'utf8');
  return seeded;
}

function getAuthConfig() {
  if (isVercel()) {
    const email = (process.env.ADMIN_EMAIL || '').trim();
    const secret = (process.env.SESSION_SECRET || '').trim();
    const passwordHash = (process.env.ADMIN_PASSWORD_HASH || '').trim();
    const passwordPlain = (process.env.ADMIN_PASSWORD || '').trim();
    const configured = Boolean(email && secret && (passwordHash || passwordPlain));
    return {
      configured,
      isLocal: false,
      email,
      secret,
      passwordStore: passwordHash || passwordPlain,
      hasGitHubSync: Boolean(process.env.GITHUB_TOKEN),
      hasVercelEnvSync: Boolean(process.env.VERCEL_TOKEN && process.env.VERCEL_PROJECT_ID),
    };
  }

  const local = ensureLocalAuthStore();
  const envEmail = (process.env.ADMIN_EMAIL || '').trim();
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  const envStore = (process.env.ADMIN_PASSWORD_HASH || process.env.ADMIN_PASSWORD || '').trim();
  return {
    configured: true,
    isLocal: true,
    email: envEmail || local.email,
    secret: envSecret || local.sessionSecret,
    passwordStore: envStore || local.passwordHash,
    hasGitHubSync: Boolean(process.env.GITHUB_TOKEN),
    hasVercelEnvSync: true,
  };
}

function saveLocalPasswordHash(newHash) {
  const current = ensureLocalAuthStore();
  current.passwordHash = newHash;
  current.updatedAt = new Date().toISOString();
  fs.writeFileSync(LOCAL_AUTH_FILE, JSON.stringify(current, null, 2), 'utf8');
}

function signPayload(payloadObj, secret) {
  const b64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(b64).digest('base64url');
  return `${b64}.${sig}`;
}

function verifySignedToken(token, secret) {
  if (!token || typeof token !== 'string' || !secret) return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const b64 = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto.createHmac('sha256', secret).update(b64).digest('base64url');
  if (!sha256Equal(sig, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
    if (payload.exp && Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function issueChallenge(secret) {
  const a = crypto.randomInt(2, 13);
  const b = crypto.randomInt(2, 10);
  const useSub = a > b && crypto.randomInt(0, 2) === 1;
  const answer = useSub ? a - b : a + b;
  const question = useSub ? `${a} − ${b}` : `${a} + ${b}`;
  const nonce = crypto.randomBytes(8).toString('hex');
  const token = signPayload(
    { ans: String(answer), nonce, exp: Date.now() + CHALLENGE_TTL_MS },
    secret
  );
  return { question, token };
}

function consumeChallenge(token, userAnswer, secret) {
  const now = Date.now();
  for (const [k, exp] of usedChallenges.entries()) {
    if (exp < now) usedChallenges.delete(k);
  }
  const payload = verifySignedToken(token, secret);
  if (!payload || !payload.nonce) return false;
  if (usedChallenges.has(payload.nonce)) return false;
  usedChallenges.set(payload.nonce, payload.exp);
  return String(userAnswer || '').trim() === String(payload.ans);
}

function parseCookies(req) {
  const raw = req.headers.cookie || '';
  const out = {};
  raw.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
  });
  return out;
}

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(key) {
  const now = Date.now();
  const rec = attemptsByKey.get(key);
  if (!rec) return { allowed: true, retryAfterSec: 0 };
  if (rec.lockUntil && rec.lockUntil > now) {
    return { allowed: false, retryAfterSec: Math.ceil((rec.lockUntil - now) / 1000) };
  }
  if (now - rec.firstAt > 15 * 60 * 1000) {
    attemptsByKey.delete(key);
    return { allowed: true, retryAfterSec: 0 };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function recordFailure(key) {
  const now = Date.now();
  const prev = attemptsByKey.get(key);
  const rec = prev && now - prev.firstAt <= 15 * 60 * 1000
    ? { ...prev, count: prev.count + 1 }
    : { count: 1, firstAt: now, lockUntil: 0 };

  if (rec.count >= 5) {
    const exponent = Math.min(rec.count - 5, 3);
    const lockMs = 60 * 1000 * Math.pow(3, exponent); // 60s -> 180s -> 540s -> 1620s
    rec.lockUntil = now + lockMs;
  }
  attemptsByKey.set(key, rec);
  return rec;
}

function clearFailures(key) {
  attemptsByKey.delete(key);
}

function getSession(req, cfg) {
  if (!cfg.configured) return null;
  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  const payload = verifySignedToken(token, cfg.secret);
  if (!payload || !payload.email) return null;
  if (payload.fp && payload.fp !== crypto.createHash('sha256').update(cfg.passwordStore).digest('hex').slice(0, 12)) {
    return null;
  }
  return payload;
}

function buildSessionCookie(email, cfg, req, clear = false) {
  const isHttps = req.headers['x-forwarded-proto'] === 'https' || isVercel();
  const baseAttrs = `Path=/; HttpOnly; SameSite=Strict${isHttps ? '; Secure' : ''}`;
  if (clear) {
    return `${COOKIE_NAME}=; Max-Age=0; ${baseAttrs}`;
  }
  const fp = crypto.createHash('sha256').update(cfg.passwordStore).digest('hex').slice(0, 12);
  const token = signPayload(
    { email, fp, iat: Date.now(), exp: Date.now() + SESSION_TTL_SEC * 1000 },
    cfg.secret
  );
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Max-Age=${SESSION_TTL_SEC}; ${baseAttrs}`;
}

function isSameOrigin(req) {
  const host = (req.headers.host || '').toLowerCase();
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host.toLowerCase() === host;
  } catch {
    return false;
  }
}

function sendJson(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, max-age=0',
    'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet',
    ...extraHeaders,
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req, maxBytes = 6 * 1024 * 1024) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

module.exports = {
  hashPassword,
  verifyPassword,
  sha256Equal,
  getAuthConfig,
  saveLocalPasswordHash,
  issueChallenge,
  consumeChallenge,
  getClientIp,
  checkRateLimit,
  recordFailure,
  clearFailures,
  getSession,
  buildSessionCookie,
  isSameOrigin,
  sendJson,
  readJsonBody,
  sleep,
};
