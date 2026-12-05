// Load check: 60 trainees sign in at the same moment and work together (production password hashing: PBKDF2 600,000),
// the 61st is refused with the "lab is full" message, an owner still gets in. Runs the real Worker code and schema in
// this process (SQLite in memory): it measures the application's own work, not Cloudflare's network.
import worker from '../worker/src/index.js';
import { d1 } from '../worker/test/d1_shim.mjs';
const outbox = [];
globalThis.fetch = async (url, init) => { outbox.push(JSON.parse(init.body)); return new Response('{"id":"t"}'); };
const ASSETS = { fetch: async () => new Response('<!doctype html>') };
const env = { DB: d1(), ASSETS, RESEND_API_KEY: 'k', MAIL_FROM: 'Lab <no-reply@lab.test>', SITE_URL: 'https://lab.test' };   // default PW_STAGES/PW_ITER = 6 × 100,000
let fails = 0; const check = (name, ok, info = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? ' — ' + info : '')); if (!ok) fails++; };
function client(ip) {
  let cookie = '';
  const req = async (path, method = 'GET', body) => {
    const t0 = performance.now(), r = await worker.fetch(new Request('https://lab.test' + path, { method, body: body && JSON.stringify(body),
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip, ...(method !== 'GET' ? { 'x-vlab': '1', origin: 'https://lab.test' } : {}), ...(cookie ? { cookie } : {}) } }), env);
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { s: r.status, j: await r.json().catch(() => null), ms: performance.now() - t0 };
  };
  return req;
}
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(0); };
const PW = 'Trainee-pass-2026', N = 60, users = Array.from({ length: N + 1 }, (_, i) => `4420${String(i).padStart(5, '0')}@tvtc.edu.sa`);
const t0 = performance.now();
for (let i = 0; i < users.length; i++) {                         // sign-ups (5 per address and hour: spread over addresses)
  const r = await client(`10.1.${Math.floor(i / 4)}.${i}`)('/api/auth/register', 'POST', { name: 'Trainee ' + i, email: users[i], password: PW, confirm: PW, terms: true });
  if (r.s !== 200) throw new Error('register ' + r.s);
}
for (const m of outbox.filter(x => /verify\?token=/.test(x.text))) await client('10.9.9.9')('/verify?token=' + /verify\?token=([0-9a-f]{64})/.exec(m.text)[1]);
check(`${users.length} accounts registered and verified`, (await env.DB.prepare("SELECT COUNT(*) n FROM users WHERE status='active' AND role='trainee'").first()).n === users.length, `${((performance.now() - t0) / 1000).toFixed(1)} s`);
const cs = users.slice(0, N).map((_, i) => client(`10.2.0.${i}`));
let t = performance.now(); const logins = await Promise.all(cs.map((c, i) => c('/api/auth/login', 'POST', { email: users[i], password: PW })));
check(`${N} simultaneous sign-ins succeed`, logins.every(r => r.s === 200), `all done in ${((performance.now() - t) / 1000).toFixed(2)} s; per request p50 ${pct(logins.map(r => r.ms), 0.5)} ms, p95 ${pct(logins.map(r => r.ms), 0.95)} ms`);
const proj = { v: 2, board: 'B4', comps: Array.from({ length: 40 }, (_, k) => ({ id: 'c' + k, type: 'R', pins: ['1-a' + (k + 1), '1-a' + (k + 5)], p: { R: 1000 } })), wires: [] };
t = performance.now();
const work = await Promise.all(cs.map(async (c, i) => {
  const rs = [await c('/api/me'), await c('/api/projects', 'PUT', { board: 'B4', name: 'Lab ' + i, data: proj }), await c('/api/tickets/mine'), await c('/api/content'), await c('/api/projects')];
  if (i % 6 === 0) rs.push(await c('/api/tickets', 'POST', { name: 'T', title: 'Question ' + i, desc: 'load test', board: 'B4' }));
  return rs;
}));
const flat = work.flat();
check(`${N} users working at once (${flat.length} requests: profile, project save, tickets, content, projects)`, flat.every(r => r.s === 200 || r.s === 201), `in ${((performance.now() - t) / 1000).toFixed(2)} s; p50 ${pct(flat.map(r => r.ms), 0.5)} ms, p95 ${pct(flat.map(r => r.ms), 0.95)} ms`);
const env2 = { ...env, DB: d1() }, crowd = 70;                              // a crowd pressing at the same instant
for (let i = 0; i < crowd; i++) await env2.DB.prepare("INSERT INTO users (email, name, role, status, pw_hash, created_at, verified_at) VALUES (?, 'T', 'trainee', 'active', ?, 0, 0)")
  .bind(`4430${String(i).padStart(5, '0')}@tvtc.edu.sa`, (await env.DB.prepare('SELECT pw_hash FROM users WHERE email=?').bind(users[0]).first()).pw_hash).run();
const rush = await Promise.all(Array.from({ length: crowd }, (_, i) => worker.fetch(new Request('https://lab.test/api/auth/login', { method: 'POST', body: JSON.stringify({ email: `4430${String(i).padStart(5, '0')}@tvtc.edu.sa`, password: PW }),
  headers: { 'content-type': 'application/json', 'x-vlab': '1', origin: 'https://lab.test', 'cf-connecting-ip': `10.7.${i}.1` } }), env2).then(r => r.status)));
const inside = (await env2.DB.prepare("SELECT COUNT(DISTINCT user_id) n FROM sessions WHERE revoked=0").first()).n;
check(`${crowd} pressing “sign in” at the same instant: never more than 60 inside`, inside <= 60 && inside >= 50 && rush.filter(s => s === 200).length === inside && rush.every(s => s === 200 || s === 503), `${inside} admitted, ${rush.filter(s => s === 503).length} told the lab is full`);
const extra = await client('10.3.0.1')('/api/auth/login', 'POST', { email: users[N], password: PW });
check('the 61st trainee is refused with “lab is full”', extra.s === 503 && extra.j.code === 'capacity', extra.j && extra.j.error.split(' — ')[0]);
const ov = client('10.4.0.1'); await ov('/api/auth/forgot', 'POST', { email: '446248065@tvtc.edu.sa' });
const tok = /reset=([0-9a-f]{64})/.exec(outbox.filter(x => x.to.includes('446248065@tvtc.edu.sa')).pop().text)[1];
await ov('/api/auth/reset', 'POST', { token: tok, password: 'Owner-pass-2026x', confirm: 'Owner-pass-2026x' });
check('an owner still signs in while the lab is full', (await ov('/api/auth/login', 'POST', { email: '446248065@tvtc.edu.sa', password: 'Owner-pass-2026x' })).s === 200);
const o = (await ov('/api/owner/overview')).j;
check('owners\' dashboard shows 60 / 60 connected and a capacity alert', o.active === 60 && o.cap === 60 && o.alerts.some(a => a.includes('قريب من الحد')), `${o.active} / ${o.cap}`);
await cs[0]('/api/auth/logout', 'POST', {});
check('when one trainee signs out, the waiting one gets in', (await client('10.3.0.1')('/api/auth/login', 'POST', { email: users[N], password: PW })).s === 200);
console.log(`${fails ? fails + ' failed' : 'all passed'}`); process.exit(fails ? 1 : 0);
