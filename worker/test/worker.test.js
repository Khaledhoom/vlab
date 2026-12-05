// Behaviour tests of the website backend with an in-memory KV and stubbed outside services.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

const KEY = 'k'.repeat(24);
function kv() {
  const m = new Map();
  return { m, async get(k) { return m.has(k) ? m.get(k) : null; }, async put(k, v) { m.set(k, v); },
    async list({ prefix }) { return { keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }; } };
}
const ASSETS = { fetch: async () => new Response('<!doctype html><title>lab</title>', { headers: { 'content-type': 'text/html' } }) };
const env = (o = {}) => ({ VLAB: kv(), ASSETS, SITE_KEYS: `rakan:${KEY},ali:${'a'.repeat(24)}`, ADMIN_PASSWORD: 'correct horse', TOKEN_SECRET: 'x'.repeat(40), ...o });
let COOKIE = null;
async function enter(e, key = KEY) { const r = await worker.fetch(new Request('https://lab.test/?k=' + key), e); return r; }
const call = async (e, path, { method = 'GET', body, token, ip = '1.1.1.1', cookie } = {}) => {
  if (COOKIE == null) COOKIE = (await enter(e)).headers.get('set-cookie').split(';')[0];
  const r = await worker.fetch(new Request('https://lab.test' + path, { method, body: body && JSON.stringify(body), headers: { cookie: cookie ?? COOKIE, 'cf-connecting-ip': ip, 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) } }), e);
  return { s: r.status, j: await r.json().catch(() => null), h: r.headers };
};
const ticket = { name: 'Trainee', email: 'trainee@example.com', type: 'Problem', section: 'Board', title: 'Meter shows nothing', desc: 'details', board: 'B4' };
let sent = [];
globalThis.fetch = async (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return new Response(JSON.stringify(url.includes('anthropic') ? { content: [{ type: 'text', text: 'answer' }] } : { id: 'm1' }), { status: 200 }); };

test('health reports which optional services are configured', async () => {
  assert.deepEqual((await call(env(), '/api/health')).j, { ok: true, ai: false, mail: false });
  assert.deepEqual((await call(env({ ANTHROPIC_API_KEY: 'k', RESEND_API_KEY: 'r', MAIL_FROM: 'lab@x.org' }), '/api/health')).j, { ok: true, ai: true, mail: true });
});
test('invitation: only a valid key opens the site; the key leaves the address; revoking a name locks it out', async () => {
  const e = env();
  assert.equal((await worker.fetch(new Request('https://lab.test/'), e)).status, 404);
  assert.equal((await worker.fetch(new Request('https://lab.test/api/health'), e)).status, 401);
  assert.equal((await enter(e, 'z'.repeat(24))).status, 404);
  const r = await enter(e); assert.equal(r.status, 303); assert.equal(r.headers.get('location'), '/');
  const c = r.headers.get('set-cookie'); assert.match(c, /^vlab_access=rakan\.[0-9a-f]{64}; .*HttpOnly; Secure; SameSite=Lax/);
  const page = await worker.fetch(new Request('https://lab.test/', { headers: { cookie: c.split(';')[0] } }), e);
  assert.equal(page.status, 200); assert.equal(page.headers.get('x-frame-options'), 'DENY'); assert.equal(page.headers.get('x-robots-tag'), 'noindex, nofollow');
  const forged = await worker.fetch(new Request('https://lab.test/', { headers: { cookie: 'vlab_access=rakan.' + '0'.repeat(64) } }), e); assert.equal(forged.status, 404);
  const revoked = env({ SITE_KEYS: `ali:${'a'.repeat(24)}` });
  assert.equal((await worker.fetch(new Request('https://lab.test/', { headers: { cookie: c.split(';')[0] } }), revoked)).status, 404);
});
test('ticket: create, read back only with its key, secrets never returned', async () => {
  const e = env(), r = await call(e, '/api/tickets', { method: 'POST', body: ticket });
  assert.equal(r.s, 201); assert.match(r.j.no, /^VL-\d{8}-[0-9A-F]{6}$/); assert.equal(r.j.key.length, 48);
  const stored = JSON.parse(e.VLAB.m.get('t:' + r.j.no)); assert.ok(!('key' in stored) && stored.keyHash.length === 64);
  const good = await call(e, '/api/tickets/status', { method: 'POST', body: { keys: [{ no: r.j.no, key: r.j.key }] } });
  assert.equal(good.j.items.length, 1); assert.equal(good.j.items[0].status, 'new'); assert.ok(!('email' in good.j.items[0]) && !('keyHash' in good.j.items[0]));
  const bad = await call(e, '/api/tickets/status', { method: 'POST', body: { keys: [{ no: r.j.no, key: 'f'.repeat(48) }] } });
  assert.equal(bad.j.items.length, 0);
});
test('ticket: validation, honeypot and rate limit', async () => {
  const e = env();
  assert.equal((await call(e, '/api/tickets', { method: 'POST', body: { ...ticket, email: 'not-an-email' } })).s, 400);
  const hp = await call(e, '/api/tickets', { method: 'POST', body: { ...ticket, website: 'http://spam' } });
  assert.equal(hp.s, 200); assert.equal([...e.VLAB.m.keys()].filter(k => k.startsWith('t:')).length, 0);
  for (let i = 0; i < 5; i++) assert.equal((await call(e, '/api/tickets', { method: 'POST', body: ticket, ip: '9.9.9.9' })).s, 201);
  assert.equal((await call(e, '/api/tickets', { method: 'POST', body: ticket, ip: '9.9.9.9' })).s, 429);
});
test('ticket e-mail goes to the official address when mail is configured', async () => {
  sent = []; const e = env({ RESEND_API_KEY: 'r', MAIL_FROM: 'Lab <lab@x.org>' });
  const r = await call(e, '/api/tickets', { method: 'POST', body: ticket });
  assert.equal(r.j.mailed, true); assert.deepEqual(sent[0].body.to, ['446248065@tvtc.edu.sa']); assert.match(sent[0].body.subject, /Meter shows nothing/);
});
test('supervisor: login, list, update with audit log; wrong password and forged token refused', async () => {
  const e = env(); await call(e, '/api/tickets', { method: 'POST', body: ticket });
  assert.equal((await call(e, '/api/admin/login', { method: 'POST', body: { password: 'nope' } })).s, 401);
  assert.equal((await call(e, '/api/admin/tickets', { token: `${Date.now() + 1e6}.${'0'.repeat(64)}` })).s, 401);
  const tok = (await call(e, '/api/admin/login', { method: 'POST', body: { password: 'correct horse' }, ip: '2.2.2.2' })).j.token;
  const list = await call(e, '/api/admin/tickets', { token: tok }); assert.equal(list.j.items.length, 1); assert.ok(!('keyHash' in list.j.items[0]));
  const no = list.j.items[0].no;
  assert.equal((await call(e, '/api/admin/tickets/update', { method: 'POST', token: tok, body: { no, status: 'hacked' } })).s, 400);
  assert.equal((await call(e, '/api/admin/tickets/update', { method: 'POST', token: tok, body: { no, status: 'solved', reply: 'Turn the dial off OFF.' } })).s, 200);
  const after = JSON.parse(e.VLAB.m.get('t:' + no)); assert.equal(after.status, 'solved'); assert.equal(after.replies[0].text, 'Turn the dial off OFF.');
  const log = await call(e, '/api/admin/log', { token: tok }); assert.ok(log.j.entries.some(x => x.ticket === no && x.to === 'solved' && x.replied));
});
test('supervisor login is rate limited', async () => {
  const e = env(); for (let i = 0; i < 5; i++) await call(e, '/api/admin/login', { method: 'POST', body: { password: 'x' }, ip: '3.3.3.3' });
  assert.equal((await call(e, '/api/admin/login', { method: 'POST', body: { password: 'correct horse' }, ip: '3.3.3.3' })).s, 429);
});
test('AI: off without a key; with a key the request is checked and proxied', async () => {
  assert.equal((await call(env(), '/api/ai', { method: 'POST', body: { messages: [{ role: 'user', content: 'hi' }] } })).s, 503);
  sent = []; const e = env({ ANTHROPIC_API_KEY: 'secret-key' });
  assert.equal((await call(e, '/api/ai', { method: 'POST', body: { messages: [{ role: 'system', content: 'x' }] } })).s, 400);
  const r = await call(e, '/api/ai', { method: 'POST', body: { messages: [{ role: 'user', content: 'What is Ohm\'s law?' }] } });
  assert.equal(r.j.text, 'answer'); assert.ok(!JSON.stringify(r.j).includes('secret-key'));
});
test('oversized and malformed bodies are refused', async () => {
  const e = env();
  assert.equal((await call(e, '/api/tickets', { method: 'POST', body: { ...ticket, desc: 'x'.repeat(9000) } })).s, 413);
  const r = await worker.fetch(new Request('https://lab.test/api/tickets', { method: 'POST', body: '{bad', headers: { cookie: COOKIE } }), e); assert.equal(r.status, 400);
});
