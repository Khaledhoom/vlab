// Behaviour tests of the website backend: in-memory KV, a stand-in for Cloudflare Access, stubbed outside services.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { TEAM, AUD, CERTS, token, isCerts } from './access_stub.mjs';

const TRAINEE = '441000001@tvtc.edu.sa', OTHER = '441000002@tvtc.edu.sa', ADMIN = '446248065@tvtc.edu.sa', ADMIN2 = '446223482@tvtc.edu.sa';
function kv() {
  const m = new Map();
  return { m, async get(k) { return m.has(k) ? m.get(k) : null; }, async put(k, v) { m.set(k, v); },
    async list({ prefix }) { return { keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }; } };
}
const ASSETS = { fetch: async () => new Response('<!doctype html><title>lab</title>', { headers: { 'content-type': 'text/html' } }) };
const env = (o = {}) => ({ VLAB: kv(), ASSETS, ACCESS_TEAM: TEAM, ACCESS_AUD: AUD, ADMIN_EMAILS: `${ADMIN2}, ${ADMIN}`, ...o });
const call = async (e, path, { method = 'GET', body, as = TRAINEE, jwt } = {}) => {
  const r = await worker.fetch(new Request('https://lab.test' + path, { method, body: body && JSON.stringify(body), headers: { 'content-type': 'application/json', ...(as || jwt ? { 'cf-access-jwt-assertion': jwt || token(as) } : {}) } }), e);
  return { s: r.status, j: await r.clone().json().catch(() => null), t: await r.text(), h: r.headers };
};
const ticket = { name: 'Trainee', type: 'Problem', section: 'Board', title: 'Meter shows nothing', desc: 'details', board: 'B4' };
let sent = [];
globalThis.fetch = async (url, init) => {
  if (isCerts(url)) return new Response(JSON.stringify(CERTS), { status: 200 });
  sent.push({ url, body: JSON.parse(init.body) });
  return new Response(JSON.stringify(String(url).includes('anthropic') ? { content: [{ type: 'text', text: 'answer' }] } : { id: 'm1' }), { status: 200 });
};

test('entry: only a verified Access token for <number>@tvtc.edu.sa opens the site', async () => {
  const e = env();
  assert.equal((await call(e, '/', { as: null })).s, 403);                                  // no token (Access bypassed)
  assert.equal((await call(e, '/api/health', { as: null })).s, 403);
  const page = await call(e, '/'); assert.equal(page.s, 200);
  assert.equal(page.h.get('x-frame-options'), 'DENY'); assert.equal(page.h.get('x-robots-tag'), 'noindex, nofollow');
  for (const bad of ['ahmed@tvtc.edu.sa', '441000001@gmail.com', '441000001@tvtc.edu.sa.evil.com', '441000001@student.tvtc.edu.sa', '4410a0001@tvtc.edu.sa']) {
    const r = await call(e, '/', { as: bad }); assert.equal(r.s, 403, bad); assert.match(r.t, /tvtc\.edu\.sa/);
  }
  assert.equal((await call(e, '/', { as: 'X441000001@TVTC.EDU.SA'.slice(1) })).s, 200);    // upper case is the same address
});
test('entry: forged, expired, wrong-audience, wrong-issuer and wrong-algorithm tokens are refused', async () => {
  const e = env();
  for (const jwt of [token(TRAINEE, { key: 'other' }), token(TRAINEE, { exp: Math.floor(Date.now() / 1000) - 10 }), token(TRAINEE, { aud: 'someone-else' }),
    token(TRAINEE, { iss: 'https://evil.cloudflareaccess.com' }), token(TRAINEE, { alg: 'none' }), 'a.b.c', 'garbage'])
    assert.equal((await call(e, '/', { jwt })).s, 403);
  assert.equal((await call(env({ ACCESS_AUD: '' }), '/')).s, 403);                         // misconfigured site stays closed
});
test('health tells the page who is signed in and whether they supervise', async () => {
  assert.deepEqual((await call(env(), '/api/health')).j, { ok: true, ai: false, mail: false, email: TRAINEE, admin: false });
  assert.equal((await call(env(), '/api/health', { as: ADMIN })).j.admin, true);
  assert.equal((await call(env(), '/api/health', { as: ADMIN2 })).j.admin, true);
  assert.deepEqual((await call(env({ ANTHROPIC_API_KEY: 'k', RESEND_API_KEY: 'r', MAIL_FROM: 'lab@x.org' }), '/api/health')).j.ai, true);
});
test('tickets: owner is the signed-in address; each trainee sees only their own', async () => {
  const e = env(), r = await call(e, '/api/tickets', { method: 'POST', body: { ...ticket, email: 'spoof@x.org' } });
  assert.equal(r.s, 201); assert.match(r.j.no, /^VL-\d{8}-[0-9A-F]{6}$/);
  assert.equal(JSON.parse(e.VLAB.m.get('t:' + r.j.no)).email, TRAINEE);
  const mine = await call(e, '/api/tickets/status', { method: 'POST', body: {} });
  assert.equal(mine.j.items.length, 1); assert.ok(!('email' in mine.j.items[0]));
  assert.equal((await call(e, '/api/tickets/status', { method: 'POST', body: {}, as: OTHER })).j.items.length, 0);
});
test('tickets: validation, honeypot and per-account rate limit', async () => {
  const e = env();
  assert.equal((await call(e, '/api/tickets', { method: 'POST', body: { ...ticket, title: '' } })).s, 400);
  const hp = await call(e, '/api/tickets', { method: 'POST', body: { ...ticket, website: 'http://spam' } });
  assert.equal(hp.s, 200); assert.equal([...e.VLAB.m.keys()].filter(k => k.startsWith('t:')).length, 0);
  for (let i = 0; i < 5; i++) assert.equal((await call(e, '/api/tickets', { method: 'POST', body: ticket })).s, 201);
  assert.equal((await call(e, '/api/tickets', { method: 'POST', body: ticket })).s, 429);
  assert.equal((await call(e, '/api/tickets', { method: 'POST', body: ticket, as: OTHER })).s, 201);
});
test('ticket e-mail goes to the supervisors when mail is configured', async () => {
  sent = []; const e = env({ RESEND_API_KEY: 'r', MAIL_FROM: 'Lab <lab@x.org>' });
  const r = await call(e, '/api/tickets', { method: 'POST', body: ticket });
  assert.equal(r.j.mailed, true); assert.deepEqual(sent[0].body.to, [ADMIN2, ADMIN]); assert.match(sent[0].body.subject, /Meter shows nothing/);
});
test('supervisors: list, update with audit log naming who acted; trainees refused', async () => {
  const e = env(); await call(e, '/api/tickets', { method: 'POST', body: ticket });
  assert.equal((await call(e, '/api/admin/tickets')).s, 403);
  assert.equal((await call(e, '/api/admin/tickets/update', { method: 'POST', body: { no: 'x', status: 'solved' } })).s, 403);
  const list = await call(e, '/api/admin/tickets', { as: ADMIN }); assert.equal(list.j.items.length, 1);
  const no = list.j.items[0].no;
  assert.equal((await call(e, '/api/admin/tickets/update', { method: 'POST', as: ADMIN, body: { no, status: 'hacked' } })).s, 400);
  assert.equal((await call(e, '/api/admin/tickets/update', { method: 'POST', as: ADMIN2, body: { no, status: 'solved', reply: 'Turn the dial off OFF.' } })).s, 200);
  const after = JSON.parse(e.VLAB.m.get('t:' + no)); assert.equal(after.status, 'solved'); assert.equal(after.replies[0].text, 'Turn the dial off OFF.');
  const log = await call(e, '/api/admin/log', { as: ADMIN }); assert.ok(log.j.entries.some(x => x.ticket === no && x.to === 'solved' && x.replied && x.by === ADMIN2));
  assert.equal((await call(e, '/api/tickets/status', { method: 'POST', body: {} })).j.items[0].replies[0].text, 'Turn the dial off OFF.');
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
  const r = await worker.fetch(new Request('https://lab.test/api/tickets', { method: 'POST', body: '{bad', headers: { 'cf-access-jwt-assertion': token(TRAINEE) } }), e); assert.equal(r.status, 400);
});
