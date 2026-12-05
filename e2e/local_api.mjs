// Runs the private site Worker (worker/src/index.js) on this machine — built page from dist/, in-memory KV — for
// end-to-end tests in CI. Cloudflare Access is played by this file: the cookie "e2e_user=<e-mail>" stands for a
// completed one-time-code sign-in, and the request reaches the Worker with a signed Access token for that address.
// usage: node e2e/local_api.mjs <port>
import http from 'node:http';
import fs from 'node:fs';
import worker from '../worker/src/index.js';
import { TEAM, AUD, CERTS, token, isCerts } from '../worker/test/access_stub.mjs';
const port = +(process.argv[2] || 8787), page = fs.readFileSync(new URL('../dist/index.html', import.meta.url));
const m = new Map();
const VLAB = { async get(k) { return m.has(k) ? m.get(k) : null; }, async put(k, v) { m.set(k, v); },
  async list({ prefix }) { return { keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }; } };
const ASSETS = { fetch: async () => new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8' } }) };
const env = { VLAB, ASSETS, ACCESS_TEAM: TEAM, ACCESS_AUD: AUD, ADMIN_EMAILS: '446223482@tvtc.edu.sa,446248065@tvtc.edu.sa' };
const realFetch = globalThis.fetch;
globalThis.fetch = (url, init) => isCerts(url) ? Promise.resolve(new Response(JSON.stringify(CERTS))) : realFetch(url, init);
http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const user = /(?:^|;\s*)e2e_user=([^;]+)/.exec(req.headers.cookie || ''), headers = { ...req.headers };
  if (user) headers['cf-access-jwt-assertion'] = token(decodeURIComponent(user[1]));
  const r = await worker.fetch(new Request(`http://127.0.0.1:${port}${req.url}`, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) }), env);
  const h = {}; r.headers.forEach((v, k) => { h[k] = v; });
  res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer()));
}).listen(port, '127.0.0.1', () => console.log('site ready'));
