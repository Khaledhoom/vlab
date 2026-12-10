// Shared building blocks of the site backend: crypto, passwords, TOTP, sessions, rate limits, audit chain, e-mail.
export const enc = new TextEncoder();
export const now = () => Date.now();
export const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
export const unhex = s => new Uint8Array((s.match(/../g) || []).map(h => parseInt(h, 16)));
export const rand = n => hex(crypto.getRandomValues(new Uint8Array(n)));
export const sha256 = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
export function same(a, b) {                 // constant-time string comparison
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
export const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);
export const normEmail = e => clean(e, 120).toLowerCase();
export const EMAIL_RE = /^[a-z0-9._%+-]{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,24}$/;
export const USER_RE = /^[a-z0-9][a-z0-9._-]{2,31}$/;          // user names: 3–32 of a–z 0–9 . _ -, not an e-mail
export const normUser = u => clean(u, 40).toLowerCase();
const PW_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';          // no 0/O, 1/l/I look-alikes
export function genPassword() {                                                    // 3 × 4 characters, ~70 bits, always letters + digits
  for (;;) { const b = crypto.getRandomValues(new Uint8Array(12)), s = [...b].map(x => PW_ABC[x % PW_ABC.length]).join('');
    if (/\d/.test(s) && /[A-Za-z]/.test(s)) return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`; }
}
export class HttpError { constructor(s, e, code) { this.s = s; this.e = e; this.code = code; } }
export const fail = (s, e, code) => { throw new HttpError(s, e, code); };

// ---------- passwords: PBKDF2-SHA256, chained stages (Workers allow at most 100,000 iterations per call) ----------
async function pbkdf2(keyBytes, salt, iter) {
  const k = await crypto.subtle.importKey('raw', keyBytes, 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256));
}
async function derive(pw, salt, stages, iter) {
  let key = enc.encode(pw), out;
  for (let i = 0; i < stages; i++) { out = await pbkdf2(key, salt, iter); key = out; }
  return hex(out);
}
export async function hashPw(env, pw) {
  const stages = +env.PW_STAGES || 6, iter = Math.min(+env.PW_ITER || 100000, 100000), salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2-sha256$${stages}x${iter}$${hex(salt)}$${await derive(pw, salt, stages, iter)}`;
}
export async function checkPw(env, stored, pw) {
  const m = /^pbkdf2-sha256\$(\d+)x(\d+)\$([0-9a-f]{32})\$([0-9a-f]{64})$/.exec(stored || '');
  if (!m) { await hashPw(env, pw); return false; }            // same work for unknown accounts: no timing hint
  return same(await derive(pw, unhex(m[3]), +m[1], +m[2]), m[4]);
}
const COMMON = ['password', 'password1', '1234567890', '12345678910', 'qwertyuiop', 'abc1234567', 'tvtc123456', 'p@ssw0rd123', '0123456789a'];
export function pwProblem(pw, username) {                      // → Arabic/English reason, or '' when acceptable
  if (typeof pw !== 'string' || pw.length < 10) return 'كلمة المرور 10 أحرف على الأقل — at least 10 characters';
  if (pw.length > 128) return 'كلمة المرور طويلة جدًا — too long';
  if (!/[A-Za-z؀-ۿ]/.test(pw) || !/\d/.test(pw)) return 'يجب أن تحتوي حروفًا وأرقامًا — letters and digits required';
  const local = String(username || '').split('@')[0];
  if (local && pw.toLowerCase().includes(local.toLowerCase())) return 'لا تستخدم اسم المستخدم في كلمة المرور — do not use your user name';
  if (COMMON.includes(pw.toLowerCase())) return 'كلمة المرور شائعة جدًا — too common';
  return '';
}

// ---------- TOTP (RFC 6238, SHA-1, 6 digits, 30 s) for the owners' two-step verification ----------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function b32(bytes) { let bits = '', out = ''; for (const b of bytes) bits += b.toString(2).padStart(8, '0'); for (let i = 0; i + 5 <= bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)]; return out; }
function unb32(s) { let bits = ''; for (const c of s.replace(/=+$/, '').toUpperCase()) { const v = B32.indexOf(c); if (v < 0) return null; bits += v.toString(2).padStart(5, '0'); } const out = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return new Uint8Array(out); }
export async function totp(secret, step) {
  const key = await crypto.subtle.importKey('raw', unb32(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const msg = new Uint8Array(8); let x = step; for (let i = 7; i >= 0; i--) { msg[i] = x & 255; x = Math.floor(x / 256); }
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg)), o = h[19] & 15;
  return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, '0');
}
export async function totpCheck(env, uid, secret, code) {      // ±1 step; a code is accepted once
  if (!secret || !/^\d{6}$/.test(String(code || ''))) return false;
  const s0 = Math.floor(now() / 30000);
  for (const s of [s0, s0 - 1, s0 + 1]) if (same(await totp(secret, s), String(code))) {
    const k = `totp:${uid}:${s}`;
    if (await env.DB.prepare('SELECT 1 FROM rl WHERE k=?').bind(k).first()) return false;
    await env.DB.prepare('INSERT INTO rl (k, n, reset_at) VALUES (?, 1, ?)').bind(k, now() + 120000).run();
    return true;
  }
  return false;
}

// ---------- settings, rate limits ----------
export async function settings(env) {
  const { results } = await env.DB.prepare('SELECT key, value FROM settings').all();
  return Object.fromEntries(results.map(r => [r.key, r.value]));
}
export async function limited(env, key, max, windowMs) {        // counts one hit in a single statement; true when over the limit
  const t = now(), r = await env.DB.prepare(`INSERT INTO rl (k, n, reset_at) VALUES (?, 1, ?)
    ON CONFLICT(k) DO UPDATE SET n = CASE WHEN rl.reset_at < ? THEN 1 ELSE rl.n + 1 END, reset_at = CASE WHEN rl.reset_at < ? THEN excluded.reset_at ELSE rl.reset_at END
    RETURNING n`).bind(key, t + windowMs, t, t).first();
  return r.n > max;
}
export async function unhit(env, key) {                           // gives back an attempt that turned out to be valid
  await env.DB.prepare('UPDATE rl SET n = MAX(n - 1, 0) WHERE k=?').bind(key).run();
}

// ---------- sessions ----------
export const cookieName = env => env.DEV_HTTP === '1' ? 'vlab_s' : '__Host-vlab_s';
export function sessionCookie(env, value, maxAge) {
  return `${cookieName(env)}=${value}; Path=/; HttpOnly; SameSite=Strict${maxAge == null ? '' : `; Max-Age=${maxAge}`}${env.DEV_HTTP === '1' ? '' : '; Secure'}`;
}
export async function newSession(env, user, req, remember = false) {   // remembered: a 30-day cookie; otherwise it ends with the browser
  const token = rand(32), t = now(), keep = remember && !isManager(user);   // owners and admins keep the idle timeout always
  await env.DB.prepare('INSERT INTO sessions (id, user_id, created_at, last_seen, expires_at, ip, ua, remember) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(await sha256(token), user.id, t, t, t + (keep ? 30 : 7) * 864e5, ip(req), clean(req.headers.get('user-agent'), 200), keep ? 1 : 0).run();
  await env.DB.prepare('UPDATE users SET last_login=? WHERE id=?').bind(t, user.id).run();
  return { cookie: sessionCookie(env, token, keep ? 30 * 86400 : null), sid: await sha256(token) };
}
export async function session(env, req, st) {                   // → { user, sid } or null; enforces idle timeout
  const m = new RegExp(`(?:^|;\\s*)${cookieName(env).replace(/[$]/g, '\\$&')}=([0-9a-f]{64})`).exec(req.headers.get('cookie') || '');
  if (!m) return null;
  const sid = await sha256(m[1]), t = now();
  const r = await env.DB.prepare(`SELECT s.id sid, s.last_seen, s.expires_at, s.remember, u.id, u.username, u.email, u.email_pending, u.name, u.role, u.status, u.totp_on, u.must_change, u.terms_at
    FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id=? AND s.revoked=0`).bind(sid).first();
  if (!r || r.expires_at < t || r.status !== 'active') return null;
  if (t - r.last_seen > (r.remember ? 7 * 1440 : +st.idle_minutes || 60) * 60000) { await env.DB.prepare('UPDATE sessions SET revoked=1 WHERE id=?').bind(sid).run(); return null; }
  if (t - r.last_seen > 60000) await env.DB.prepare('UPDATE sessions SET last_seen=? WHERE id=?').bind(t, sid).run();
  return { sid, user: { id: r.id, username: r.username, email: r.email, email_pending: r.email_pending, name: r.name, role: r.role, totp_on: r.totp_on, must_change: r.must_change, terms_at: r.terms_at } };
}
export const revokeUser = (env, uid, exceptSid = '') => env.DB.prepare('UPDATE sessions SET revoked=1 WHERE user_id=? AND id<>? AND revoked=0').bind(uid, exceptSid).run();
export const isManager = u => !!u && (u.role === 'owner' || u.role === 'admin');
export const ACTIVE_WINDOW = 5 * 60e3;              // an open lab page talks to the server every minute
export async function activeUsers(env, exceptUid = 0) {  // distinct trainees/supervisors with a live session in the last 5 minutes
  const r = await env.DB.prepare(`SELECT COUNT(DISTINCT s.user_id) n FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.revoked=0 AND s.expires_at>? AND s.last_seen>? AND u.role IN ('trainee', 'supervisor') AND s.user_id<>?`).bind(now(), now() - ACTIVE_WINDOW, exceptUid).first();
  return r.n;
}
export const ip = req => clean(req.headers.get('cf-connecting-ip') || 'local', 64);

// ---------- one-time tokens ----------
export async function newToken(env, uid, kind, ttlMs) {
  const tok = rand(32);
  await env.DB.prepare('INSERT INTO tokens (hash, user_id, kind, expires_at) VALUES (?, ?, ?, ?)').bind(await sha256(tok), uid, kind, now() + ttlMs).run();
  return tok;
}
export async function useToken(env, tok, kind) {                // → user id, consuming the token; null when invalid/used/expired
  if (!/^[0-9a-f]{64}$/.test(String(tok || ''))) return null;
  const h = await sha256(tok), r = await env.DB.prepare('SELECT user_id, expires_at, used_at FROM tokens WHERE hash=? AND kind=?').bind(h, kind).first();
  if (!r || r.used_at || r.expires_at < now()) return null;
  const u = await env.DB.prepare('UPDATE tokens SET used_at=? WHERE hash=? AND used_at IS NULL').bind(now(), h).run();
  return u.meta.changes === 1 ? r.user_id : null;
}

// ---------- audit log: append-only, each row chained to the previous by SHA-256 ----------
const auditBody = r => JSON.stringify([r.t, r.user_id, r.actor, r.action, r.target, r.result, r.detail, r.ip, r.session]);
export async function audit(env, ctx, action, target, result, detail = '') {
  const row = { t: now(), user_id: ctx.user ? ctx.user.id : null, actor: ctx.user ? ctx.user.username : (ctx.actor || null), action, target: target == null ? null : String(target).slice(0, 200),
    result, detail: clean(detail, 500) || null, ip: ctx.ip || null, session: ctx.sid ? ctx.sid.slice(0, 12) : null };
  for (let tries = 0; ; tries++) {                               // "prev" is unique: two writers at the same moment cannot both
    const last = await env.DB.prepare('SELECT hash FROM audit ORDER BY id DESC LIMIT 1').first();   // link to one row; the loser retries
    const prev = last ? last.hash : 'genesis', hash = await sha256(prev + auditBody(row));
    try {
      await env.DB.prepare('INSERT INTO audit (t, user_id, actor, action, target, result, detail, ip, session, prev, hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(row.t, row.user_id, row.actor, action, row.target, result, row.detail, row.ip, row.session, prev, hash).run();
      return;
    } catch (e) {
      if (tries >= 49 || !/UNIQUE/i.test(String(e && e.message))) throw e;
      await new Promise(r => setTimeout(r, Math.random() * 8 * (tries + 1)));   // spread the writers out, then try again
    }
  }
}
export async function auditIntegrity(env) {                      // one unbroken chain: each row hashes correctly and links to the row before it
  const { results } = await env.DB.prepare('SELECT * FROM audit ORDER BY id').all();
  let prev = 'genesis'; const bad = [];
  for (const r of results) { if (r.prev !== prev || r.hash !== await sha256(r.prev + auditBody(r))) bad.push(r.id); prev = r.hash; }
  return { rows: results.length, ok: bad.length === 0, bad };
}

// ---------- e-mail (Resend) ----------
export const mailReady = env => !!(env.RESEND_API_KEY && env.MAIL_FROM);
export async function sendMail(env, to, subject, text) {
  if (!mailReady(env) || !to.length) return false;
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM, to, subject: clean(subject, 200), text }) }).catch(() => null);
  return !!(r && r.ok);
}
export const siteURL = (env, req) => (env.SITE_URL || new URL(req.url).origin).replace(/\/$/, '');

export const aiReady = env => !!(env.ANTHROPIC_API_KEY || (env.LLM_BASE_URL && env.LLM_API_KEY));   // a language model is configured (Anthropic, or an OpenAI-compatible endpoint)
