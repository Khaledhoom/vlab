// Runs the website backend (worker/src/index.js) on this machine with an in-memory KV, for end-to-end tests in CI.
// usage: node e2e/local_api.mjs <port> <site-origin>
import http from 'node:http';
import worker from '../worker/src/index.js';
const [port = 8787, origin = 'http://127.0.0.1:8080'] = process.argv.slice(2);
const m = new Map();
const VLAB = { async get(k) { return m.has(k) ? m.get(k) : null; }, async put(k, v) { m.set(k, v); },
  async list({ prefix }) { return { keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }; } };
const env = { VLAB, SITE_ORIGIN: origin, ADMIN_PASSWORD: 'e2e-admin-pass', TOKEN_SECRET: 'e2e'.repeat(12) };
http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const r = await worker.fetch(new Request(`http://127.0.0.1:${port}${req.url}`, { method: req.method, headers: req.headers, body: ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? undefined : Buffer.concat(chunks) }), env);
  res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer()));
}).listen(+port, '127.0.0.1', () => console.log('api ready'));
