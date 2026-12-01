import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { one, run, token } from './db.js';

const COOKIE = 'diday_sid';
const DAYS = 14;

export function hashPassword(pw) {
  const salt = randomBytes(16);
  const hash = scryptSync(pw, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export function checkPassword(pw, stored) {
  const [, saltHex, hashHex] = String(stored).split('$');
  if (!saltHex || !hashHex) return false;
  const hash = scryptSync(pw, Buffer.from(saltHex, 'hex'), 64);
  return timingSafeEqual(hash, Buffer.from(hashHex, 'hex'));
}

function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map((p) => p.trim().split('=')).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
}

function setCookie(res, value, maxAgeSec) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure}`);
}

export function startSession(res, { userId = null, usherWeddingId = null }) {
  const id = token(24);
  const expires = new Date(Date.now() + DAYS * 864e5).toISOString();
  run('INSERT INTO sessions (id, user_id, usher_wedding_id, expires_at) VALUES (?, ?, ?, ?)', id, userId, usherWeddingId, expires);
  setCookie(res, id, DAYS * 86400);
}

export function endSession(req, res) {
  const sid = parseCookies(req.headers.cookie)[COOKIE];
  if (sid) run('DELETE FROM sessions WHERE id = ?', sid);
  setCookie(res, '', 0);
}

/** Attaches req.user (admin/couple) or req.usherWeddingId (usher) when a valid session exists. */
export function loadSession(req, _res, next) {
  const sid = parseCookies(req.headers.cookie)[COOKIE];
  if (sid) {
    const s = one('SELECT * FROM sessions WHERE id = ? AND expires_at > ?', sid, new Date().toISOString());
    if (s) {
      if (s.user_id) req.user = one('SELECT id, email, name, role, wedding_id FROM users WHERE id = ?', s.user_id);
      if (s.usher_wedding_id) req.usherWeddingId = s.usher_wedding_id;
    }
  }
  next();
}

export const requireAdmin = (req, res, next) => (req.user?.role === 'admin' ? next() : res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`));
export const requireCouple = (req, res, next) => (req.user?.role === 'couple' ? next() : res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`));

/** Rejects cross-site form posts (cookies are SameSite=Lax, this is a second lock). */
export function sameOrigin(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  const origin = req.headers.origin;
  if (origin && new URL(origin).host !== req.headers.host) return res.status(403).send('Cross-site request blocked.');
  next();
}

export function cleanupSessions() {
  run('DELETE FROM sessions WHERE expires_at < ?', new Date().toISOString());
}

/** Tiny in-memory rate limiter for public endpoints (RSVP, wishes, logins). */
const hits = new Map();
export function limit(key, max, windowMs) {
  const now = Date.now();
  const h = (hits.get(key) || []).filter((t) => now - t < windowMs);
  h.push(now);
  hits.set(key, h);
  return h.length <= max;
}

export { token };
