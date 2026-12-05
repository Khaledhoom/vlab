// Runs the private site Worker (worker/src/index.js) on this machine — built page from dist/, in-memory KV —
// for end-to-end tests in CI. Invitation link: http://127.0.0.1:<port>/?k=e2e-invite-key-0123456789
// usage: node e2e/local_api.mjs <port>
import http from 'node:http';
import fs from 'node:fs';
import worker from '../worker/src/index.js';
const port = +(process.argv[2] || 8787), page = fs.readFileSync(new URL('../dist/index.html', import.meta.url));
const m = new Map();
const VLAB = { async get(k) { return m.has(k) ? m.get(k) : null; }, async put(k, v) { m.set(k, v); },
  async list({ prefix }) { return { keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }; } };
const ASSETS = { fetch: async () => new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8' } }) };
const env = { VLAB, ASSETS, SITE_KEYS: 'e2e:e2e-invite-key-0123456789', ADMIN_PASSWORD: 'e2e-admin-pass', TOKEN_SECRET: 'e2e'.repeat(12) };
http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const r = await worker.fetch(new Request(`http://127.0.0.1:${port}${req.url}`, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) }), env);
  const h = {}; r.headers.forEach((v, k) => { h[k] = v; });
  res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer()));
}).listen(port, '127.0.0.1', () => console.log('site ready'));
