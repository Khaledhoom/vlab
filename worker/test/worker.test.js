// Behaviour tests of the site backend against the real migration schema (in-memory SQLite) and a captured mailbox.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { totp } from '../src/core.js';
import { d1 } from './d1_shim.mjs';

const OWNER = '446248065@tvtc.edu.sa', OWNER2 = '446223482@tvtc.edu.sa', T1 = '441000001@tvtc.edu.sa', T2 = '441000002@tvtc.edu.sa';
const PW = 'Lab-pass-2026x', PW2 = 'New-pass-2027y';
let outbox = [];
globalThis.fetch = async (url, init) => {
  const b = JSON.parse(init.body);
  if (String(url).includes('resend')) { outbox.push(b); return new Response('{"id":"m"}'); }
  return new Response(JSON.stringify({ content: [{ type: 'text', text: 'answer' }] }));
};
const ASSETS = { fetch: async r => new Response(`<!doctype html><title>${new URL(r.url).pathname}</title>`, { headers: { 'content-type': 'text/html' } }) };
const env = (o = {}) => ({ DB: d1(), ASSETS, RESEND_API_KEY: 'k', MAIL_FROM: 'Lab <no-reply@lab.test>', SITE_URL: 'https://lab.test', PW_STAGES: '2', PW_ITER: '1000', ...o });
const linkIn = (to, re) => { const m = outbox.filter(x => x.to.includes(to)).map(x => re.exec(x.text)).filter(Boolean).pop(); return m && m[1]; };

function client(e, ipAddr = '1.1.1.1') {
  let cookie = '';
  const req = async (path, { method = 'GET', body, headers = {} } = {}) => {
    const r = await worker.fetch(new Request('https://lab.test' + path, { method, body: body && JSON.stringify(body),
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': ipAddr, ...(method !== 'GET' ? { 'x-vlab': '1', origin: 'https://lab.test' } : {}), ...(cookie ? { cookie } : {}), ...headers } }), e);
    const sc = r.headers.get('set-cookie'); if (sc) cookie = /Max-Age=0/.test(sc) ? '' : sc.split(';')[0];
    const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch {}
    return { s: r.status, j, text, h: r.headers };
  };
  return { req, post: (p, body) => req(p, { method: 'POST', body }), get cookie() { return cookie; }, set cookie(v) { cookie = v; } };
}
async function registerAndVerify(e, email, name = 'Trainee One') {
  const c = client(e);
  assert.equal((await c.post('/api/auth/register', { name, email, password: PW, confirm: PW, terms: true })).j.ok, true);
  const tok = linkIn(email, /verify\?token=([0-9a-f]{64})/); assert.ok(tok, 'verification link sent');
  assert.equal((await c.req('/verify?token=' + tok)).h.get('location'), '/login?m=verified');
  return c;
}
async function ownerClient(e, email = OWNER) {
  const c = client(e, '9.9.9.9');
  await c.post('/api/auth/forgot', { email });
  const tok = linkIn(email, /reset=([0-9a-f]{64})/);
  assert.equal((await c.post('/api/auth/reset', { token: tok, password: PW, confirm: PW })).s, 200);
  assert.equal((await c.post('/api/auth/login', { email, password: PW })).s, 200);
  return c;
}

test('nothing is reachable before signing in; pages and headers', async () => {
  const e = env(), c = client(e);
  const home = await c.req('/'); assert.equal(home.s, 302); assert.equal(home.h.get('location'), '/login');
  assert.equal((await c.req('/owner')).h.get('location'), '/login');
  assert.equal((await c.req('/index.html')).s, 302);
  const login = await c.req('/login'); assert.equal(login.s, 200); assert.match(login.text, /login\.html/);
  assert.match(login.h.get('content-security-policy'), /frame-ancestors 'none'/); assert.match(login.h.get('content-security-policy'), /media-src 'self' https:;/); assert.match(login.h.get('content-security-policy'), /connect-src 'self';/); assert.equal(login.h.get('x-frame-options'), 'DENY');
  assert.equal((await c.req('/terms')).s, 200);
  assert.equal((await c.req('/wp-admin')).s, 404);
  assert.equal((await c.req('/api/me')).s, 401);
});
test('owners exist from the first deployment, without a password, and set it by the one-time link', async () => {
  const e = env();
  const rows = (await e.DB.prepare('SELECT email, role, status, pw_hash FROM users ORDER BY id').all()).results;
  assert.deepEqual(rows.map(r => [r.email, r.role, r.status, r.pw_hash]), [[OWNER, 'owner', 'active', null], [OWNER2, 'owner', 'active', null]]);
  assert.equal((await client(e).post('/api/auth/login', { email: OWNER, password: 'anything123' })).s, 401);
  const c = await ownerClient(e);
  const me = await c.req('/api/me'); assert.equal(me.j.user.role, 'owner'); assert.equal((await c.req('/owner')).s, 200);
  const stored = (await e.DB.prepare('SELECT pw_hash FROM users WHERE email=?').bind(OWNER).first()).pw_hash;
  assert.match(stored, /^pbkdf2-sha256\$2x1000\$[0-9a-f]{32}\$[0-9a-f]{64}$/); assert.ok(!stored.includes(PW));
});
test('sign-up: college e-mail policy, password rules, terms, verification link (single use), no duplicates', async () => {
  const e = env(), c = client(e), reg = b => c.post('/api/auth/register', { name: 'Trainee One', email: T1, password: PW, confirm: PW, terms: true, ...b });
  for (const email of ['ahmed@tvtc.edu.sa', '441000001@gmail.com', '441000001@tvtc.edu.sa.evil.com']) assert.equal((await reg({ email })).j.code, 'email', email);
  assert.equal((await reg({ password: 'short1', confirm: 'short1' })).j.code, 'password');
  assert.equal((await reg({ password: 'onlyletterspassword', confirm: 'onlyletterspassword' })).j.code, 'password');
  assert.equal((await reg({ password: 'x441000001yz9', confirm: 'x441000001yz9' })).j.code, 'password');
  assert.equal((await reg({ confirm: 'different-123' })).j.code, 'confirm');
  assert.equal((await reg({ terms: false })).j.code, 'terms');
  assert.equal((await reg({ name: 'ab' })).j.code, 'invalid');
  assert.equal((await reg({})).j.ok, true);
  assert.equal((await c.post('/api/auth/login', { email: T1, password: PW })).j.code, 'pending');
  const tok = linkIn(T1, /verify\?token=([0-9a-f]{64})/);
  assert.equal((await c.req('/verify?token=' + tok)).h.get('location'), '/login?m=verified');
  assert.equal((await c.req('/verify?token=' + tok)).h.get('location'), '/login?m=badlink');
  const again = await reg({}); assert.equal(again.j.ok, true);                              // same answer for an existing account
  assert.equal((await e.DB.prepare('SELECT COUNT(*) n FROM users WHERE email=?').bind(T1).first()).n, 1);
  assert.match(outbox.at(-1).subject, /لديك حساب بالفعل/);
  assert.equal((await c.post('/api/auth/login', { email: T1, password: PW })).s, 200);
  const hp = await c.post('/api/auth/register', { name: 'Bot', email: '441000077@tvtc.edu.sa', password: PW, confirm: PW, terms: true, website: 'x' });
  assert.equal(hp.j.ok, true); assert.equal(await e.DB.prepare('SELECT id FROM users WHERE email=?').bind('441000077@tvtc.edu.sa').first(), null);
});
test('sign-in: generic errors, failed attempts logged, lockout after 5 failures, suspended accounts refused', async () => {
  const e = env(); await registerAndVerify(e, T1);
  const c = client(e, '2.2.2.2');
  assert.equal((await c.post('/api/auth/login', { email: 'nobody@tvtc.edu.sa', password: PW })).j.error, (await c.post('/api/auth/login', { email: T1, password: 'Wrong-pass-1' })).j.error);
  for (let i = 0; i < 4; i++) await c.post('/api/auth/login', { email: T1, password: 'Wrong-pass-1' });
  assert.equal((await c.post('/api/auth/login', { email: T1, password: PW })).s, 429);       // locked even with the right password
  const log = (await e.DB.prepare('SELECT COUNT(*) n FROM login_log WHERE ok=0 AND email=?').bind(T1).first()).n; assert.ok(log >= 5);
  const e2 = env(); await registerAndVerify(e2, T1); const o = await ownerClient(e2);
  const id = (await e2.DB.prepare('SELECT id FROM users WHERE email=?').bind(T1).first()).id;
  const t = client(e2, '3.3.3.3'); assert.equal((await t.post('/api/auth/login', { email: T1, password: PW })).s, 200);
  assert.equal((await o.post('/api/owner/users/update', { id, status: 'suspended' })).s, 200);
  assert.equal((await t.req('/api/me')).s, 401);                                              // existing session ended
  assert.equal((await t.post('/api/auth/login', { email: T1, password: PW })).j.code, 'suspended');
});
test('sessions: HttpOnly/Secure/SameSite cookie, fresh id per sign-in, idle timeout, logout, logout everywhere', async () => {
  const e = env(), c = await registerAndVerify(e, T1);
  const r = await c.post('/api/auth/login', { email: T1, password: PW });
  assert.match(r.h.get('set-cookie'), /^__Host-vlab_s=[0-9a-f]{64}; Path=\/; HttpOnly; SameSite=Strict; Max-Age=\d+; Secure$/);
  const first = c.cookie; await c.post('/api/auth/login', { email: T1, password: PW }); assert.notEqual(c.cookie, first);
  const other = client(e); other.cookie = first; assert.equal((await other.req('/api/me')).s, 200);   // older device still signed in
  await e.DB.prepare('UPDATE settings SET value=\'5\' WHERE key=\'idle_minutes\'').run();
  await e.DB.prepare('UPDATE sessions SET last_seen=? WHERE id=(SELECT id FROM sessions ORDER BY created_at LIMIT 1)').bind(Date.now() - 6 * 60e3).run();
  assert.equal((await other.req('/api/me')).s, 401);                                          // idle too long
  assert.equal((await c.req('/api/me')).s, 200);
  const d = client(e, '4.4.4.4'); await d.post('/api/auth/login', { email: T1, password: PW });
  assert.equal((await c.post('/api/auth/logout-all', {})).s, 200);
  assert.equal((await d.req('/api/me')).s, 401); assert.equal(c.cookie, '');
  const f = client(e, '5.5.5.5'); await f.post('/api/auth/login', { email: T1, password: PW }); await f.post('/api/auth/logout', {});
  assert.equal((await f.req('/')).s, 302);
});
test('password recovery: no account disclosure, 30-minute single-use link, old sessions ended, earlier links void', async () => {
  const e = env(), c = await registerAndVerify(e, T1); await c.post('/api/auth/login', { email: T1, password: PW });
  const n0 = outbox.length;
  assert.deepEqual((await client(e).post('/api/auth/forgot', { email: 'ghost@tvtc.edu.sa' })).j, { ok: true });
  assert.equal(outbox.length, n0);
  const x = client(e, '6.6.6.6'); await x.post('/api/auth/forgot', { email: T1 }); const old = linkIn(T1, /reset=([0-9a-f]{64})/);
  await x.post('/api/auth/forgot', { email: T1 }); const tok = linkIn(T1, /reset=([0-9a-f]{64})/);
  assert.equal((await x.post('/api/auth/reset', { token: tok, password: 'weak', confirm: 'weak' })).j.code, 'password');
  assert.equal((await x.post('/api/auth/reset', { token: tok, password: PW2, confirm: PW2 })).s, 200);
  assert.equal((await x.post('/api/auth/reset', { token: tok, password: PW2, confirm: PW2 })).j.code, 'badlink');
  assert.equal((await x.post('/api/auth/reset', { token: old, password: PW2, confirm: PW2 })).j.code, 'badlink');
  assert.equal((await c.req('/api/me')).s, 401);
  assert.equal((await x.post('/api/auth/login', { email: T1, password: PW })).s, 401);
  assert.equal((await x.post('/api/auth/login', { email: T1, password: PW2 })).s, 200);
  await e.DB.prepare('UPDATE tokens SET expires_at=0').run(); await x.post('/api/auth/forgot', { email: T1 });
  const fresh = linkIn(T1, /reset=([0-9a-f]{64})/); await e.DB.prepare('UPDATE tokens SET expires_at=1 WHERE used_at IS NULL').run();
  assert.equal((await x.post('/api/auth/reset', { token: fresh, password: PW, confirm: PW })).j.code, 'badlink');
});
test('password change needs the current password and ends other sessions', async () => {
  const e = env(), a = await registerAndVerify(e, T1); await a.post('/api/auth/login', { email: T1, password: PW });
  const b = client(e, '7.7.7.7'); await b.post('/api/auth/login', { email: T1, password: PW });
  assert.equal((await a.post('/api/auth/password', { current: 'Wrong-pass-9', password: PW2, confirm: PW2 })).j.code, 'current');
  assert.equal((await a.post('/api/auth/password', { current: PW, password: PW2, confirm: PW2 })).s, 200);
  assert.equal((await a.req('/api/me')).s, 200); assert.equal((await b.req('/api/me')).s, 401);
});
test('owners\' two-step verification (TOTP): setup, enable, sign-in needs the code, codes cannot be replayed', async () => {
  const e = env(), o = await ownerClient(e);
  const s = (await o.post('/api/auth/totp/setup', {})).j; assert.match(s.uri, /^otpauth:\/\/totp\//);
  const step = Math.floor(Date.now() / 30000);
  assert.equal((await o.post('/api/auth/totp/enable', { code: '000000' })).s, 400);
  assert.equal((await o.post('/api/auth/totp/enable', { code: await totp(s.secret, step) })).s, 200);
  const c = client(e, '8.8.8.8'), r = await c.post('/api/auth/login', { email: OWNER, password: PW });
  assert.equal(r.j.mfa, true); assert.equal(c.cookie, '');
  assert.equal((await c.post('/api/auth/mfa', { ticket: r.j.ticket, code: await totp(s.secret, step) })).s, 401);   // replay of the enabling code
  const r2 = await c.post('/api/auth/login', { email: OWNER, password: PW });
  assert.equal((await c.post('/api/auth/mfa', { ticket: r2.j.ticket, code: await totp(s.secret, step + 1) })).s, 200);
  assert.equal((await c.req('/api/me')).j.user.role, 'owner');
  const t = await registerAndVerify(e, T1); await t.post('/api/auth/login', { email: T1, password: PW });
  assert.equal((await t.post('/api/auth/totp/setup', {})).s, 403);
});
test('cross-site requests are refused (custom header and origin)', async () => {
  const e = env(), c = await registerAndVerify(e, T1); await c.post('/api/auth/login', { email: T1, password: PW });
  assert.equal((await c.req('/api/tickets', { method: 'POST', body: { title: 'x', desc: 'y' }, headers: { 'x-vlab': '' } })).s, 403);
  assert.equal((await c.req('/api/tickets', { method: 'POST', body: { title: 'x', desc: 'y' }, headers: { origin: 'https://evil.test' } })).s, 403);
  assert.equal((await c.req('/api/tickets', { method: 'POST', body: { title: 'x', desc: 'y' } })).s, 201);
});
test('owners only: trainees and supervisors are refused and the attempt is audited', async () => {
  const e = env(), t = await registerAndVerify(e, T1); await t.post('/api/auth/login', { email: T1, password: PW });
  for (const p of ['/api/owner/overview', '/api/owner/users', '/api/owner/audit', '/api/owner/backup']) assert.equal((await t.req(p)).s, 403, p);
  assert.equal((await t.post('/api/owner/users/update', { id: 1, status: 'suspended' })).s, 403);
  assert.equal((await t.req('/owner')).s, 404);
  assert.ok((await e.DB.prepare('SELECT COUNT(*) n FROM audit WHERE action=\'forbidden\' AND email=?').bind(T1).first()).n >= 5);
});
test('owner accounts are protected; roles, suspension, deletion with retention, sessions management', async () => {
  const e = env(), o = await ownerClient(e), t = await registerAndVerify(e, T1); await t.post('/api/auth/login', { email: T1, password: PW });
  for (const b of [{ id: 2, status: 'suspended' }, { id: 2, role: 'trainee' }, { id: 1, name: 'x y z' }]) assert.equal((await o.post('/api/owner/users/update', b)).j.code, 'protected');
  assert.equal((await o.post('/api/owner/users/delete', { id: 2 })).j.code, 'protected');
  const id = (await e.DB.prepare('SELECT id FROM users WHERE email=?').bind(T1).first()).id;
  assert.equal((await o.post('/api/owner/users/update', { id, role: 'owner' })).j.code, 'role');
  assert.equal((await o.post('/api/owner/users/update', { id, role: 'supervisor' })).s, 200);
  assert.equal((await t.req('/api/me')).s, 401);                                              // role change ends sessions
  await t.post('/api/auth/login', { email: T1, password: PW }); assert.equal((await t.req('/api/staff/tickets')).s, 200);
  const ses = await o.req('/api/owner/sessions'); assert.ok(ses.j.items.some(x => x.email === T1));
  assert.equal((await o.post('/api/owner/sessions/revoke-all', {})).j.ended >= 1, true);
  assert.equal((await t.req('/api/me')).s, 401); assert.equal((await o.req('/api/me')).s, 200);
  await t.post('/api/auth/login', { email: T1, password: PW }); await t.post('/api/tickets', { title: 'kept', desc: 'kept after deletion' });
  await t.req('/api/projects', { method: 'PUT', body: { board: 'B1', name: 'P', data: { v: 2 } } });
  assert.equal((await o.post('/api/owner/users/delete', { id })).s, 200);
  const gone = await e.DB.prepare('SELECT email, status, pw_hash FROM users WHERE id=?').bind(id).first();
  assert.deepEqual(gone, { email: `deleted-${id}@invalid`, status: 'deleted', pw_hash: null });
  assert.equal((await e.DB.prepare('SELECT COUNT(*) n FROM tickets WHERE user_id=?').bind(id).first()).n, 1);
  assert.equal((await e.DB.prepare('SELECT COUNT(*) n FROM projects WHERE user_id=?').bind(id).first()).n, 0);
  assert.equal((await t.post('/api/auth/login', { email: T1, password: PW })).s, 401);
});
test('owners add users by invitation link; settings change the e-mail policy; maintenance mode', async () => {
  const e = env(), o = await ownerClient(e);
  assert.equal((await o.post('/api/owner/users/add', { name: 'Guest Teacher', email: 'teacher@school.edu.sa', role: 'supervisor' })).s, 201);
  const tok = linkIn('teacher@school.edu.sa', /reset=([0-9a-f]{64})/); const g = client(e, '11.1.1.1');
  assert.equal((await g.post('/api/auth/reset', { token: tok, password: PW, confirm: PW })).s, 200);
  assert.equal((await g.post('/api/auth/login', { email: 'teacher@school.edu.sa', password: PW })).j.role, 'supervisor');
  const c = client(e, '12.1.1.1'), reg = email => c.post('/api/auth/register', { name: 'New One', email, password: PW, confirm: PW, terms: true });
  assert.equal((await reg('guest@partner.edu.sa')).j.code, 'email');
  assert.equal((await o.post('/api/owner/settings', { allowed_emails: 'guest@partner.edu.sa' })).s, 200);
  assert.equal((await reg('guest@partner.edu.sa')).j.ok, true);
  assert.equal((await o.post('/api/owner/settings', { idle_minutes: '1' })).s, 400);
  assert.equal((await o.post('/api/owner/settings', { registration_open: '0' })).s, 200);
  assert.equal((await reg('441000005@tvtc.edu.sa')).j.code, 'closed');
  await o.post('/api/owner/settings', { registration_open: '1' });
  const tr = await registerAndVerify(e, T2); await tr.post('/api/auth/login', { email: T2, password: PW });
  assert.equal((await o.post('/api/owner/settings', { maintenance: '1', maintenance_msg: 'صيانة حتى المساء' })).s, 200);
  assert.equal((await tr.req('/api/me')).s, 503); assert.match((await tr.req('/')).text, /صيانة حتى المساء/);
  assert.equal((await client(e, '13.1.1.1').post('/api/auth/login', { email: T2, password: PW })).j.code, 'maintenance');
  assert.equal((await o.req('/api/me')).s, 200); assert.equal((await o.req('/')).s, 200);    // owners keep access
});
test('audit log: records actions without secrets, is append-only and verifies its chain', async () => {
  const e = env(), o = await ownerClient(e); await registerAndVerify(e, T1);
  const a = await o.req('/api/owner/audit');
  const actions = a.j.items.map(x => x.action);
  for (const x of ['reset_request', 'password_reset', 'login', 'register', 'verify_email']) assert.ok(actions.includes(x), x);
  assert.ok(!JSON.stringify(a.j).includes(PW)); assert.equal(a.j.integrity.ok, true);
  assert.throws(() => e.DB._db.exec('UPDATE audit SET result=\'x\''), /append-only/);
  assert.throws(() => e.DB._db.exec('DELETE FROM audit'), /append-only/);
  e.DB._db.exec('DROP TRIGGER audit_no_update'); e.DB._db.exec('UPDATE audit SET result=\'forged\' WHERE id=2');
  const after = (await o.req('/api/owner/audit')).j.integrity; assert.equal(after.ok, false); assert.deepEqual(after.bad, [2]);
  assert.ok((await o.req('/api/owner/overview')).j.alerts.some(x => x.includes('سجل التدقيق')));
});
test('tickets and projects: each user sees only their own; staff answer; owners view all projects', async () => {
  const e = env(), o = await ownerClient(e);
  const a = await registerAndVerify(e, T1); await a.post('/api/auth/login', { email: T1, password: PW });
  const b = await registerAndVerify(e, T2, 'Trainee Two'); await b.post('/api/auth/login', { email: T2, password: PW });
  const no = (await a.post('/api/tickets', { name: 'A', title: 'Meter', desc: 'no reading', board: 'B4', email: 'spoof@x.org' })).j.no;
  assert.equal((await e.DB.prepare('SELECT email FROM tickets WHERE no=?').bind(no).first()).email, T1);
  assert.equal((await b.req('/api/tickets/mine')).j.items.length, 0);
  assert.equal((await b.req('/api/staff/tickets')).s, 403);
  assert.equal((await o.post('/api/staff/tickets/update', { no, status: 'solved', reply: 'Turn the dial' })).s, 200);
  assert.equal((await a.req('/api/tickets/mine')).j.items[0].replies[0].text, 'Turn the dial');
  assert.equal((await a.req('/api/projects', { method: 'PUT', body: { board: 'B4', name: 'LED', data: { v: 2, comps: [] } } })).s, 200);
  assert.equal((await a.req('/api/projects', { method: 'PUT', body: { board: 'B9', name: 'x', data: {} } })).s, 400);
  assert.equal((await b.req('/api/projects')).j.items.length, 0);
  assert.equal((await a.req('/api/projects')).j.items[0].name, 'LED');
  const all = (await o.req('/api/owner/projects')).j.items; assert.equal(all.length, 1);
  assert.deepEqual((await o.req(`/api/owner/project?user=${all[0].user_id}&board=B4&name=LED`)).j.data, { v: 2, comps: [] });
  assert.equal((await a.req('/api/projects', { method: 'DELETE', body: { board: 'B4', name: 'LED' } })).s, 200);
  assert.equal((await a.req('/api/projects')).j.items.length, 0);
});
test('owner dashboard data: overview, exports (CSV-injection safe), backup without secrets, error reports', async () => {
  const e = env(), o = await ownerClient(e), t = await registerAndVerify(e, T1, '=HYPERLINK("x")');
  await t.post('/api/auth/login', { email: T1, password: PW }); await t.post('/api/errors', { msg: 'TypeError: x', build: 'abc', board: 'B4' });
  const ov = (await o.req('/api/owner/overview')).j;
  assert.equal(ov.users.total, 3); assert.equal(ov.users.active, 3); assert.ok(ov.sessions >= 2); assert.equal(ov.errors24, 1); assert.equal(ov.system.audit.ok, true);
  const users = (await o.req('/api/owner/export?what=users')).j.csv; assert.match(users, /"'=HYPERLINK/);
  const bk = (await o.req('/api/owner/backup')).j; assert.equal(bk.users.length, 3);
  assert.ok(!JSON.stringify(bk).includes('pbkdf2') && !('pw_hash' in bk.users[0]));
  assert.equal((await o.req('/api/owner/errors')).j.items[0].msg, 'TypeError: x');
  assert.equal((await o.req('/api/owner/logins?failed=1')).s, 200);
});
test('AI assistant: needs a session and a key; request checked; key never returned', async () => {
  const e = env(), t = await registerAndVerify(e, T1); await t.post('/api/auth/login', { email: T1, password: PW });
  assert.equal((await t.post('/api/ai', { messages: [{ role: 'user', content: 'hi' }] })).s, 503);
  const e2 = env({ ANTHROPIC_API_KEY: 'secret-key' }), t2 = await registerAndVerify(e2, T1); await t2.post('/api/auth/login', { email: T1, password: PW });
  assert.equal((await t2.post('/api/ai', { messages: [{ role: 'system', content: 'x' }] })).s, 400);
  const r = await t2.post('/api/ai', { messages: [{ role: 'user', content: 'Ohm?' }] }); assert.equal(r.j.text, 'answer'); assert.ok(!r.text.includes('secret-key'));
  assert.equal((await client(e2).post('/api/ai', { messages: [{ role: 'user', content: 'hi' }] })).s, 401);
});
test('without e-mail configured, sign-up and recovery say so instead of pretending', async () => {
  const e = env({ RESEND_API_KEY: '' }), c = client(e);
  assert.equal((await c.post('/api/auth/register', { name: 'Trainee', email: T1, password: PW, confirm: PW, terms: true })).j.code, 'mail');
  assert.equal((await c.post('/api/auth/forgot', { email: OWNER })).j.code, 'mail');
});
test('daily clean-up removes expired sessions, links, counters and stale unverified sign-ups', async () => {
  const e = env(), c = client(e);
  await c.post('/api/auth/register', { name: 'Never Verified', email: T2, password: PW, confirm: PW, terms: true });
  await e.DB.prepare('UPDATE users SET created_at=0 WHERE email=?').bind(T2).run();
  await e.DB.prepare('UPDATE tokens SET expires_at=0').run();
  await worker.scheduled({}, e);
  assert.equal(await e.DB.prepare('SELECT id FROM users WHERE email=?').bind(T2).first(), null);
  assert.equal((await e.DB.prepare('SELECT COUNT(*) n FROM users WHERE role=\'owner\'').first()).n, 2);
});
test('sign-up is rate limited per address after five valid requests', async () => {
  const e = env(), c = client(e, '20.0.0.1');
  for (let i = 0; i < 5; i++) assert.equal((await c.post('/api/auth/register', { name: 'Trainee', email: `44100010${i}@tvtc.edu.sa`, password: PW, confirm: PW, terms: true })).s, 200);
  assert.equal((await c.post('/api/auth/register', { name: 'Trainee', email: '441000109@tvtc.edu.sa', password: PW, confirm: PW, terms: true })).j.code, 'rate_limited');
});
test('content: owners store videos, hidden items, tutorials and an announcement; everyone signed in reads; bad input refused', async () => {
  const e = env(), o = await ownerClient(e), t = await registerAndVerify(e, T1); await t.post('/api/auth/login', { email: T1, password: PW });
  const vid = { 'exp:ohm': { url: 'https://media.lab.test/ohm.mp4', source: 'Original recording by the owners' } };
  assert.equal((await o.post('/api/owner/content', { key: 'videos', value: vid })).s, 200);
  assert.equal((await o.post('/api/owner/content', { key: 'hidden_parts', value: ['IGBT'] })).s, 200);
  assert.equal((await o.post('/api/owner/content', { key: 'announcement', value: { on: true, text: 'اختبار يوم الأحد' } })).s, 200);
  assert.equal((await o.post('/api/owner/content', { key: 'custom', value: [{ id: 'c1', title: 'Safety', level: '', body: 'Never touch mains.', steps: ['Read', 'Check'] }] })).s, 200);
  const r = (await t.req('/api/content')).j;
  assert.deepEqual(r.videos, vid); assert.deepEqual(r.hidden_parts, ['IGBT']); assert.equal(r.announcement.text, 'اختبار يوم الأحد'); assert.equal(r.custom[0].title, 'Safety');
  for (const bad of [{ key: 'videos', value: { 'exp:ohm': { url: 'javascript:alert(1)', source: 'x y' } } }, { key: 'videos', value: { 'exp:ohm': { url: 'https://x.test/v.mp4', source: '' } } },
    { key: 'videos', value: { '<script>': { url: 'https://x.test/v.mp4', source: 'ok ok' } } }, { key: 'hidden_parts', value: ['../../x'] }, { key: 'announcement', value: { on: 'yes', text: '' } },
    { key: 'custom', value: [{ id: 'c1', title: 'x', body: 'y', steps: [], extra: 1 }] }, { key: 'settings', value: {} }])
    assert.equal((await o.post('/api/owner/content', bad)).s, 400, JSON.stringify(bad).slice(0, 60));
  assert.equal((await t.post('/api/owner/content', { key: 'hidden_parts', value: [] })).s, 403);
  assert.ok((await o.req('/api/owner/audit')).j.items.some(x => x.action === 'content_change' && x.target === 'videos'));
  assert.equal((await o.req('/api/owner/backup')).j.content.length, 4);
});
test('admins: dashboard and content rights, cannot touch owners or other admins, cannot grant admin; owners can', async () => {
  const e = env(), o = await ownerClient(e);
  assert.equal((await o.post('/api/owner/users/add', { name: 'Lab Admin', email: 'admin1@school.edu.sa', role: 'admin' })).s, 201);
  const tok = linkIn('admin1@school.edu.sa', /reset=([0-9a-f]{64})/), a = client(e, '30.0.0.1');
  await a.post('/api/auth/reset', { token: tok, password: PW, confirm: PW }); assert.equal((await a.post('/api/auth/login', { email: 'admin1@school.edu.sa', password: PW })).j.role, 'admin');
  assert.equal((await a.req('/owner')).s, 200); assert.equal((await a.req('/api/owner/overview')).s, 200); assert.equal((await a.req('/api/staff/tickets')).s, 200);
  assert.equal((await a.post('/api/owner/content', { key: 'hidden_parts', value: ['IGBT'] })).s, 200);
  assert.equal((await a.post('/api/owner/users/update', { id: 1, status: 'suspended' })).j.code, 'protected');
  assert.equal((await a.post('/api/owner/users/add', { name: 'Admin Two', email: 'admin2@school.edu.sa', role: 'admin' })).s, 201);
  const id2 = (await e.DB.prepare('SELECT id, role FROM users WHERE email=?').bind('admin2@school.edu.sa').first());
  assert.equal(id2.role, 'trainee');                                                          // an admin cannot grant admin
  await o.post('/api/owner/users/update', { id: id2.id, role: 'admin' });
  assert.equal((await a.post('/api/owner/users/update', { id: id2.id, status: 'suspended' })).j.code, 'protected');
  assert.equal((await a.post('/api/owner/users/delete', { id: id2.id })).j.code, 'protected');
  assert.equal((await o.post('/api/owner/users/update', { id: id2.id, role: 'owner' })).j.code, 'role');   // nobody grants owner
  assert.equal((await o.post('/api/owner/users/update', { id: id2.id, status: 'suspended' })).s, 200);
});
test('capacity: at most max_active_users trainees/supervisors signed in at once (default 60); owners exempt; closing frees a place', async () => {
  const e = env(); await e.DB.prepare('UPDATE settings SET value=\'3\' WHERE key=\'max_active_users\'').run();
  const users = [];
  for (let i = 0; i < 4; i++) { const m = `44100020${i}@tvtc.edu.sa`; await registerAndVerify(e, m); users.push(m); }
  const cs = [];
  for (let i = 0; i < 3; i++) { const c = client(e, `40.0.0.${i}`); assert.equal((await c.post('/api/auth/login', { email: users[i], password: PW })).s, 200); cs.push(c); }
  const late = client(e, '40.0.0.9'), r = await late.post('/api/auth/login', { email: users[3], password: PW });
  assert.equal(r.s, 503); assert.equal(r.j.code, 'capacity'); assert.match(r.j.error, /ممتلئ/);
  assert.equal((await cs[0].post('/api/auth/login', { email: users[0], password: PW })).s, 200);  // already inside: a new device is fine
  assert.equal((await (await ownerClient(e)).req('/api/me')).s, 200);                         // owners are never blocked
  await cs[1].post('/api/auth/logout', {});
  assert.equal((await late.post('/api/auth/login', { email: users[3], password: PW })).s, 200);
  await e.DB.prepare('UPDATE sessions SET last_seen=?').bind(Date.now() - 6 * 60e3).run();      // pages closed for 5+ minutes
  const c5 = client(e, '40.0.0.10'); await registerAndVerify(e, '441000299@tvtc.edu.sa');
  assert.equal((await c5.post('/api/auth/login', { email: '441000299@tvtc.edu.sa', password: PW })).s, 200);
  assert.equal((await env().DB.prepare('SELECT value FROM settings WHERE key=\'max_active_users\'').first()).value, '60');
  assert.equal((await (await ownerClient(e)).post('/api/owner/settings', { max_active_users: '0' })).s, 400);
});
test('ADMIN_SEED secret: first passwords for owners and new admin accounts without e-mail; applied once; weak entries skipped', async () => {
  const seed = JSON.stringify([{ email: OWNER, name: 'x', password: 'Owner-start-2027' }, { email: 'dev@lab.test', name: 'Developer', password: 'Admin-start-2027' }, { email: 'weak@lab.test', password: '123' }]);
  const e = env({ ADMIN_SEED: seed, RESEND_API_KEY: '' }), c = client(e, '50.0.0.1');
  assert.equal((await c.post('/api/auth/login', { email: OWNER, password: 'Owner-start-2027' })).j.role, 'owner');
  const d = client(e, '50.0.0.2'); assert.equal((await d.post('/api/auth/login', { email: 'dev@lab.test', password: 'Admin-start-2027' })).j.role, 'admin');
  assert.equal(await e.DB.prepare('SELECT id FROM users WHERE email=?').bind('weak@lab.test').first(), null);
  await c.post('/api/auth/password', { current: 'Owner-start-2027', password: 'Changed-pass-2028', confirm: 'Changed-pass-2028' });
  assert.equal((await client(e, '50.0.0.3').post('/api/auth/login', { email: OWNER, password: 'Changed-pass-2028' })).s, 200);   // not overwritten by the seed again
  const log = (await c.req('/api/owner/audit')).j.items.filter(x => x.action === 'seed_accounts');
  assert.equal(log.length, 1); assert.ok(!JSON.stringify(log).includes('start-2027'));
});
