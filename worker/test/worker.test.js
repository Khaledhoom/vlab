// Behaviour tests of the site backend against the real migration schema (in-memory SQLite) and a captured mailbox.
// Accounts: created by owners/admins (user name + generated password), changed at first sign-in, e-mail optional.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { totp, audit, auditIntegrity } from '../src/core.js';
import { openD1 as d1 } from '../node/d1.mjs';
import { createHash } from 'node:crypto';

const PWO = 'Owner-pass-2026x', PW = 'Lab-pass-2026x', PW2 = 'New-pass-2027y';
const SEED = JSON.stringify([{ username: 'rakan', password: PWO }, { username: 'ali', password: PWO }]);
let outbox = [];
globalThis.fetch = async (url, init) => {
  const b = JSON.parse(init.body);
  if (String(url).includes('resend')) { outbox.push(b); return new Response('{"id":"m"}'); }
  return new Response(JSON.stringify({ content: [{ type: 'text', text: 'answer' }] }));
};
const ASSETS = { fetch: async r => new Response(`<!doctype html><title>${new URL(r.url).pathname}</title>`, { headers: { 'content-type': 'text/html' } }) };
const env = (o = {}) => ({ DB: d1(), ASSETS, RESEND_API_KEY: 'k', MAIL_FROM: 'Lab <no-reply@lab.test>', SITE_URL: 'https://lab.test', PW_STAGES: '2', PW_ITER: '1000', ADMIN_SEED: SEED, ...o });
const linkIn = (to, re) => { const m = outbox.filter(x => x.to.includes(to)).map(x => re.exec(x.text)).filter(Boolean).pop(); return m && m[1]; };
let ipn = 0;
function client(e, ipAddr = `1.1.${(ipn = (ipn + 1) % 250)}.1`) {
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
async function ownerClient(e, username = 'rakan') { const c = client(e); assert.equal((await c.post('/api/auth/login', { username, password: PWO })).s, 200); return c; }
async function addUser(e, o, username, role = 'trainee', extra = {}) {
  const r = await o.post('/api/owner/users/add', { name: 'Trainee ' + username, username, role, ...extra }); assert.equal(r.s, 201, JSON.stringify(r.j)); return r.j.password;
}
async function firstLogin(e, username, temp, pw = PW) {          // sign in with the given password and replace it
  const c = client(e), r = await c.post('/api/auth/login', { username, password: temp });
  assert.equal(r.s, 200); assert.equal(r.j.must_change, true);
  assert.equal((await c.post('/api/auth/password', { current: temp, password: pw, confirm: pw, terms: true })).s, 200);
  return c;
}
async function trainee(e, o, username = 'student1', role = 'trainee', extra = {}) { return firstLogin(e, username, await addUser(e, o, username, role, extra)); }

test('nothing is reachable before signing in; pages and security headers', async () => {
  const e = env(), c = client(e);
  const home = await c.req('/'); assert.equal(home.s, 302); assert.equal(home.h.get('location'), '/login');
  assert.equal((await c.req('/owner')).h.get('location'), '/login');
  const login = await c.req('/login'); assert.equal(login.s, 200); assert.match(login.text, /login\.html/);
  const csp = login.h.get('content-security-policy');
  assert.match(csp, /frame-ancestors 'none'/); assert.match(csp, /connect-src 'self';/); assert.match(csp, /media-src 'self' https: data:;/); assert.equal(login.h.get('x-frame-options'), 'DENY');
  assert.match(csp, /script-src 'self';/); assert.doesNotMatch(csp, /unsafe-inline' blob/);    // site pages: no inline handlers, scripts by hash only
  assert.equal((await c.req('/terms')).s, 200); assert.equal((await c.req('/wp-admin')).s, 404); assert.equal((await c.req('/api/me')).s, 401);
  assert.notEqual((await c.post('/api/auth/register', { username: 'x', password: 'y' })).s, 200);   // no self sign-up: accounts are created by admins
  assert.equal((await e.DB.prepare('SELECT COUNT(*) n FROM users').first()).n, 2);
});
test('owners rakan and ali exist from the first deployment; ADMIN_SEED gives their first passwords (no forced change)', async () => {
  const bare = env({ ADMIN_SEED: '' }), rows = (await bare.DB.prepare('SELECT username, email, role, status, pw_hash FROM users ORDER BY id').all()).results;
  assert.deepEqual(rows.map(r => [r.username, r.email, r.role, r.status, r.pw_hash]), [['rakan', '446248065@tvtc.edu.sa', 'owner', 'active', null], ['ali', '446223482@tvtc.edu.sa', 'owner', 'active', null]]);
  assert.equal((await client(bare).post('/api/auth/login', { username: 'rakan', password: PWO })).s, 401);
  const e = env(), c = client(e), r = await c.post('/api/auth/login', { username: 'RAKAN', password: PWO });
  assert.equal(r.j.role, 'owner'); assert.equal(r.j.must_change, false); assert.equal((await c.req('/owner')).s, 200);
  const stored = (await e.DB.prepare('SELECT pw_hash FROM users WHERE username=\'rakan\'').first()).pw_hash;
  assert.match(stored, /^pbkdf2-sha256\$2x1000\$[0-9a-f]{32}\$[0-9a-f]{64}$/); assert.ok(!stored.includes(PWO));
});
test('admins create accounts: user name rules, unique, generated password shown once, e-mail optional', async () => {
  const e = env(), o = await ownerClient(e), add = b => o.post('/api/owner/users/add', { name: 'Trainee One', role: 'trainee', ...b });
  for (const username of ['ab', 'Ahmed@tvtc.edu.sa', 'has space', '-start', 'x'.repeat(33)]) assert.equal((await add({ username })).j.code, 'username', username);
  assert.equal((await add({ username: 'st1', name: 'ab' })).j.code, 'invalid');
  const r = await add({ username: 'St1' }); assert.equal(r.s, 201); assert.equal(r.j.username, 'st1');
  assert.match(r.j.password, /^[A-Za-z2-9]{4}-[A-Za-z2-9]{4}-[A-Za-z2-9]{4}$/); assert.match(r.j.password, /\d/);
  assert.equal((await add({ username: 'ST1' })).j.code, 'exists');
  assert.equal((await add({ username: 'st2', email: 'not-mail' })).j.code, 'email');
  assert.equal((await add({ username: 'st3', email: 'x@school.sa' })).s, 201); assert.equal((await add({ username: 'st4', email: 'X@school.sa' })).j.code, 'exists');
  const u = await e.DB.prepare('SELECT must_change, created_by, email, verified_at FROM users WHERE username=\'st3\'').first();
  assert.equal(u.must_change, 1); assert.equal(u.created_by, 'rakan'); assert.equal(u.email, 'x@school.sa'); assert.ok(u.verified_at);
  const pwds = new Set(); for (const n of ['a1x', 'a2x', 'a3x', 'a4x']) pwds.add((await add({ username: n })).j.password);
  assert.equal(pwds.size, 4);
  const log = (await o.req('/api/owner/audit')).j; assert.ok(log.items.some(x => x.action === 'user_add' && x.target === 'st1')); assert.ok(!JSON.stringify(log).includes(r.j.password));
});
test('first sign-in: the given password must be replaced (with the terms) before anything else works', async () => {
  const e = env(), o = await ownerClient(e), temp = await addUser(e, o, 'student1'), c = client(e);
  const r = await c.post('/api/auth/login', { username: 'student1', password: temp }); assert.equal(r.j.must_change, true); assert.equal(r.j.terms, false);
  assert.equal((await c.req('/')).h.get('location'), '/login?change=1'); assert.equal((await c.req('/login')).s, 200);
  assert.equal((await c.req('/api/me')).j.user.must_change, 1);
  for (const p of ['/api/projects', '/api/tickets/mine', '/api/content']) assert.equal((await c.req(p)).j.code, 'must_change', p);
  assert.equal((await c.post('/api/tickets', { title: 'x', desc: 'y' })).j.code, 'must_change');
  assert.equal((await c.post('/api/auth/password', { current: temp, password: PW, confirm: PW })).j.code, 'terms');
  assert.equal((await c.post('/api/auth/password', { current: temp, password: temp, confirm: temp, terms: true })).j.code, 'password');
  assert.equal((await c.post('/api/auth/password', { current: 'wrong-1234x', password: PW, confirm: PW, terms: true })).j.code, 'current');
  assert.equal((await c.post('/api/auth/password', { current: temp, password: 'student1-pw-9', confirm: 'student1-pw-9', terms: true })).j.code, 'password');
  assert.equal((await c.post('/api/auth/password', { current: temp, password: PW, confirm: PW, terms: true })).s, 200);
  assert.equal((await c.req('/')).s, 200); assert.equal((await c.req('/api/projects')).s, 200);
  const again = await client(e).post('/api/auth/login', { username: 'student1', password: PW }); assert.equal(again.j.must_change, false); assert.equal(again.j.terms, true);
  assert.equal((await client(e).post('/api/auth/login', { username: 'student1', password: temp })).s, 401);
});
test('sign-in: generic errors, failures logged, lockout after 5, suspended refused', async () => {
  const e = env(), o = await ownerClient(e); await trainee(e, o, 'student1');
  const c = client(e);
  assert.equal((await c.post('/api/auth/login', { username: 'nobody', password: PW })).j.error, (await c.post('/api/auth/login', { username: 'student1', password: 'Wrong-pass-1' })).j.error);
  for (let i = 0; i < 4; i++) await c.post('/api/auth/login', { username: 'student1', password: 'Wrong-pass-1' });
  assert.equal((await c.post('/api/auth/login', { username: 'student1', password: PW })).s, 429);
  assert.ok((await e.DB.prepare('SELECT COUNT(*) n FROM login_log WHERE ok=0 AND ident=\'student1\'').first()).n >= 5);
  const e2 = env(), o2 = await ownerClient(e2), t = await trainee(e2, o2, 'student1'), id = (await e2.DB.prepare('SELECT id FROM users WHERE username=\'student1\'').first()).id;
  assert.equal((await o2.post('/api/owner/users/update', { id, status: 'suspended' })).s, 200);
  assert.equal((await t.req('/api/me')).s, 401); assert.equal((await client(e2).post('/api/auth/login', { username: 'student1', password: PW })).j.code, 'suspended');
});
test('sessions: __Host- cookie HttpOnly/Secure/SameSite=Strict, new id per sign-in, idle timeout, sign-out everywhere', async () => {
  const e = env(), o = await ownerClient(e), c = await trainee(e, o, 'student1');
  const r = await c.post('/api/auth/login', { username: 'student1', password: PW });
  assert.match(r.h.get('set-cookie'), /^__Host-vlab_s=[0-9a-f]{64}; Path=\/; HttpOnly; SameSite=Strict; Secure$/);   // ends with the browser unless remembered
  const rem = await client(e).post('/api/auth/login', { username: 'student1', password: PW, remember: true });
  assert.match(rem.h.get('set-cookie'), /; Max-Age=2592000; Secure$/);
  const remSid = createHash('sha256').update(rem.h.get('set-cookie').split(';')[0].split('=')[1]).digest('hex');
  const first = c.cookie; await c.post('/api/auth/login', { username: 'student1', password: PW }); assert.notEqual(c.cookie, first);
  const other = client(e); other.cookie = first; assert.equal((await other.req('/api/me')).s, 200);
  await e.DB.prepare('UPDATE settings SET value=\'5\' WHERE key=\'idle_minutes\'').run();
  await e.DB.prepare('UPDATE sessions SET last_seen=? WHERE id=?').bind(Date.now() - 6 * 60e3, createHash('sha256').update(first.split('=')[1]).digest('hex')).run();
  assert.equal((await other.req('/api/me')).s, 401); assert.equal((await c.req('/api/me')).s, 200);
  await e.DB.prepare('UPDATE sessions SET last_seen=? WHERE id=?').bind(Date.now() - 6 * 60e3, remSid).run();   // a remembered trainee session outlives the idle limit
  const rc = client(e); rc.cookie = rem.h.get('set-cookie').split(';')[0]; assert.equal((await rc.req('/api/me')).s, 200);
  const om = await client(e).post('/api/auth/login', { username: 'rakan', password: PWO, remember: true });
  assert.doesNotMatch(om.h.get('set-cookie'), /Max-Age/);                                          // owners are never remembered
  const d = client(e); await d.post('/api/auth/login', { username: 'student1', password: PW });
  assert.equal((await c.post('/api/auth/logout-all', {})).s, 200); assert.equal((await d.req('/api/me')).s, 401); assert.equal(c.cookie, '');
});
test('e-mail added later: verified by link, then sign-in by e-mail and self-service recovery; without e-mail no recovery mail', async () => {
  const e = env(), o = await ownerClient(e), c = await trainee(e, o, 'student1');
  outbox = [];
  assert.deepEqual((await client(e).post('/api/auth/forgot', { username: 'student1' })).j, { ok: true }); assert.equal(outbox.length, 0);
  assert.equal((await c.post('/api/auth/email', { email: 'bad' })).j.code, 'email');
  assert.equal((await c.post('/api/auth/email', { email: '441000001@tvtc.edu.sa' })).s, 200);
  assert.equal((await client(e).post('/api/auth/login', { username: '441000001@tvtc.edu.sa', password: PW })).s, 401);   // not verified yet
  const tok = linkIn('441000001@tvtc.edu.sa', /verify\?token=([0-9a-f]{64})/);
  assert.equal((await c.req('/verify?token=' + tok)).h.get('location'), '/login?m=verified');
  assert.equal((await c.req('/verify?token=' + tok)).h.get('location'), '/login?m=badlink');
  assert.equal((await client(e).post('/api/auth/login', { username: '441000001@tvtc.edu.sa', password: PW })).s, 200);
  const x = client(e); await x.post('/api/auth/forgot', { username: 'student1' }); const old = linkIn('441000001@tvtc.edu.sa', /reset=([0-9a-f]{64})/);
  await x.post('/api/auth/forgot', { username: '441000001@tvtc.edu.sa' }); const rt = linkIn('441000001@tvtc.edu.sa', /reset=([0-9a-f]{64})/);
  assert.notEqual(old, rt);
  assert.equal((await x.post('/api/auth/reset', { token: rt, password: 'weak', confirm: 'weak' })).j.code, 'password');
  assert.equal((await x.post('/api/auth/reset', { token: rt, password: PW2, confirm: PW2 })).s, 200);
  assert.equal((await x.post('/api/auth/reset', { token: rt, password: PW2, confirm: PW2 })).j.code, 'badlink');
  assert.equal((await x.post('/api/auth/reset', { token: old, password: PW2, confirm: PW2 })).j.code, 'badlink');
  assert.equal((await c.req('/api/me')).s, 401); assert.equal((await client(e).post('/api/auth/login', { username: 'student1', password: PW2 })).s, 200);
  const t2 = await trainee(e, o, 'student2'); assert.equal((await t2.post('/api/auth/email', { email: '441000001@TVTC.edu.sa' })).j.code, 'exists');
  const ex = await e.DB.prepare('SELECT COUNT(*) n FROM audit WHERE action IN (\'email_add\', \'email_verify\', \'password_reset\')').first(); assert.equal(ex.n, 3);
});
test('admins issue a new temporary password; the old one stops working and sessions end', async () => {
  const e = env(), o = await ownerClient(e), c = await trainee(e, o, 'student1'), id = (await e.DB.prepare('SELECT id FROM users WHERE username=\'student1\'').first()).id;
  const r = await o.post('/api/owner/users/password', { id }); assert.equal(r.s, 200); assert.equal(r.j.username, 'student1');
  assert.equal((await c.req('/api/me')).s, 401); assert.equal((await client(e).post('/api/auth/login', { username: 'student1', password: PW })).s, 401);
  await firstLogin(e, 'student1', r.j.password, PW2);
  assert.equal((await o.post('/api/owner/users/password', { id: 1 })).j.code, 'protected');
  assert.ok(!JSON.stringify((await o.req('/api/owner/audit')).j).includes(r.j.password));
});
test('admins edit user name and e-mail (an admin-set e-mail counts as verified)', async () => {
  const e = env(), o = await ownerClient(e); await trainee(e, o, 'student1'); const id = (await e.DB.prepare('SELECT id FROM users WHERE username=\'student1\'').first()).id;
  assert.equal((await o.post('/api/owner/users/update', { id, username: 'ali' })).j.code, 'exists');
  assert.equal((await o.post('/api/owner/users/update', { id, username: 'bad name' })).j.code, 'username');
  assert.equal((await o.post('/api/owner/users/update', { id, username: 'student.one', email: 'one@school.sa' })).s, 200);
  assert.equal((await client(e).post('/api/auth/login', { username: 'one@school.sa', password: PW })).s, 200);
  assert.equal((await client(e).post('/api/auth/login', { username: 'student.one', password: PW })).s, 200);
  assert.equal((await o.post('/api/owner/users/update', { id, email: '' })).s, 200);
  assert.equal((await e.DB.prepare('SELECT email FROM users WHERE id=?').bind(id).first()).email, null);
});
test('two-step verification (TOTP) for owners and admins: setup, enable, codes not replayable; trainees refused', async () => {
  const e = env(), o = await ownerClient(e);
  const s = (await o.post('/api/auth/totp/setup', {})).j; assert.match(s.uri, /^otpauth:\/\/totp\/VLab:rakan/);
  const step = Math.floor(Date.now() / 30000);
  assert.equal((await o.post('/api/auth/totp/enable', { code: '000000' })).s, 400);
  assert.equal((await o.post('/api/auth/totp/enable', { code: await totp(s.secret, step) })).s, 200);
  const c = client(e), r = await c.post('/api/auth/login', { username: 'rakan', password: PWO }); assert.equal(r.j.mfa, true); assert.equal(c.cookie, '');
  assert.equal((await c.post('/api/auth/mfa', { ticket: r.j.ticket, code: await totp(s.secret, step) })).s, 401);
  const r2 = await c.post('/api/auth/login', { username: 'rakan', password: PWO });
  assert.equal((await c.post('/api/auth/mfa', { ticket: r2.j.ticket, code: await totp(s.secret, step + 1) })).s, 200);
  const t = await trainee(e, o); assert.equal((await t.post('/api/auth/totp/setup', {})).s, 403);
});
test('cross-site requests are refused (custom header and origin)', async () => {
  const e = env(), o = await ownerClient(e), c = await trainee(e, o);
  assert.equal((await c.req('/api/tickets', { method: 'POST', body: { title: 'x', desc: 'y' }, headers: { 'x-vlab': '' } })).s, 403);
  assert.equal((await c.req('/api/tickets', { method: 'POST', body: { title: 'x', desc: 'y' }, headers: { origin: 'https://evil.test' } })).s, 403);
  assert.equal((await c.req('/api/tickets', { method: 'POST', body: { title: 'x', desc: 'y' } })).s, 201);
});
test('owners/admins only: trainees and supervisors are refused and the attempt is audited', async () => {
  const e = env(), o = await ownerClient(e), t = await trainee(e, o, 'sup1', 'supervisor');
  for (const p of ['/api/owner/overview', '/api/owner/users', '/api/owner/audit', '/api/owner/backup']) assert.equal((await t.req(p)).s, 403, p);
  assert.equal((await t.post('/api/owner/users/update', { id: 1, status: 'suspended' })).s, 403); assert.equal((await t.req('/owner')).s, 404);
  assert.equal((await t.req('/api/staff/tickets')).s, 200);
  assert.ok((await e.DB.prepare('SELECT COUNT(*) n FROM audit WHERE action=\'forbidden\' AND actor=\'sup1\'').first()).n >= 5);
});
test('owner accounts are protected; roles, suspension, deletion with retention, sessions management', async () => {
  const e = env(), o = await ownerClient(e), t = await trainee(e, o);
  for (const b of [{ id: 2, status: 'suspended' }, { id: 2, role: 'trainee' }, { id: 1, name: 'x y z' }]) assert.equal((await o.post('/api/owner/users/update', b)).j.code, 'protected');
  assert.equal((await o.post('/api/owner/users/delete', { id: 2 })).j.code, 'protected');
  const id = (await e.DB.prepare('SELECT id FROM users WHERE username=\'student1\'').first()).id;
  assert.equal((await o.post('/api/owner/users/update', { id, role: 'owner' })).j.code, 'role');
  assert.equal((await o.post('/api/owner/users/update', { id, role: 'supervisor' })).s, 200); assert.equal((await t.req('/api/me')).s, 401);
  await t.post('/api/auth/login', { username: 'student1', password: PW }); assert.equal((await t.req('/api/staff/tickets')).s, 200);
  assert.ok((await o.req('/api/owner/sessions')).j.items.some(x => x.username === 'student1'));
  assert.ok((await o.post('/api/owner/sessions/revoke-all', {})).j.ended >= 1); assert.equal((await t.req('/api/me')).s, 401); assert.equal((await o.req('/api/me')).s, 200);
  await t.post('/api/auth/login', { username: 'student1', password: PW }); await t.post('/api/tickets', { title: 'kept', desc: 'kept after deletion' });
  await t.req('/api/projects', { method: 'PUT', body: { board: 'B1', name: 'P', data: { v: 2 } } });
  assert.equal((await o.post('/api/owner/users/delete', { id })).s, 200);
  assert.deepEqual(await e.DB.prepare('SELECT username, email, status, pw_hash FROM users WHERE id=?').bind(id).first(), { username: `deleted-${id}`, email: null, status: 'deleted', pw_hash: null });
  assert.deepEqual(await e.DB.prepare('SELECT name, username, email, title FROM tickets WHERE user_id=?').bind(id).first(), { name: '(محذوف)', username: `deleted-${id}`, email: null, title: 'kept' });
  assert.equal((await e.DB.prepare('SELECT COUNT(*) n FROM login_log WHERE user_id=? AND ident<>?').bind(id, `deleted-${id}`).first()).n, 0, 'no typed name left in the sign-in log');
  assert.equal((await e.DB.prepare("SELECT COUNT(*) n FROM audit WHERE detail LIKE '%@%' OR target LIKE '%@%'").first()).n, 0, 'no e-mail address in the audit log');
  assert.equal((await e.DB.prepare('SELECT COUNT(*) n FROM projects WHERE user_id=?').bind(id).first()).n, 0);
  assert.equal((await t.post('/api/auth/login', { username: 'student1', password: PW })).s, 401);
});
test('admins: dashboard and content rights, cannot touch owners or other admins, cannot grant admin; owners can', async () => {
  const e = env(), o = await ownerClient(e), a = await trainee(e, o, 'admin1', 'admin');
  assert.equal((await a.req('/owner')).s, 200); assert.equal((await a.req('/api/owner/overview')).s, 200); assert.equal((await a.req('/api/staff/tickets')).s, 200);
  assert.equal((await a.post('/api/owner/content', { key: 'hidden_parts', value: ['IGBT'] })).s, 200);
  assert.equal((await a.post('/api/owner/users/update', { id: 1, status: 'suspended' })).j.code, 'protected');
  await a.post('/api/owner/users/add', { name: 'Admin Two', username: 'admin2', role: 'admin' });
  const a2 = await e.DB.prepare('SELECT id, role FROM users WHERE username=\'admin2\'').first(); assert.equal(a2.role, 'trainee');
  await o.post('/api/owner/users/update', { id: a2.id, role: 'admin' });
  for (const p of ['/api/owner/users/update', '/api/owner/users/delete', '/api/owner/users/password']) assert.equal((await a.post(p, { id: a2.id, status: 'suspended' })).j.code, 'protected', p);
  assert.equal((await a.post('/api/owner/users/logout', { id: a2.id })).j.code, 'protected');
  const sid = async u => (await e.DB.prepare('SELECT s.id FROM sessions s JOIN users u ON u.id=s.user_id WHERE u.username=? AND s.revoked=0').bind(u).first()).id;
  assert.equal((await a.post('/api/owner/sessions/revoke', { id: await sid('rakan') })).j.code, 'protected', 'an admin cannot end an owner\'s session');
  const t = await trainee(e, o, 'student9');
  await a.post('/api/owner/sessions/revoke-all', {});
  assert.equal((await o.req('/api/me')).s, 200, 'owners stay signed in'); assert.equal((await a.req('/api/me')).s, 200); assert.equal((await t.req('/api/me')).s, 401, 'trainees signed out');
  assert.equal((await o.post('/api/owner/users/update', { id: a2.id, status: 'suspended' })).s, 200);
});
test('projects: at most 60 per account', async () => {
  const e = env(), o = await ownerClient(e), t = await trainee(e, o);
  for (let i = 0; i < 60; i++) await e.DB.prepare('INSERT INTO projects (user_id, board, name, data, updated_at) SELECT id, \'B1\', ?, \'{}\', 0 FROM users WHERE username=\'student1\'').bind('p' + i).run();
  assert.equal((await t.req('/api/projects', { method: 'PUT', body: { board: 'B1', name: 'new', data: { v: 2 } } })).j.code, 'limit');
  assert.equal((await t.req('/api/projects', { method: 'PUT', body: { board: 'B1', name: 'p3', data: { v: 2 } } })).s, 200, 'an existing project can still be saved');
});
test('settings and maintenance mode; owners and admins keep access', async () => {
  const e = env(), o = await ownerClient(e), t = await trainee(e, o);
  assert.equal((await o.post('/api/owner/settings', { idle_minutes: '1' })).s, 400);
  assert.equal((await o.post('/api/owner/settings', { max_active_users: '0' })).s, 400);
  assert.equal((await o.post('/api/owner/settings', { maintenance: '1', maintenance_msg: 'صيانة حتى المساء' })).s, 200);
  assert.equal((await t.req('/api/me')).s, 503); assert.match((await t.req('/')).text, /صيانة حتى المساء/);
  assert.equal((await client(e).post('/api/auth/login', { username: 'student1', password: PW })).j.code, 'maintenance');
  assert.equal((await o.req('/api/me')).s, 200); assert.equal((await o.req('/')).s, 200);
});
test('capacity: at most max_active_users trainees/supervisors at once (default 60); owners exempt; closing frees a place', async () => {
  const e = env(), o = await ownerClient(e); assert.equal((await e.DB.prepare('SELECT value FROM settings WHERE key=\'max_active_users\'').first()).value, '60');
  for (let i = 0; i < 4; i++) await trainee(e, o, `cap${i}`);
  await e.DB.prepare('UPDATE sessions SET revoked=1 WHERE user_id IN (SELECT id FROM users WHERE role=\'trainee\')').run();
  await o.post('/api/owner/settings', { max_active_users: '3' });
  const cs = []; for (let i = 0; i < 3; i++) { const c = client(e); assert.equal((await c.post('/api/auth/login', { username: `cap${i}`, password: PW })).s, 200); cs.push(c); }
  const r = await client(e).post('/api/auth/login', { username: 'cap3', password: PW }); assert.equal(r.j.code, 'capacity'); assert.match(r.j.error, /ممتلئ/);
  assert.equal((await client(e).post('/api/auth/login', { username: 'cap0', password: PW })).s, 200);   // already inside: another device is fine
  assert.ok((await ownerClient(e, 'ali')).cookie.length > 0);
  await cs[1].post('/api/auth/logout', {}); assert.equal((await client(e).post('/api/auth/login', { username: 'cap3', password: PW })).s, 200);
  await e.DB.prepare('UPDATE sessions SET last_seen=?').bind(Date.now() - 6 * 60e3).run();
  assert.equal((await client(e).post('/api/auth/login', { username: 'cap1', password: PW })).s, 200);
  assert.equal((await o.req('/api/owner/overview')).j.cap, 3);
});
test('audit log: records actions by user name without secrets, is append-only and verifies its chain', async () => {
  const e = env(), o = await ownerClient(e); await trainee(e, o);
  const a = await o.req('/api/owner/audit'), actions = a.j.items.map(x => x.action);
  for (const x of ['seed_accounts', 'login', 'user_add', 'password_change']) assert.ok(actions.includes(x), x);
  assert.ok(a.j.items.some(x => x.actor === 'rakan')); assert.ok(!JSON.stringify(a.j).includes(PW)); assert.equal(a.j.integrity.ok, true);
  assert.throws(() => e.DB._db.exec('UPDATE audit SET result=\'x\''), /append-only/); assert.throws(() => e.DB._db.exec('DELETE FROM audit'), /append-only/);
  e.DB._db.exec('DROP TRIGGER audit_no_update'); e.DB._db.exec('UPDATE audit SET result=\'forged\' WHERE id=2');
  const after = (await o.req('/api/owner/audit')).j.integrity; assert.equal(after.ok, false); assert.deepEqual(after.bad, [2]);
  assert.ok((await o.req('/api/owner/overview')).j.alerts.some(x => x.includes('سجل التدقيق')));
});
test('tickets and projects: each user sees only their own; staff answer; owners view all projects', async () => {
  const e = env(), o = await ownerClient(e), a = await trainee(e, o, 'student1'), b = await trainee(e, o, 'student2');
  const no = (await a.post('/api/tickets', { name: 'A', title: 'Meter', desc: 'no reading', board: 'B4' })).j.no;
  assert.deepEqual(await e.DB.prepare('SELECT username, email FROM tickets WHERE no=?').bind(no).first(), { username: 'student1', email: null });
  assert.equal((await b.req('/api/tickets/mine')).j.items.length, 0); assert.equal((await b.req('/api/staff/tickets')).s, 403);
  assert.equal((await o.post('/api/staff/tickets/update', { no, status: 'solved', reply: 'Turn the dial' })).s, 200);
  assert.equal((await a.req('/api/tickets/mine')).j.items[0].replies.at(-1).text, 'Turn the dial');
  assert.equal((await a.req('/api/projects', { method: 'PUT', body: { board: 'B4', name: 'LED', data: { v: 2, comps: [] } } })).s, 200);
  assert.equal((await a.req('/api/projects', { method: 'PUT', body: { board: 'B9', name: 'x', data: {} } })).s, 400);
  assert.equal((await b.req('/api/projects')).j.items.length, 0); assert.equal((await a.req('/api/projects')).j.items[0].name, 'LED');
  const all = (await o.req('/api/owner/projects')).j.items; assert.equal(all[0].username, 'student1');
  assert.deepEqual((await o.req(`/api/owner/project?user=${all[0].user_id}&board=B4&name=LED`)).j.data, { v: 2, comps: [] });
  assert.equal((await a.req('/api/projects', { method: 'DELETE', body: { board: 'B4', name: 'LED' } })).s, 200); assert.equal((await a.req('/api/projects')).j.items.length, 0);
});
test('lesson videos: only for signed-in users, only well-formed names, cached privately', async () => {
  const e = env(), o = await ownerClient(e), a = await trainee(e, o, 'student1');
  assert.equal((await client(e, '10.8.0.1').req('/videos/ohmlaw.mp4')).s, 404, 'signed out');
  const r = await a.req('/videos/ohmlaw.mp4'); assert.equal(r.s, 200); assert.equal(r.h.get('cache-control'), 'private, max-age=3600');
  for (const bad of ['/videos/x.html', '/videos/ohm%2Flaw.mp4', '/videos/OHM.MP4', '/videos/ohmlaw.vtt']) assert.equal((await a.req(bad)).s, 404, bad);
});
test('races: simultaneous wrong passwords cannot pass the attempt limits; a stranger cannot lock the owner out; simultaneous audit writes keep one chain', async () => {
  const e = env(), o = await ownerClient(e); await trainee(e, o, 'student1');
  const one = await Promise.all(Array.from({ length: 15 }, (_, i) => client(e, '10.9.0.1').post('/api/auth/login', { username: 'student1', password: 'Wrong-pass-' + i })));
  assert.equal(one.filter(r => r.s === 401).length, 5, 'exactly five guesses from one address reach the password check');
  assert.equal(one.filter(r => r.s === 429).length, 10);
  assert.equal((await client(e, '10.9.0.1').post('/api/auth/login', { username: 'student1', password: PW })).s, 429, 'that address stays locked for the right password too');
  assert.equal((await client(e, '10.9.1.1').post('/api/auth/login', { username: 'student1', password: PW })).s, 200, 'the owner, elsewhere, still signs in');
  const many = await Promise.all(Array.from({ length: 70 }, (_, i) => client(e, `10.8.${i >> 2}.${i + 1}`).post('/api/auth/login', { username: 'student1', password: 'Wrong-pass-' + i })));
  assert.equal(many.filter(r => r.s === 401).length, 45, 'a spread-out attack stops at the account ceiling of 50 (5 already spent above)');
  const before = (await auditIntegrity(e)).rows;
  await Promise.all(Array.from({ length: 25 }, (_, i) => audit(e, { actor: 'race' }, 'race_test', String(i), 'ok')));
  const r = await auditIntegrity(e); assert.equal(r.rows, before + 25); assert.ok(r.ok, 'one unbroken chain: ' + r.bad.join(','));
  const last = await e.DB.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 1 OFFSET 3').first();
  await assert.rejects(e.DB.prepare('INSERT INTO audit (t, action, result, prev, hash) VALUES (1, \'fork\', \'ok\', ?, \'x\')').bind(last.prev).run(), /UNIQUE/, 'a second successor to one row is refused');
});
test('practical tests: results kept per account with every answer; staff see all; checked input; kept after deletion', async () => {
  const e = env(), o = await ownerClient(e), a = await trainee(e, o, 'student1'), b = await trainee(e, o, 'student2');
  const item = { l: 'Output voltage', u: 'V', th: 6.25, sim: 6.249, calc: '6.25', meas: '6.24', okC: true, okM: true };
  assert.equal((await a.post('/api/tests', { exp: 'vdiv', score: 100, started: Date.now() - 6e5, items: [item] })).s, 201);
  for (const bad of [{ exp: 'v d', score: 50, items: [item] }, { exp: 'vdiv', score: 101, items: [item] }, { exp: 'vdiv', score: 50.5, items: [item] }, { exp: 'vdiv', score: 50, items: [] }])
    assert.equal((await a.post('/api/tests', bad)).s, 400, JSON.stringify(bad));
  const mine = (await a.req('/api/tests/mine')).j.items; assert.equal(mine.length, 1); assert.equal(mine[0].items[0].meas, '6.24');
  assert.equal((await b.req('/api/tests/mine')).j.items.length, 0); assert.equal((await b.req('/api/staff/tests')).s, 403);
  const all = (await o.req('/api/staff/tests')).j.items; assert.equal(all[0].username, 'student1'); assert.equal(all[0].score, 100); assert.ok(all[0].t - all[0].started_at >= 6e5 - 1000);
  assert.match((await o.req('/api/owner/export?what=tests')).j.csv, /"student1","vdiv","100"/);
  const id = (await e.DB.prepare("SELECT id FROM users WHERE username='student1'").first()).id;
  assert.equal((await o.post('/api/owner/users/delete', { id })).s, 200);
  assert.equal((await o.req('/api/staff/tests')).j.items[0].username, `deleted-${id}`);
});
test('automatic support reply: maintenance guide answers, trainee confirms or escalates; admin-only and suggestions go to people', async () => {
  const e = env(), o = await ownerClient(e), a = await trainee(e, o, 'student1');
  await addUser(e, o, 'sup1', 'supervisor', { email: 'sup@lab.test' });            // staff with a confirmed e-mail get the notices
  const mails = () => outbox.filter(x => x.to.includes('sup@lab.test')).length, m0 = mails();
  let r = (await a.post('/api/tickets', { name: 'A', type: 'مشكلة في جهاز القياس', title: 'الملتيميتر لا يقرأ', desc: 'الجهاز يعطي صفر دائمًا', board: 'B4' })).j;
  assert.equal(r.status, 'auto'); assert.match(r.auto, /أدر القرص/); assert.equal(mails(), m0, 'no staff mail for an answered ticket');
  assert.equal((await a.req('/api/tickets/mine')).j.items[0].status, 'auto');
  assert.equal((await a.post('/api/tickets/confirm', { no: r.no, solved: true })).j.status, 'solved');
  assert.equal((await a.post('/api/tickets/confirm', { no: r.no, solved: false })).s, 409);
  r = (await a.post('/api/tickets', { name: 'A', type: 'مشكلة في البورد', title: 'LED does not light', desc: 'my LED stays dark', board: 'B4' })).j;
  assert.equal(r.status, 'auto'); assert.match(r.auto, /reversed/);
  const b = await trainee(e, o, 'student2'); assert.equal((await b.post('/api/tickets/confirm', { no: r.no, solved: false })).s, 404, 'only the owner of the ticket answers it');
  assert.equal((await a.post('/api/tickets/confirm', { no: r.no, solved: false, note: 'flipped it, still dark' })).j.status, 'new');
  assert.equal(mails(), m0 + 1, 'escalation e-mails the admins');
  const esc = (await o.req('/api/staff/tickets')).j.items.find(x => x.no === r.no); assert.equal(esc.status, 'new'); assert.match(esc.replies[1].text, /flipped it/);
  r = (await a.post('/api/tickets', { name: 'A', type: 'مشكلة تقنية', title: 'نسيت كلمة المرور', desc: 'ما عندي ايميل', board: 'B4' })).j;
  assert.equal(r.status, 'new'); assert.match(r.auto, /الإدارة/); assert.equal(mails(), m0 + 2, 'admin-only problems go to the admins with the explanation');
  r = (await a.post('/api/tickets', { name: 'A', type: 'اقتراح تطوير', title: 'الملتيميتر لا يقرأ', desc: 'اقتراح: لون أوضح', board: 'B4' })).j;
  assert.equal(r.status, 'new'); assert.equal(r.auto, ''); assert.equal(mails(), m0 + 3, 'suggestions always go to people');
  r = (await a.post('/api/tickets', { name: 'A', type: 'مشكلة تقنية', title: 'سؤال عن شيء نادر', desc: 'وصف لا يطابق أي شيء', board: 'B4' })).j;
  assert.equal(r.status, 'new'); assert.equal(r.auto, ''); assert.equal(mails(), m0 + 4, 'not covered: to the admins');
  const t0 = (await b.post('/api/tickets', { name: 'B', type: 'مشكلة تقنية', title: 'انصهر الفيوز', desc: 'فيوز منفذ A', board: 'B4' })).j.no;
  await e.DB.prepare('UPDATE tickets SET t=? WHERE no=?').bind(Date.now() - 8 * 864e5, t0).run(); await worker.scheduled({}, e);
  assert.equal((await e.DB.prepare('SELECT status FROM tickets WHERE no=?').bind(t0).first()).status, 'solved', 'undisputed automatic replies close after 7 days');
  assert.equal((await o.post('/api/staff/tickets/update', { no: t0, status: 'auto', reply: 'x' })).s, 400, 'staff cannot set the automatic status');
});
test('automatic support reply with the AI model: answers from the guide, escalates when it says so or fails', async () => {
  const sent = [], real = globalThis.fetch, e = env({ ANTHROPIC_API_KEY: 'k' });
  let answer = 'جرّب إعادة تحميل الصفحة.';
  globalThis.fetch = async (url, init) => { if (String(url).includes('anthropic')) { sent.push(JSON.parse(init.body)); return new Response(JSON.stringify({ content: [{ type: 'text', text: answer }] })); } return real(url, init); };
  try {
    const o = await ownerClient(e), a = await trainee(e, o, 'student1');
    let r = (await a.post('/api/tickets', { name: 'A', type: 'مشكلة تقنية', title: 'شيء غريب', desc: 'وصف عام بلا كلمات معروفة', board: 'B4' })).j;
    assert.equal(r.status, 'auto'); assert.match(r.auto, /إعادة تحميل/); assert.match(sent[0].system, /MAINTENANCE KNOWLEDGE/); assert.match(sent[0].system, /meter-fuse/);
    answer = 'ESCALATE';
    r = (await a.post('/api/tickets', { name: 'A', type: 'مشكلة تقنية', title: 'شيء آخر', desc: 'وصف عام', board: 'B4' })).j; assert.equal(r.status, 'new');
    answer = null; globalThis.fetch = async () => { throw new Error('down'); };
    r = (await a.post('/api/tickets', { name: 'A', type: 'مشكلة تقنية', title: 'شيء ثالث', desc: 'وصف عام', board: 'B4' })).j; assert.equal(r.status, 'new');
  } finally { globalThis.fetch = real; }
});
test('dashboard data: overview, exports (CSV-injection safe), backup without secrets, error reports', async () => {
  const e = env(), o = await ownerClient(e);
  await addUser(e, o, 'formula', 'trainee', { name: '=HYPERLINK("x")' }); const t = await trainee(e, o, 'student1');
  await t.post('/api/errors', { msg: 'TypeError: x', build: 'abc', board: 'B4' });
  const ov = (await o.req('/api/owner/overview')).j;
  assert.equal(ov.users.total, 4); assert.equal(ov.users.firstlogin, 1); assert.equal(ov.errors24, 1); assert.equal(ov.system.audit.ok, true);
  assert.match((await o.req('/api/owner/export?what=users')).j.csv, /"'=HYPERLINK/);
  const bk = (await o.req('/api/owner/backup')).j; assert.equal(bk.users.length, 4); assert.ok(!JSON.stringify(bk).includes('pbkdf2') && !('pw_hash' in bk.users[0]));
  assert.equal((await o.req('/api/owner/errors')).j.items[0].username, 'student1');
});
test('3D library: served to signed-in users only', async () => {
  const e = env(), o = await ownerClient(e);
  assert.equal((await client(e).req('/vendor/three.min.js')).s, 404);
  assert.equal((await o.req('/vendor/three.min.js')).s, 200);
});
test('AI assistant: needs a session and a key; request checked; key never returned', async () => {
  const e = env(), o = await ownerClient(e), t = await trainee(e, o);
  assert.equal((await t.post('/api/ai', { messages: [{ role: 'user', content: 'hi' }] })).s, 503);
  const e2 = env({ ANTHROPIC_API_KEY: 'secret-key' }), t2 = await trainee(e2, await ownerClient(e2));
  assert.equal((await t2.post('/api/ai', { messages: [{ role: 'system', content: 'x' }] })).s, 400);
  const r = await t2.post('/api/ai', { messages: [{ role: 'user', content: 'Ohm?' }] }); assert.equal(r.j.text, 'answer'); assert.ok(!r.text.includes('secret-key'));
  assert.equal((await client(e2).post('/api/ai', { messages: [{ role: 'user', content: 'hi' }] })).s, 401);
  // an OpenAI-compatible endpoint (a self-hosted FreeLLMAPI) when there is no Anthropic key
  const real = globalThis.fetch, seen = [];
  globalThis.fetch = async (url, init) => { seen.push([String(url), init.headers.authorization, JSON.parse(init.body)]); return new Response(JSON.stringify({ choices: [{ message: { content: 'free answer' } }] })); };
  try {
    const e3 = env({ LLM_BASE_URL: 'http://127.0.0.1:3001/v1/', LLM_API_KEY: 'free-key' }), o3 = await ownerClient(e3), t3 = await trainee(e3, o3);
    const me3 = (await t3.req('/api/me')).j; assert.equal(me3.ai, true); assert.equal(me3.ai_local, true, 'the lab is told the model is local, so it sends a compact prompt');
    const r3 = await t3.post('/api/ai', { messages: [{ role: 'user', content: 'Ohm?' }] }); assert.equal(r3.j.text, 'free answer'); assert.ok(!r3.text.includes('free-key'));
    const call = seen.find(x => x[0].includes('/chat/completions'));
    assert.equal(call[0], 'http://127.0.0.1:3001/v1/chat/completions'); assert.equal(call[1], 'Bearer free-key'); assert.equal(call[2].model, 'auto'); assert.ok(call[2].max_tokens <= 700, 'a local model writes short answers in time');
  } finally { globalThis.fetch = real; }
});
test('AI assistant: SSE streaming, local token/timeout config, and distinct error diagnostics', async () => {
  const real = globalThis.fetch;
  try {
    // 1. Default local max_tokens (384) and LLM_MAX_TOKENS override
    const seen = [];
    globalThis.fetch = async (url, init) => {
      seen.push(JSON.parse(init.body));
      return new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }), { headers: { 'content-type': 'application/json' } });
    };
    const eDef = env({ LLM_BASE_URL: 'http://127.0.0.1:8081/v1', LLM_API_KEY: 'k1' });
    const tDef = await trainee(eDef, await ownerClient(eDef));
    assert.equal((await tDef.post('/api/ai', { messages: [{ role: 'user', content: 'hi' }] })).s, 200);
    assert.equal(seen.at(-1).max_tokens, 384);

    const eCustom = env({ LLM_BASE_URL: 'http://127.0.0.1:8081/v1', LLM_API_KEY: 'k1', LLM_MAX_TOKENS: '512' });
    const tCustom = await trainee(eCustom, await ownerClient(eCustom));
    assert.equal((await tCustom.post('/api/ai', { messages: [{ role: 'user', content: 'hi' }] })).s, 200);
    assert.equal(seen.at(-1).max_tokens, 512);

    // 2. OpenAI-compatible SSE streaming
    globalThis.fetch = async (_url, init) => {
      const body = JSON.parse(init.body);
      assert.equal(body.stream, true);
      const sse = [
        'data: {"choices":[{"delta":{"content":"قانون "}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"أوم"}}]}\n\n',
        'data: [DONE]\n\n',
      ].join('');
      return new Response(sse, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    };
    const sRes = await tDef.post('/api/ai', { messages: [{ role: 'user', content: 'Ohm?' }], stream: true });
    assert.equal(sRes.s, 200);
    assert.ok(sRes.h.get('content-type').includes('text/event-stream'));
    assert.equal(sRes.h.get('x-content-type-options'), 'nosniff');
    const deltas = sRes.text.split('\n').filter(l => l.startsWith('data:')).map(l => JSON.parse(l.slice(5))).filter(x => x.delta).map(x => x.delta);
    assert.equal(deltas.join(''), 'قانون أوم');

    // 3. Anthropic SSE streaming
    globalThis.fetch = async (_url, init) => {
      const body = JSON.parse(init.body);
      assert.equal(body.stream, true);
      assert.equal(body.max_tokens, 1500);
      const sse = [
        'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"V = "}}\n\n',
        'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"I * R"}}\n\n',
        'event: message_stop\ndata: {"type":"message_stop"}\n\n',
      ].join('');
      return new Response(sse, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    };
    const eAnth = env({ ANTHROPIC_API_KEY: 'ant-secret' });
    const tAnth = await trainee(eAnth, await ownerClient(eAnth));
    const aRes = await tAnth.post('/api/ai', { messages: [{ role: 'user', content: 'Ohm?' }], stream: true });
    assert.equal(aRes.s, 200);
    assert.ok(!aRes.text.includes('ant-secret'));
    const aDeltas = aRes.text.split('\n').filter(l => l.startsWith('data:')).map(l => JSON.parse(l.slice(5))).filter(x => x.delta).map(x => x.delta);
    assert.equal(aDeltas.join(''), 'V = I * R');

    // 4. Distinct error diagnostics: timeout (504), unreachable (502), upstream HTTP (502)
    globalThis.fetch = async () => { throw new DOMException('timed out', 'TimeoutError'); };
    const rTo = await tDef.post('/api/ai', { messages: [{ role: 'user', content: 'slow' }] });
    assert.equal(rTo.s, 504); assert.equal(rTo.j.code, 'timeout'); assert.ok(rTo.j.error.includes('مهلة'));

    globalThis.fetch = async () => { throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } }); };
    const rUn = await tDef.post('/api/ai', { messages: [{ role: 'user', content: 'down' }] });
    assert.equal(rUn.s, 502); assert.equal(rUn.j.code, 'unreachable'); assert.ok(rUn.j.error.includes('vlab-llm'));

    globalThis.fetch = async () => new Response('boom', { status: 500 });
    const rHttp = await tDef.post('/api/ai', { messages: [{ role: 'user', content: 'err' }], stream: true });
    assert.equal(rHttp.s, 502); assert.equal(rHttp.j.code, 'upstream_error'); assert.ok(rHttp.j.error.includes('HTTP 500'));
    assert.ok(!rHttp.text.includes('k1'));
  } finally { globalThis.fetch = real; }
});
test('AI assistant: a slow answer that keeps arriving is not cut; a silent one ends with a clear timeout', async () => {
  const real = globalThis.fetch, wait = ms => new Promise(r => setTimeout(r, ms)), piece = t => new TextEncoder().encode(`data: {"choices":[{"delta":{"content":"${t}"}}]}\n\n`);
  const upstream = gaps => async (_url, init) => new Response(new ReadableStream({ async start(c) {
    init.signal.addEventListener('abort', () => { try { c.error(init.signal.reason); } catch {} });
    try { for (const g of gaps) { await wait(g); c.enqueue(piece('x')); } c.enqueue(new TextEncoder().encode('data: [DONE]\n\n')); c.close(); } catch {}
  } }), { headers: { 'content-type': 'text/event-stream' } });
  const e = env({ LLM_BASE_URL: 'http://127.0.0.1:8081/v1', LLM_API_KEY: 'k1', LLM_TIMEOUT_MS: '1000' }), t = await trainee(e, await ownerClient(e));
  const events = r => r.text.split('\n').filter(l => l.startsWith('data:')).map(l => JSON.parse(l.slice(5)));
  try {
    globalThis.fetch = upstream([500, 500, 500, 500]);               // 2 s in all, twice the limit, never silent for 1 s
    const ok = events(await t.post('/api/ai', { messages: [{ role: 'user', content: 'slow' }], stream: true }));
    assert.equal(ok.filter(x => x.delta).length, 4); assert.ok(ok.some(x => x.done)); assert.ok(!ok.some(x => x.error));
    globalThis.fetch = upstream([100, 3000]);
    const cut = events(await t.post('/api/ai', { messages: [{ role: 'user', content: 'stuck' }], stream: true }));
    assert.equal(cut.filter(x => x.delta).length, 1); assert.equal(cut.at(-1).code, 'timeout');
  } finally { globalThis.fetch = real; }
});
test('fault challenges: recorded at the start, graded with the server clock, one open per person, listed for staff', async () => {
  const e = env(), o = await ownerClient(e), t = await trainee(e, o), t2 = await trainee(e, o, 'student2'), sup = await trainee(e, o, 'super1', 'supervisor');
  const start = { board: 'B4', project: 'P1', seed: 7, kind: 'open_wire', target: 'w3', label: 'سلك مقطوع: a ↔ b', options: [['w3', 'a ↔ b'], ['R1', 'R1']] };
  assert.equal((await client(e).post('/api/faults/start', start)).s, 401);
  for (const bad of [{ board: 'B9' }, { kind: 'x' }, { target: 'w9' }, { target: '<b>' }, { seed: 0 }, { options: [] }, { options: [['w3', 5]] }, { project: '' }]) assert.equal((await t.post('/api/faults/start', { ...start, ...bad })).s, 400, JSON.stringify(bad));
  await t.post('/api/faults/start', { ...start, project: 'old' });
  const a = (await t.post('/api/faults/start', start)).j.open; assert.equal(a.target, 'w3');
  assert.equal((await e.DB.prepare('SELECT COUNT(*) n FROM faults').first()).n, 1, 'a new challenge replaces the open one');
  assert.equal((await t.req('/api/faults/open')).j.open.id, a.id); assert.equal((await t2.req('/api/faults/open')).j.open, null);
  assert.equal((await t2.post('/api/faults/submit', { id: a.id, kind: 'open_wire', target: 'w3', n: 3, on: true })).s, 404, 'not someone else’s challenge');
  assert.equal((await t.post('/api/faults/submit', { id: a.id, kind: 'open_wire', target: 'w3', n: -1 })).s, 400);
  await e.DB.prepare('UPDATE faults SET started_at=started_at-200000 WHERE id=?').bind(a.id).run();         // 200 s ago, whatever the browser says
  const r = await t.post('/api/faults/submit', { id: a.id, kind: 'open_wire', target: 'w3', n: 3, on: true, seconds: 1, score: 100 });
  assert.equal(r.j.result.score, 70 + 15 + 11); assert.equal(r.j.result.seconds, 200);
  assert.equal((await t.post('/api/faults/submit', { id: a.id, kind: 'open_wire', target: 'w3', n: 3, on: true })).s, 409);
  assert.equal((await t.req('/api/faults/open')).j.open, null); assert.equal((await t.req('/api/faults/mine')).j.items[0].score, 96);
  const b = (await t.post('/api/faults/start', start)).j.open;
  assert.equal((await t.post('/api/faults/submit', { id: b.id, kind: 'open_part', target: 'R1', n: 9, on: false })).j.result.score, 5, 'a wrong answer earns no more than 5 for measuring');
  await t.post('/api/faults/start', start); await t.post('/api/faults/cancel', {}); assert.equal((await t.req('/api/faults/open')).j.open, null);
  assert.equal((await t.req('/api/staff/faults')).s, 403);
  const list = (await sup.req('/api/staff/faults')).j.items; assert.equal(list.length, 2); assert.equal(list[1].username, 'student1'); assert.equal(list[1].result.n, 3);
  assert.equal((await o.req('/api/owner/backup')).j.faults.length, 2); assert.match((await o.req('/api/owner/export?what=faults')).j.csv, /open_wire/);
});
test('content: owners store videos, hidden items, tutorials and an announcement; everyone reads; bad input refused', async () => {
  const e = env(), o = await ownerClient(e), t = await trainee(e, o);
  const vid = { 'exp:ohm': { url: 'https://media.lab.test/ohm.mp4', source: 'Original recording by the owners' } };
  assert.equal((await o.post('/api/owner/content', { key: 'videos', value: vid })).s, 200);
  assert.equal((await o.post('/api/owner/content', { key: 'announcement', value: { on: true, text: 'اختبار يوم الأحد' } })).s, 200);
  const r = (await t.req('/api/content')).j; assert.deepEqual(r.videos, vid); assert.equal(r.announcement.text, 'اختبار يوم الأحد');
  for (const bad of [{ key: 'videos', value: { 'exp:ohm': { url: 'javascript:alert(1)', source: 'x y' } } }, { key: 'hidden_parts', value: ['../../x'] }, { key: 'announcement', value: { on: 'yes', text: '' } }, { key: 'settings', value: {} }])
    assert.equal((await o.post('/api/owner/content', bad)).s, 400);
  assert.equal((await t.post('/api/owner/content', { key: 'hidden_parts', value: [] })).s, 403);
});
test('without e-mail configured: recovery and adding an e-mail say so; sign-in by user name still works', async () => {
  const e = env({ RESEND_API_KEY: '' }), o = await ownerClient(e), t = await trainee(e, o);
  assert.equal((await client(e).post('/api/auth/forgot', { username: 'student1' })).j.code, 'mail');
  assert.equal((await t.post('/api/auth/email', { email: 'a@b.sa' })).j.code, 'mail');
});
test('ADMIN_SEED: owners\' first passwords and new admin accounts; applied once; weak or invalid entries skipped; never an owner', async () => {
  const seed = JSON.stringify([{ username: 'rakan', password: 'Owner-start-2027' }, { username: 'dev', name: 'Developer', email: 'dev@lab.test', password: 'Admin-start-2027' }, { username: 'weak', password: '123' }, { username: 'bad name', password: 'Admin-start-2027' }]);
  const e = env({ ADMIN_SEED: seed, RESEND_API_KEY: '' }), c = client(e);
  assert.equal((await c.post('/api/auth/login', { username: 'rakan', password: 'Owner-start-2027' })).j.role, 'owner');
  const d = await client(e).post('/api/auth/login', { username: 'dev', password: 'Admin-start-2027' }); assert.equal(d.j.role, 'admin'); assert.equal(d.j.must_change, false);
  assert.equal(await e.DB.prepare('SELECT id FROM users WHERE username IN (\'weak\', \'bad name\')').first(), null);
  await c.post('/api/auth/password', { current: 'Owner-start-2027', password: 'Changed-pass-2028', confirm: 'Changed-pass-2028', terms: true });
  assert.equal((await client(e).post('/api/auth/login', { username: 'rakan', password: 'Changed-pass-2028' })).s, 200);
  const log = (await c.req('/api/owner/audit')).j.items.filter(x => x.action === 'seed_accounts'); assert.equal(log.length, 1); assert.ok(!JSON.stringify(log).includes('start-2027'));
});
test('oversized and malformed bodies are refused; daily clean-up keeps accounts', async () => {
  const e = env(), o = await ownerClient(e), t = await trainee(e, o);
  assert.equal((await t.req('/api/projects', { method: 'PUT', body: { board: 'B4', name: 'big', data: { x: 'y'.repeat(460000) } } })).s, 413);
  const r = await worker.fetch(new Request('https://lab.test/api/tickets', { method: 'POST', body: '{bad', headers: { 'x-vlab': '1', origin: 'https://lab.test' } }), e); assert.equal(r.status, 400);
  await e.DB.prepare('UPDATE tokens SET expires_at=0').run(); await worker.scheduled({}, e);
  assert.equal((await e.DB.prepare('SELECT COUNT(*) n FROM users').first()).n, 3);
});

test('sign-up: a request waits for an owner; approved it becomes a trainee with the chosen password; rejected it never signs in', async () => {
  const e = env(), o = await ownerClient(e), pub = client(e);
  assert.equal((await pub.req('/api/public/config')).j.signup, true);
  const req = { name: 'Fahad Saad Alotaibi', username: 'fahad.s', email: 'fahad@example.com', password: PW, confirm: PW, terms: true };
  assert.equal((await pub.post('/api/auth/signup', { ...req, name: 'Fahad' })).s, 400);
  assert.equal((await pub.post('/api/auth/signup', { ...req, username: 'rakan' })).s, 409);
  assert.equal((await pub.post('/api/auth/signup', req)).s, 201);
  assert.equal((await client(e).post('/api/auth/signup', req)).s, 409);                     // the same name cannot be asked for twice
  const waiting = await client(e).post('/api/auth/login', { username: 'fahad.s', password: PW });
  assert.equal(waiting.s, 403); assert.equal(waiting.j.code, 'pending');
  assert.equal((await client(e).post('/api/auth/login', { username: 'fahad.s', password: 'wrong-Password-1' })).j.code, 'auth');   // no hint without the right password
  const t = await trainee(e, o, 'plain1');
  assert.equal((await t.req('/api/owner/signups')).s, 403);
  const list = (await o.req('/api/owner/signups')).j, sid = list.find(x => x.username === 'fahad.s').id;
  assert.ok(!('pw_hash' in list[0]));
  assert.equal((await o.post('/api/owner/signups/decide', { id: sid, approve: true })).s, 200);
  assert.equal((await o.post('/api/owner/signups/decide', { id: sid, approve: true })).s, 404);
  const in1 = await client(e).post('/api/auth/login', { username: 'fahad.s', password: PW });
  assert.equal(in1.s, 200); assert.notEqual(in1.j.must_change, true);
  const f = (await o.req('/api/owner/users')).j.items.find(u => u.username === 'fahad.s');
  assert.equal(f.role, 'trainee');
  assert.equal((await client(e).post('/api/auth/signup', { ...req, username: 'other.one', email: 'x@example.com' })).s, 201);
  const sid2 = (await o.req('/api/owner/signups')).j.find(x => x.username === 'other.one').id;
  assert.equal((await o.post('/api/owner/signups/decide', { id: sid2, approve: false })).s, 200);
  assert.equal((await client(e).post('/api/auth/login', { username: 'other.one', password: PW })).j.code, 'auth');
  assert.equal((await o.post('/api/owner/settings', { signup_open: '0' })).s, 200);
  assert.equal((await client(e).post('/api/auth/signup', { ...req, username: 'third.one', email: 'y@example.com' })).j.code, 'closed');
});

test('exams: built by owners, answers never sent to trainees, graded on the server, attempts and time enforced', async () => {
  const e = env(), o = await ownerClient(e), t = await trainee(e, o, 'exam1');
  const qs = [{ type: 'mc', q: 'وحدة المقاومة؟', options: ['فولت', 'أوم', 'أمبير'], answer: 1, points: 2 },
    { type: 'tf', q: 'الأميتر يوصل على التوالي', answer: true, points: 1 },
    { type: 'num', q: 'تيار 10 V على 1 kΩ', answer: 0.01, tol: 2, unit: 'A', points: 3 },
    { type: 'text', q: 'عرّف قانون أوم', answer: ['الجهد', 'التيار', 'المقاومة'], points: 4 }];
  assert.equal((await o.post('/api/owner/exams/save', { title: 'x', minutes: 10, pass: 60, attempts: 1, status: 'open', questions: [] })).s, 400);
  const id = (await o.post('/api/owner/exams/save', { title: 'اختبار الوحدة 1', minutes: 10, pass: 60, attempts: 2, status: 'open', questions: qs })).j.id;
  assert.equal((await t.post('/api/owner/exams/save', { title: 'hack', minutes: 1, pass: 0, attempts: 9, status: 'open', questions: qs })).s, 403);
  const list = (await t.req('/api/exams')).j; assert.equal(list.length, 1); assert.equal(list[0].questions, 4);
  const s1 = (await t.post('/api/exams/start', { id })).j;
  assert.equal(s1.questions.length, 4); assert.ok(s1.questions.every(q => !('answer' in q) && !('tol' in q)));
  assert.ok(!JSON.stringify(s1).includes('"answer"'));
  const r1 = (await t.post('/api/exams/submit', { attempt: s1.attempt, answers: [1, true, '0.0101', 'الجهد يساوي التيار في المقاومة'] })).j;
  assert.equal(r1.score, 100); assert.equal(r1.passed, true);
  assert.equal((await t.post('/api/exams/submit', { attempt: s1.attempt, answers: [] })).s, 409);
  const s2 = (await t.post('/api/exams/start', { id })).j;
  const r2 = (await t.post('/api/exams/submit', { attempt: s2.attempt, answers: [0, false, 1, 'لا أعرف'] })).j;
  assert.equal(r2.score, 0); assert.equal(r2.passed, false);
  assert.equal((await t.post('/api/exams/start', { id })).j.code, 'attempts');
  const res = (await o.req('/api/owner/exams/results?id=' + id)).j; assert.equal(res.length, 2); assert.deepEqual(JSON.parse(res[1].marks), [2, 1, 3, 4]);
  // a closed window, and an attempt submitted long after its time counts nothing
  const id2 = (await o.post('/api/owner/exams/save', { title: 'مغلق', minutes: 1, pass: 50, attempts: 3, status: 'open', closes_at: Date.now() - 1000, questions: qs })).j.id;
  assert.equal((await t.post('/api/exams/start', { id: id2 })).j.code, 'window');
  const id3 = (await o.post('/api/owner/exams/save', { title: 'قصير', minutes: 1, pass: 50, attempts: 3, status: 'open', questions: qs })).j.id;
  const s3 = (await t.post('/api/exams/start', { id: id3 })).j, real = Date.now;
  Date.now = () => real() + 10 * 60e3;
  try { const late = (await t.post('/api/exams/submit', { attempt: s3.attempt, answers: [1, true, 0.01, 'الجهد التيار المقاومة'] })).j; assert.equal(late.late, true); assert.equal(late.score, 0); }
  finally { Date.now = real; }
  assert.equal((await o.post('/api/owner/exams/delete', { id })).j.archived, true);
  assert.equal((await t.req('/api/exams')).j.some(x => x.id === id), false);
});

test('notices: issued by owners with their name, shown only to the roles and times they target', async () => {
  const e = env(), o = await ownerClient(e), t = await trainee(e, o, 'note1');
  const t0 = Date.now(), notices = [
    { id: 'n1', title: 'للمتدربين', text: 'اختبار الأحد', to: ['trainee'], at: t0 - 1000, archived: false, by: 'someone else' },
    { id: 'n2', title: 'للمشرفين', text: 'اجتماع', to: ['supervisor'], at: t0 - 1000, archived: false },
    { id: 'n3', title: 'لاحقًا', text: 'غدًا', to: ['trainee'], at: t0 + 864e5, archived: false },
    { id: 'n4', title: 'مؤرشف', text: 'قديم', to: ['trainee'], at: t0 - 1000, archived: true }];
  assert.equal((await o.post('/api/owner/content', { key: 'notices', value: notices })).s, 200);
  const seen = (await t.req('/api/content')).j.notices;
  assert.deepEqual(seen.map(n => n.id), ['n1']); assert.notEqual(seen[0].by, 'someone else');
  assert.equal((await o.req('/api/content')).j.notices.length, 4);
  assert.equal((await o.post('/api/owner/content', { key: 'courses', value: [{ id: 'dc1', name: 'دوائر التيار المستمر', exps: ['ohm', 'vdiv'], boards: ['B4'], materials: [{ title: 'ملزمة', url: 'https://example.com/a.pdf' }] }] })).s, 200);
  assert.equal((await o.post('/api/owner/content', { key: 'media', value: [{ id: 'm1', title: 'شرح', url: 'javascript:alert(1)' }] })).s, 400);
  assert.equal((await t.post('/api/owner/content', { key: 'courses', value: [] })).s, 403);
});
