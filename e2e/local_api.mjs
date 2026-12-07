// Runs the site Worker (worker/src/index.js) on this machine for end-to-end tests: built pages from dist/, the real D1
// migration schema on in-memory SQLite, and a captured mailbox readable at /__test/outbox (this harness only).
// usage: node e2e/local_api.mjs <port>
import http from 'node:http';
import fs from 'node:fs';
import worker from '../worker/src/index.js';
import { openD1 as d1 } from '../worker/node/d1.mjs';
const port = +(process.argv[2] || 8787), outbox = [];
const ASSETS = { fetch: async r => { const f = new URL('../dist' + new URL(r.url).pathname, import.meta.url);
  return fs.existsSync(f) ? new Response(fs.readFileSync(f), { headers: { 'content-type': 'text/html; charset=utf-8' } }) : new Response('missing', { status: 404 }); } };
const env = { DB: d1(), ASSETS, DEV_HTTP: '1', RESEND_API_KEY: 'test', MAIL_FROM: 'Lab <no-reply@lab.test>', SITE_URL: `http://127.0.0.1:${port}`, PW_STAGES: '2', PW_ITER: '2000',
  ADMIN_SEED: JSON.stringify([{ username: 'rakan', password: 'Owner-pass-2026x' }, { username: 'ali', password: 'Owner-pass-2026x' }]) };   // the owners' first passwords, as in production
const realFetch = globalThis.fetch;
globalThis.fetch = (url, init) => String(url).startsWith('https://api.resend.com/') ? (outbox.push(JSON.parse(init.body)), Promise.resolve(new Response('{"id":"t"}'))) : realFetch(url, init);
http.createServer(async (req, res) => {
  if (req.url === '/__test/outbox') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(outbox)); }
  const chunks = []; for await (const c of req) chunks.push(c);
  const r = await worker.fetch(new Request(`http://127.0.0.1:${port}${req.url}`, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks), redirect: 'manual' }), env);
  const h = {}; r.headers.forEach((v, k) => { h[k] = v; });
  res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer()));
}).listen(port, '127.0.0.1', () => console.log('site ready'));
