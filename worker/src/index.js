// The Virtual Engineering Lab as a private website: one Cloudflare Worker (pages + API) with a D1 (SQLite) database.
// Nobody reaches the lab before signing in: "/" without a valid session goes to /login; /owner is for owners only.
// Accounts, sessions, audit chain, tickets and projects live in D1; secrets are Worker secrets only.
//
// Bindings / variables (wrangler.toml, README_AR.md):
//   ASSETS — built pages (index.html lab, login.html, owner.html, terms.html)   DB — D1 database (migrations/)
//   SITE_URL — https://<your domain> (links in e-mails)   MAIL_FROM, RESEND_API_KEY (secret) — e-mail
//   ANTHROPIC_API_KEY (secret, optional), AI_MODEL — AI Engineering Assistant; or LLM_BASE_URL + LLM_API_KEY (secret) + LLM_MODEL for an OpenAI-compatible endpoint such as FreeLLMAPI   PW_STAGES/PW_ITER — password hashing work
//   ADMIN_SEED (secret, optional) — JSON list of {username, name, email?, password}: sets a first password for the owners
//     (rakan, ali) and creates missing accounts as admins; once per secret value. Delete it after the first sign-in.
import { now, ip, clean, settings, session, audit, HttpError, isManager, sha256, hashPw, pwProblem, normUser, normEmail, USER_RE, EMAIL_RE } from './core.js';
import { authRoutes, verifyLink } from './auth.js';
import { appRoutes } from './app_api.js';
import { ownerRoutes } from './owner.js';

const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; " +
  "connect-src 'self'; media-src 'self' https: data:; font-src 'self' data:; frame-src https://www.youtube-nocookie.com https://player.vimeo.com; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const SEC = { 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow',
  'content-security-policy': CSP, 'strict-transport-security': 'max-age=31536000; includeSubDomains', 'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'cross-origin-opener-policy': 'same-origin' };
const json = (status, body, cookie) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...SEC, ...(cookie ? { 'set-cookie': cookie } : {}) } });
const redirect = (to, cookie) => new Response(null, { status: 302, headers: { location: to, 'cache-control': 'no-store', ...SEC, ...(cookie ? { 'set-cookie': cookie } : {}) } });
const page = (status, title, html) => new Response(`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<body style="font:16px Tahoma,sans-serif;margin:40px;line-height:1.8;background:#11161d;color:#e8edf3">${html}<hr style="border-color:#2a3441"><p dir="ltr" style="color:#8b97a6">Copyright © VEL 2026 — All Rights Reserved.</p></body></html>`,
  { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...SEC } });
const notFound = () => page(404, '404', '<h2>404</h2><p><a style="color:#7fb2ff" href="/">الصفحة الرئيسية</a></p>');
async function strictCSP(html) {                    // pages with no inline handlers run only their own scripts, named by hash
  const tags = [];
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(m[1])));
    tags.push(`'sha256-${btoa(String.fromCharCode(...d))}'`);
  }
  return CSP.replace("script-src 'self' 'unsafe-inline' blob:; worker-src 'self' blob:;", `script-src ${["'self'", ...tags].join(' ')};`);
}
async function asset(env, req, file, cache = 'no-store') {
  const r = await env.ASSETS.fetch(new Request(new URL(file, req.url), { headers: req.headers })), h = new Headers(r.headers);
  for (const [k, v] of Object.entries(SEC)) h.set(k, v); h.set('cache-control', cache);
  if (!/^\/(login|owner|terms)\.html$/.test(file) || !r.ok) return new Response(r.body, { status: r.status, headers: h });
  const html = await r.text(); h.delete('content-length'); h.delete('content-encoding'); h.set('content-security-policy', await strictCSP(html));   // the lab page keeps inline handlers
  return new Response(html, { status: r.status, headers: h });
}
async function body(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return {};
  const t = await req.text(); if (t.length > 450000) throw new HttpError(413, 'الطلب كبير جدًا — Request too large');
  try { const b = JSON.parse(t || '{}'); return b && typeof b === 'object' ? b : {}; } catch { throw new HttpError(400, 'JSON غير صالح — Invalid JSON'); }
}

// ADMIN_SEED: applied once per secret value (its fingerprint is kept in settings). A listed user name that does not exist
// becomes an active admin (never an owner); a password is set only where the account has none yet. These passwords are
// chosen by the owners themselves, so no change is forced at the first sign-in.
async function applySeed(env, st) {
  if (!env.ADMIN_SEED) return;
  const h = await sha256(env.ADMIN_SEED); if (h === st.seed_hash) return;
  let list = []; try { list = JSON.parse(env.ADMIN_SEED); } catch { list = []; }
  const done = [];
  for (const a of Array.isArray(list) ? list.slice(0, 20) : []) {
    const username = normUser(a && a.username), name = clean(a && a.name, 80) || username, email = a && a.email ? normEmail(a.email) : '';
    if (!USER_RE.test(username) || pwProblem(a.password, username) || (email && !EMAIL_RE.test(email))) { done.push(`${username || '?'}: skipped (invalid user name, e-mail or weak password)`); continue; }
    const u = await env.DB.prepare('SELECT id, role, pw_hash FROM users WHERE username=?').bind(username).first();
    if (!u) {
      if (email && await env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first()) { done.push(`${username}: skipped (e-mail in use)`); continue; }
      await env.DB.prepare('INSERT INTO users (username, name, email, verified_at, role, status, pw_hash, must_change, created_at, created_by, pw_changed) VALUES (?, ?, ?, ?, \'admin\', \'active\', ?, 0, ?, \'ADMIN_SEED\', ?)')
        .bind(username, name, email || null, email ? now() : null, await hashPw(env, a.password), now(), now()).run(); done.push(`${username}: created as admin`);
    } else if (!u.pw_hash) { await env.DB.prepare('UPDATE users SET pw_hash=?, pw_changed=?, must_change=0 WHERE id=?').bind(await hashPw(env, a.password), now(), u.id).run(); done.push(`${username}: password set`); }
    else done.push(`${username}: unchanged (already has a password)`);
  }
  await env.DB.prepare('UPDATE settings SET value=? WHERE key=\'seed_hash\'').bind(h).run(); st.seed_hash = h;
  await audit(env, { ip: 'server' }, 'seed_accounts', `${done.length} entries`, 'ok', done.join('; '));
}

async function api(req, env, ctx, url) {
  const p = url.pathname;
  if (req.method !== 'GET') {                                     // cross-site request forgery: same-origin + custom header only
    const o = req.headers.get('origin');
    if (req.headers.get('x-vlab') !== '1' || (o && o !== url.origin)) { await audit(env, ctx, 'csrf_block', p, 'denied'); return json(403, { error: 'طلب مرفوض — Request refused', code: 'csrf' }); }
  }
  const b = await body(req);
  if (req.method === 'GET' && p === '/api/public/config') return json(200, { maintenance: ctx.st.maintenance === '1', signup: ctx.st.signup_open === '1', signed_in: !!ctx.user, must_change: !!(ctx.user && ctx.user.must_change), need_terms: !!(ctx.user && !ctx.user.terms_at) });
  if (p.startsWith('/api/auth/')) { const r = await authRoutes(req, env, ctx, p, b); if (r) return json(...r); return json(404, { error: 'not found' }); }
  if (!ctx.user) return json(401, { error: 'انتهت الجلسة، سجّل الدخول — Session ended, sign in', code: 'auth' });
  if (ctx.user.must_change && p !== '/api/me') return json(403, { error: 'غيّر كلمة المرور المؤقتة أولًا — Change the temporary password first', code: 'must_change' });
  if (ctx.st.maintenance === '1' && !isManager(ctx.user)) return json(503, { error: ctx.st.maintenance_msg, code: 'maintenance' });
  const r = p.startsWith('/api/owner/') ? await ownerRoutes(req, env, ctx, p, b, url) : await appRoutes(req, env, ctx, p, b);
  if (r instanceof Response) {
    const h = new Headers(r.headers);
    for (const [k, v] of Object.entries(SEC)) if (!h.has(k)) h.set(k, v);
    return new Response(r.body, { status: r.status, headers: h });
  }
  return r ? json(...r) : json(404, { error: 'not found' });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    try {
      const st = await settings(env); await applySeed(env, st); const s = await session(env, req, st);
      const ctx = { st, ip: ip(req), ua: clean(req.headers.get('user-agent'), 200), user: s && s.user, sid: s && s.sid };
      if (p.startsWith('/api/')) return await api(req, env, ctx, url);
      if (req.method !== 'GET' && req.method !== 'HEAD') return notFound();
      if (p === '/login' || p === '/login.html') return ctx.user && !ctx.user.must_change && !url.searchParams.has('reset') ? redirect(url.searchParams.get('m') === 'verified' ? '/?m=verified' : '/') : asset(env, req, '/login.html');
      if (p === '/terms' || p === '/terms.html') return asset(env, req, '/terms.html');
      if (p === '/manifest.webmanifest' || p === '/icon-192.png' || p === '/icon-512.png') return asset(env, req, p, 'public, max-age=86400');   // installing the lab as an app
      if (p === '/sw.js') return asset(env, req, p);
      if (p === '/verify') return redirect(await verifyLink(env, req, ctx, url.searchParams.get('token')));
      if (p === '/' || p === '/index.html') {
        if (!ctx.user) return redirect('/login');
        if (ctx.user.must_change) return redirect('/login?change=1');
        if (st.maintenance === '1' && !isManager(ctx.user)) return page(503, 'صيانة', `<h2>صيانة</h2><p>${clean(st.maintenance_msg, 300).replace(/[<>&]/g, '')}</p><p><a style="color:#7fb2ff" href="/login">صفحة الدخول</a></p>`);
        return asset(env, req, '/index.html');
      }
      if (p === '/vendor/three.min.js') {                     // the 3D view's library, for signed-in users
        if (!ctx.user || ctx.user.must_change) return notFound();
        return asset(env, req, p, 'private, max-age=86400');
      }
      if (/^\/videos\/[a-z0-9]{1,20}\.mp4$/.test(p)) {        // the lessons, for signed-in users only
        if (!ctx.user || ctx.user.must_change || (st.maintenance === '1' && !isManager(ctx.user))) return notFound();
        return asset(env, req, p, 'private, max-age=3600');
      }
      if (p === '/owner' || p === '/owner.html') {
        if (!ctx.user) return redirect('/login');
        if (ctx.user.must_change) return redirect('/login?change=1');
        if (!isManager(ctx.user)) { await audit(env, ctx, 'forbidden', p, 'denied'); return notFound(); }
        return asset(env, req, '/owner.html');
      }
      return notFound();
    } catch (e) {
      if (e instanceof HttpError) return p.startsWith('/api/') ? json(e.s, { error: e.e, code: e.code }) : page(e.s, String(e.s), `<p>${e.e}</p>`);
      console.error(e && e.stack || e);
      return p.startsWith('/api/') ? json(500, { error: 'خطأ في الخادم — Server error' }) : page(500, '500', '<h2>خطأ في الخادم</h2>');
    }
  },
  async scheduled(_ev, env) {                                     // daily clean-up of expired data (wrangler.toml [triggers])
    const t = now();
    await env.DB.prepare('DELETE FROM sessions WHERE expires_at<? OR (revoked=1 AND last_seen<?)').bind(t, t - 30 * 864e5).run();
    await env.DB.prepare('DELETE FROM tokens WHERE expires_at<?').bind(t - 864e5).run();
    await env.DB.prepare('DELETE FROM rl WHERE reset_at<?').bind(t).run();
    await env.DB.prepare('DELETE FROM login_log WHERE t<?').bind(t - 180 * 864e5).run();
    await env.DB.prepare('DELETE FROM errors WHERE t<?').bind(t - 180 * 864e5).run();
    await env.DB.prepare('UPDATE tickets SET status=\'solved\' WHERE status=\'auto\' AND t<?').bind(t - 7 * 864e5).run();   // automatic replies nobody disputed
  }
};
