// The Virtual Engineering Lab as a private website on one Cloudflare Worker (free plan).
// Entry is restricted to college accounts: Cloudflare Access sits in front of the site, asks for the e-mail and sends a
// one-time code to it. This Worker then checks the signed Access token on every request (signature, issuer, audience,
// expiry) and accepts only addresses of the form <digits>@tvtc.edu.sa. Supervisors are the addresses in ADMIN_EMAILS.
// The same Worker runs the backend: tickets (KV) visible only to their owner and the supervisors, supervisor panel with
// an audit log, optional e-mail through Resend, optional AI Trainee through the Anthropic API.
// Every secret is a Worker secret; nothing secret reaches the browser.
//
// Bindings / variables (see wrangler.toml and README_AR.md):
//   ASSETS (static assets: the built page)  VLAB (KV namespace: tickets, counters, audit log)
//   ACCESS_TEAM — Cloudflare Zero Trust team name (https://<team>.cloudflareaccess.com)
//   ACCESS_AUD  — the Access application's audience (AUD) tag
//   ADMIN_EMAILS — supervisors, comma separated; MAIL_TO (defaults to ADMIN_EMAILS), MAIL_FROM, RESEND_API_KEY — e-mail
//   ANTHROPIC_API_KEY (secret, optional), AI_MODEL — AI Trainee

const STATUS = ['new', 'review', 'work', 'info', 'solved', 'closed'];
const BOARDS = ['B1', 'B2', 'B3', 'B4'];
const COLLEGE_RE = /^\d{1,20}@tvtc\.edu\.sa$/;          // any number @tvtc.edu.sa
const enc = new TextEncoder(), dec = new TextDecoder();

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const rand = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);
const today = (d = new Date()) => d.toISOString().slice(0, 10);
const list = s => String(s || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);

const SEC = { 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow' };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...SEC } });
const denied = email => new Response(`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>403</title>
<body style="font:16px Tahoma,sans-serif;margin:40px;line-height:1.8"><h2>الدخول متاح لحسابات الكلية فقط</h2>
<p>يُسمح بالدخول بالبريد الجامعي الرقمي فقط: <b dir="ltr">رقمك@tvtc.edu.sa</b>${email ? `<br>البريد المستخدم: <b dir="ltr">${email.replace(/[^\w@.+-]/g, '')}</b>` : ''}</p>
<p><a href="/cdn-cgi/access/logout">الدخول ببريد آخر</a></p><hr><p dir="ltr">College accounts only: &lt;number&gt;@tvtc.edu.sa</p></body></html>`,
  { status: 403, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...SEC } });

// ---------- identity: the Cloudflare Access token, verified here (never trusted on its word) ----------
let JWKS = { team: '', at: 0, keys: [] };
async function certs(env, fresh) {
  if (!fresh && JWKS.team === env.ACCESS_TEAM && Date.now() - JWKS.at < 3600e3 && JWKS.keys.length) return JWKS.keys;
  const r = await fetch(`https://${env.ACCESS_TEAM}.cloudflareaccess.com/cdn-cgi/access/certs`);
  const j = r.ok ? await r.json() : {};
  JWKS = { team: env.ACCESS_TEAM, at: Date.now(), keys: Array.isArray(j.keys) ? j.keys : [] };
  return JWKS.keys;
}
async function identity(env, req) {                      // → { email, admin } | { email, admin:false, outside:true } | null
  const tok = req.headers.get('cf-access-jwt-assertion') || '', part = tok.split('.');
  if (part.length !== 3 || !/^[\w-]{1,63}$/.test(env.ACCESS_TEAM || '') || !env.ACCESS_AUD) return null;
  let h, c;
  try { h = JSON.parse(dec.decode(b64u(part[0]))); c = JSON.parse(dec.decode(b64u(part[1]))); } catch { return null; }
  if (h.alg !== 'RS256') return null;
  const jwk = (await certs(env)).find(k => k.kid === h.kid) || (await certs(env, true)).find(k => k.kid === h.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(part[2]), enc.encode(part[0] + '.' + part[1])))) return null;
  const now = Date.now() / 1000, aud = Array.isArray(c.aud) ? c.aud : [c.aud];
  if (c.iss !== `https://${env.ACCESS_TEAM}.cloudflareaccess.com` || !aud.includes(env.ACCESS_AUD) || !(c.exp > now) || (c.nbf && c.nbf > now + 60)) return null;
  const email = String(c.email || '').toLowerCase();
  if (!COLLEGE_RE.test(email)) return { email, admin: false, outside: true };
  return { email, admin: list(env.ADMIN_EMAILS).includes(email) };
}

async function limited(env, kind, who, max, ttl) {      // fixed-window counter in KV; true when the caller is over the limit
  const k = `rl:${kind}:${who}`, n = +(await env.VLAB.get(k)) || 0;
  if (n >= max) return true;
  await env.VLAB.put(k, String(n + 1), { expirationTtl: ttl });
  return false;
}
async function body(req, max = 70000) {
  const t = await req.text(); if (t.length > max) throw { s: 413, e: 'request too large' };
  try { return JSON.parse(t); } catch { throw { s: 400, e: 'invalid JSON' }; }
}
async function sendMail(env, to, subject, text) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM || !to.length) return false;
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM, to, subject: clean(subject, 200), text }) });
  return r.ok;
}
async function audit(env, entry) {
  const k = `log:${today()}`, cur = JSON.parse((await env.VLAB.get(k)) || '[]');
  cur.push({ t: Date.now(), ...entry }); await env.VLAB.put(k, JSON.stringify(cur.slice(-500)), { expirationTtl: 60 * 60 * 24 * 400 });
}
const publicTicket = t => ({ no: t.no, type: t.type, section: t.section, title: t.title, board: t.board, t: t.t, status: t.status, replies: t.replies });

async function route(req, env, me) {
  const p = new URL(req.url).pathname;
  if (req.method === 'GET' && p === '/api/health') return [200, { ok: true, ai: !!env.ANTHROPIC_API_KEY, mail: !!(env.RESEND_API_KEY && env.MAIL_FROM), email: me.email, admin: me.admin }];

  if (req.method === 'POST' && p === '/api/tickets') {
    const b = await body(req, 8000);
    if (b.website) return [200, { no: 'VL-0', mailed: false }];                     // honeypot: pretend success to bots
    const t = { name: clean(b.name, 80), email: me.email, type: clean(b.type, 60), section: clean(b.section, 60), title: clean(b.title, 120), desc: clean(b.desc, 3000), board: BOARDS.includes(b.board) ? b.board : '' };
    if (!t.name || !t.title || !t.desc) return [400, { error: 'name, title and description are required', code: 'invalid' }];
    if (await limited(env, 'tk', me.email, 5, 3600)) return [429, { error: 'too many tickets — try again later', code: 'rate_limited' }];
    const d = new Date();
    Object.assign(t, { no: `VL-${today(d).replace(/-/g, '')}-${rand(3).toUpperCase()}`, t: d.getTime(), status: 'new', replies: [] });
    await env.VLAB.put(`t:${t.no}`, JSON.stringify(t));
    const mine = JSON.parse((await env.VLAB.get(`u:${me.email}`)) || '[]');
    await env.VLAB.put(`u:${me.email}`, JSON.stringify([...mine, t.no].slice(-50)));
    const mailed = await sendMail(env, list(env.MAIL_TO || env.ADMIN_EMAILS), `[${t.no}] ${t.type}: ${t.title}`, `Ticket: ${t.no}\nName: ${t.name}\nE-mail: ${t.email}\nType: ${t.type}\nSection: ${t.section}\nBoard: ${t.board}\nDate: ${d.toISOString()}\n\n${t.desc}`).catch(() => false);
    return [201, { no: t.no, mailed }];
  }
  if (req.method === 'POST' && p === '/api/tickets/status') {          // the signed-in trainee's own tickets only
    const items = [];
    for (const no of JSON.parse((await env.VLAB.get(`u:${me.email}`)) || '[]')) {
      const t = JSON.parse((await env.VLAB.get(`t:${no}`)) || 'null');
      if (t && t.email === me.email) items.push(publicTicket(t));
    }
    return [200, { items }];
  }
  if (p.startsWith('/api/admin/')) {
    if (!me.admin) return [403, { error: 'supervisors only', code: 'auth' }];
    if (req.method === 'GET' && p === '/api/admin/tickets') {
      const items = []; let cursor;
      do { const l = await env.VLAB.list({ prefix: 't:', cursor }); for (const k of l.keys) { const t = JSON.parse((await env.VLAB.get(k.name)) || 'null'); if (t) items.push(t); } cursor = l.list_complete ? null : l.cursor; } while (cursor);
      return [200, { items: items.sort((a, b) => b.t - a.t) }];
    }
    if (req.method === 'POST' && p === '/api/admin/tickets/update') {
      const b = await body(req, 6000), t = JSON.parse((await env.VLAB.get(`t:${clean(b.no, 40)}`)) || 'null');
      if (!t) return [404, { error: 'ticket not found' }];
      if (!STATUS.includes(b.status)) return [400, { error: 'invalid status' }];
      const from = t.status, reply = clean(b.reply, 2000); t.status = b.status;
      if (reply) t.replies = [...(t.replies || []), { text: reply, t: Date.now() }];
      await env.VLAB.put(`t:${t.no}`, JSON.stringify(t));
      await audit(env, { by: me.email, ticket: t.no, from, to: t.status, replied: !!reply });
      if (reply || from !== t.status) await sendMail(env, [t.email], `[${t.no}] ${t.title}`, `Status: ${t.status}\n\n${reply}`).catch(() => false);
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
    if (await limited(env, 'ai', me.email, 30, 3600)) return [429, { error: 'rate limited', code: 'rate_limited' }];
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
    const api = new URL(req.url).pathname.startsWith('/api/'), me = await identity(env, req).catch(() => null);
    if (!me || me.outside) return api ? json(403, { error: 'college account required (<number>@tvtc.edu.sa)', code: 'auth' }) : denied(me && me.email);
    if (api) {
      try { const [s, b] = await route(req, env, me); return json(s, b); }
      catch (e) { return json(e && e.s || 500, { error: e && e.e || 'server error' }); }
    }
    const r = await env.ASSETS.fetch(req), h = new Headers(r.headers);
    for (const [k, v] of Object.entries(SEC)) h.set(k, v); h.set('cache-control', 'no-store');
    return new Response(r.body, { status: r.status, headers: h });
  }
};
