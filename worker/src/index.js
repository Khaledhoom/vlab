// The Virtual Engineering Lab as a private website on one Cloudflare Worker (free plan).
// Only people holding an invitation link can open it: the link carries a key, the Worker exchanges it for a signed
// cookie and drops it from the address. Without that cookie every page and API answers "not found".
// The same Worker runs the backend: tickets (KV), supervisor panel with audit log, optional e-mail through Resend,
// optional AI assistant through the Anthropic API. Every secret is a Worker secret; nothing secret reaches the browser.
//
// Bindings / variables (see wrangler.toml and README_AR.md):
//   ASSETS (static assets: the built page)  VLAB (KV namespace: tickets, counters, audit log)
//   SITE_KEYS (secret)  — invitation keys, comma separated, each "name:key" (e.g. "rakan:3f9c…,ali:7d21…");
//                         delete one to revoke that person's access
//   ADMIN_PASSWORD, TOKEN_SECRET (secrets) — supervisor sign-in and signing of access/session cookies
//   MAIL_TO (default 446248065@tvtc.edu.sa), MAIL_FROM, RESEND_API_KEY (secret, optional) — e-mail
//   ANTHROPIC_API_KEY (secret, optional), AI_MODEL — AI assistant

const STATUS = ['new', 'review', 'work', 'info', 'solved', 'closed'];
const BOARDS = ['B1', 'B2', 'B3', 'B4'];
const EMAIL_RE = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[A-Za-z]{2,24}$/;
const enc = new TextEncoder();

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const rand = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha256 = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
async function hmac(secret, msg) {
  const k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}
function same(a, b) {                       // constant-time comparison of two strings
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);
const today = (d = new Date()) => d.toISOString().slice(0, 10);

const SEC = { 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow' };
function siteKeys(env) {                    // "name:key" entries; a bare key gets the name "guest"
  return (env.SITE_KEYS || '').split(',').map(s => s.trim()).filter(Boolean).map(e => { const i = e.indexOf(':'); return i > 0 ? { name: e.slice(0, i).trim(), key: e.slice(i + 1).trim() } : { name: 'guest', key: e }; }).filter(k => /^[\w.-]{1,40}$/.test(k.name) && k.key.length >= 16);
}
const cookieOf = async (env, k) => `${k.name}.${await hmac(env.TOKEN_SECRET, `access:${k.name}:${k.key}`)}`;
async function allowed(env, req) {
  const m = /(?:^|;\s*)vlab_access=([\w.-]{1,40})\.([0-9a-f]{64})/.exec(req.headers.get('cookie') || '');
  if (!m || !env.TOKEN_SECRET) return false;
  for (const k of siteKeys(env)) if (k.name === m[1] && same(await cookieOf(env, k), `${m[1]}.${m[2]}`)) return true;
  return false;
}
const notFound = () => new Response('<!doctype html><meta charset="utf-8"><title>404</title><p style="font:16px sans-serif;margin:40px">404 — Not found</p>', { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...SEC } });
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...SEC } });

async function limited(env, kind, ip, max, ttl) {    // fixed-window counter in KV; true when the caller is over the limit
  const k = `rl:${kind}:${ip}`, n = +(await env.VLAB.get(k)) || 0;
  if (n >= max) return true;
  await env.VLAB.put(k, String(n + 1), { expirationTtl: ttl });
  return false;
}
async function body(req, max = 70000) {
  const t = await req.text(); if (t.length > max) throw { s: 413, e: 'request too large' };
  try { return JSON.parse(t); } catch { throw { s: 400, e: 'invalid JSON' }; }
}
async function sendMail(env, to, subject, text) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return false;
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject: clean(subject, 200), text }) });
  return r.ok;
}
async function adminOk(env, req) {
  const m = /^Bearer (\d+)\.([0-9a-f]{64})$/.exec(req.headers.get('authorization') || '');
  if (!m || !env.TOKEN_SECRET || +m[1] < Date.now()) return false;
  return same(await hmac(env.TOKEN_SECRET, m[1]), m[2]);
}
async function audit(env, entry) {
  const k = `log:${today()}`, cur = JSON.parse((await env.VLAB.get(k)) || '[]');
  cur.push({ t: Date.now(), ...entry }); await env.VLAB.put(k, JSON.stringify(cur.slice(-500)), { expirationTtl: 60 * 60 * 24 * 400 });
}
const publicTicket = t => ({ no: t.no, type: t.type, section: t.section, title: t.title, board: t.board, t: t.t, status: t.status, replies: t.replies });

async function route(req, env) {
  const url = new URL(req.url), p = url.pathname, ip = req.headers.get('cf-connecting-ip') || 'local', mailTo = env.MAIL_TO || '446248065@tvtc.edu.sa';
  if (req.method === 'GET' && p === '/api/health') return [200, { ok: true, ai: !!env.ANTHROPIC_API_KEY, mail: !!(env.RESEND_API_KEY && env.MAIL_FROM) }];

  if (req.method === 'POST' && p === '/api/tickets') {
    const b = await body(req, 8000);
    if (b.website) return [200, { no: 'VL-0', key: '0', mailed: false }];                 // honeypot: pretend success to bots
    if (await limited(env, 'tk', ip, 5, 3600)) return [429, { error: 'too many tickets — try again later', code: 'rate_limited' }];
    const t = { name: clean(b.name, 80), email: clean(b.email, 120), type: clean(b.type, 60), section: clean(b.section, 60), title: clean(b.title, 120), desc: clean(b.desc, 3000), board: BOARDS.includes(b.board) ? b.board : '' };
    if (!t.name || !t.title || !t.desc || !EMAIL_RE.test(t.email)) return [400, { error: 'name, valid e-mail, title and description are required', code: 'invalid' }];
    const d = new Date(), key = rand(24);
    Object.assign(t, { no: `VL-${today(d).replace(/-/g, '')}-${rand(3).toUpperCase()}`, t: d.getTime(), status: 'new', replies: [], keyHash: await sha256(key) });
    await env.VLAB.put(`t:${t.no}`, JSON.stringify(t));
    const mailed = await sendMail(env, mailTo, `[${t.no}] ${t.type}: ${t.title}`, `Ticket: ${t.no}\nName: ${t.name}\nE-mail: ${t.email}\nType: ${t.type}\nSection: ${t.section}\nBoard: ${t.board}\nDate: ${d.toISOString()}\n\n${t.desc}`).catch(() => false);
    return [201, { no: t.no, key, mailed }];
  }
  if (req.method === 'POST' && p === '/api/tickets/status') {
    const b = await body(req, 8000), keys = Array.isArray(b.keys) ? b.keys.slice(0, 50) : [];   // read-only: no counter write (KV free plan allows 1,000 writes/day)
    const items = [];
    for (const k of keys) {
      if (!k || typeof k.no !== 'string' || typeof k.key !== 'string' || !/^VL-\d{8}-[0-9A-F]{6}$/.test(k.no)) continue;
      const t = JSON.parse((await env.VLAB.get(`t:${k.no}`)) || 'null');
      if (t && same(t.keyHash, await sha256(k.key))) items.push(publicTicket(t));
    }
    return [200, { items }];
  }
  if (req.method === 'POST' && p === '/api/admin/login') {
    if (await limited(env, 'login', ip, 5, 900)) return [429, { error: 'too many attempts — wait 15 minutes', code: 'rate_limited' }];
    const b = await body(req, 2000);
    if (!env.ADMIN_PASSWORD || !env.TOKEN_SECRET || !same(String(b.password || ''), env.ADMIN_PASSWORD)) return [401, { error: 'wrong password', code: 'auth' }];
    const exp = String(Date.now() + 8 * 3600e3);
    await audit(env, { ticket: '—', from: 'login', to: 'ok', replied: false });
    return [200, { token: `${exp}.${await hmac(env.TOKEN_SECRET, exp)}` }];
  }
  if (p.startsWith('/api/admin/')) {
    if (!(await adminOk(env, req))) return [401, { error: 'sign in again', code: 'auth' }];
    if (req.method === 'GET' && p === '/api/admin/tickets') {
      const items = []; let cursor;
      do { const l = await env.VLAB.list({ prefix: 't:', cursor }); for (const k of l.keys) { const t = JSON.parse((await env.VLAB.get(k.name)) || 'null'); if (t) { delete t.keyHash; items.push(t); } } cursor = l.list_complete ? null : l.cursor; } while (cursor);
      return [200, { items: items.sort((a, b) => b.t - a.t) }];
    }
    if (req.method === 'POST' && p === '/api/admin/tickets/update') {
      const b = await body(req, 6000), t = JSON.parse((await env.VLAB.get(`t:${clean(b.no, 40)}`)) || 'null');
      if (!t) return [404, { error: 'ticket not found' }];
      if (!STATUS.includes(b.status)) return [400, { error: 'invalid status' }];
      const from = t.status, reply = clean(b.reply, 2000); t.status = b.status;
      if (reply) t.replies = [...(t.replies || []), { text: reply, t: Date.now() }];
      await env.VLAB.put(`t:${t.no}`, JSON.stringify(t));
      await audit(env, { ticket: t.no, from, to: t.status, replied: !!reply });
      if (reply || from !== t.status) await sendMail(env, t.email, `[${t.no}] ${t.title}`, `Status: ${t.status}\n\n${reply}`).catch(() => false);
      return [200, { ok: true }];
    }
    if (req.method === 'GET' && p === '/api/admin/log') {
      let entries = []; for (let i = 0; i < 14; i++) entries = entries.concat(JSON.parse((await env.VLAB.get(`log:${today(new Date(Date.now() - i * 864e5))}`)) || '[]'));
      return [200, { entries: entries.sort((a, b) => b.t - a.t) }];
    }
    return [404, { error: 'not found' }];
  }
  if (req.method === 'POST' && p === '/api/ai') {
    if (!env.ANTHROPIC_API_KEY) return [503, { error: 'assistant not configured', code: 'unavailable' }];
    if (await limited(env, 'ai', ip, 30, 3600)) return [429, { error: 'rate limited', code: 'rate_limited' }];
    const b = await body(req), msgs = Array.isArray(b.messages) ? b.messages : [];
    const ok = msgs.length >= 1 && msgs.length <= 30 && msgs.every(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.length <= 40000) && msgs[msgs.length - 1].role === 'user';
    if (!ok) return [400, { error: 'invalid conversation', code: 'invalid' }];
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: env.AI_MODEL || 'claude-sonnet-5-5', max_tokens: 1500, messages: msgs }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return [502, { error: 'assistant error', code: 'error' }];
    return [200, { text: (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('') }];
  }
  return [404, { error: 'not found' }];
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    // invitation link: /?k=KEY → signed cookie, then a clean address without the key
    if (url.searchParams.has('k')) {
      const given = url.searchParams.get('k'), k = siteKeys(env).find(x => same(x.key, given));
      if (!k || !env.TOKEN_SECRET) return notFound();
      return new Response(null, { status: 303, headers: { location: '/', 'set-cookie': `vlab_access=${await cookieOf(env, k)}; Path=/; Max-Age=${60 * 60 * 24 * 60}; HttpOnly; Secure; SameSite=Lax`, 'cache-control': 'no-store', ...SEC } });
    }
    if (!(await allowed(env, req))) return url.pathname.startsWith('/api/') ? json(401, { error: 'invitation required', code: 'auth' }) : notFound();
    if (url.pathname.startsWith('/api/')) {
      try { const [s, b] = await route(req, env); return json(s, b); }
      catch (e) { return json(e && e.s || 500, { error: e && e.e || 'server error' }); }
    }
    const r = await env.ASSETS.fetch(req), h = new Headers(r.headers);
    for (const [k, v] of Object.entries(SEC)) h.set(k, v); h.set('cache-control', 'no-store');
    return new Response(r.body, { status: r.status, headers: h });
  }
};
