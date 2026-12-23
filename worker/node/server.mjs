// The site on an ordinary server (e.g. Oracle Cloud) instead of Cloudflare: the same Worker code (../src/index.js),
// D1 as an SQLite file, the built pages from dist/, the daily clean-up plus a database backup. Runs behind Caddy,
// which terminates HTTPS and forwards to 127.0.0.1. Settings come from the environment (/etc/vlab/vlab.env).
// usage: node worker/node/server.mjs      (VLAB_PORT, VLAB_DATA, VLAB_DIST are optional; SIGUSR2 runs the daily task now)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import worker from '../src/index.js';
import { openD1 } from './d1.mjs';

const PORT = +(process.env.VLAB_PORT || 8787);
const DATA = process.env.VLAB_DATA || '/var/lib/vlab';
const DIST = path.resolve(process.env.VLAB_DIST || new URL('../../dist', import.meta.url).pathname);
const KEEP_BACKUPS = 14;
const TYPES = { '.html': 'text/html; charset=utf-8', '.mp4': 'video/mp4', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };

fs.mkdirSync(path.join(DATA, 'backups'), { recursive: true });
const DB = openD1(path.join(DATA, 'vlab.db'));

// Files from dist/, with byte ranges so videos can be sought. Only what the Worker asks for reaches here.
const ASSETS = {
  async fetch(req) {
    const rel = path.normalize(decodeURIComponent(new URL(req.url).pathname));
    const file = path.join(DIST, rel);
    if (!file.startsWith(DIST + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return new Response('Not found', { status: 404 });
    const size = fs.statSync(file).size, type = TYPES[path.extname(file)] || 'application/octet-stream';
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
    if (m && (m[1] || m[2])) {
      const start = m[1] ? +m[1] : Math.max(0, size - +m[2]), end = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
      if (start > end || start >= size) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
      return new Response(Readable.toWeb(fs.createReadStream(file, { start, end })), { status: 206,
        headers: { 'content-type': type, 'content-length': String(end - start + 1), 'content-range': `bytes ${start}-${end}/${size}`, 'accept-ranges': 'bytes' } });
    }
    return new Response(Readable.toWeb(fs.createReadStream(file)), { headers: { 'content-type': type, 'content-length': String(size), 'accept-ranges': 'bytes' } });
  }
};

const KEYS = ['SITE_URL', 'MAIL_FROM', 'RESEND_API_KEY', 'ANTHROPIC_API_KEY', 'AI_MODEL', 'LLM_BASE_URL', 'LLM_API_KEY', 'LLM_MODEL', 'LLM_MAX_TOKENS', 'LLM_TIMEOUT_MS', 'ADMIN_SEED'];
const env = { DB, ASSETS, ...Object.fromEntries(KEYS.filter(k => process.env[k]).map(k => [k, process.env[k]])) };
env.AI_MODEL ||= 'claude-sonnet-5-5';
if (process.env.ADMIN_SEED_B64) env.ADMIN_SEED = Buffer.from(process.env.ADMIN_SEED_B64, 'base64').toString('utf8');   // base64 in the env file: no quoting to get wrong
const ctx = { waitUntil: p => Promise.resolve(p).catch(e => console.error('background task:', e)), passThroughOnException() {} };

// The caller's address: Caddy on this machine adds it as the last X-Forwarded-For entry. A client's own
// CF-Connecting-IP header is never trusted.
const clientIP = req => {
  const peer = req.socket.remoteAddress || '';
  if (!/^(127\.0\.0\.1|::1|::ffff:127\.0\.0\.1)$/.test(peer)) return peer;
  const xff = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
  return xff.at(-1) || peer;
};

const srv = http.createServer(async (req, res) => {
  try {
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (k !== 'cf-connecting-ip' && v != null) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
    headers.set('cf-connecting-ip', clientIP(req));
    const proto = req.socket.encrypted ? 'https' : String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
    const hasBody = !['GET', 'HEAD'].includes(req.method);
    const chunks = []; if (hasBody) for await (const c of req) chunks.push(c);
    const ac = new AbortController();
    res.on('close', () => { if (!res.writableEnded) ac.abort(); });
    const r = await worker.fetch(new Request(`${proto}://${host}${req.url}`, { method: req.method, headers, body: hasBody ? Buffer.concat(chunks) : undefined, redirect: 'manual', signal: ac.signal }), env, ctx);
    const out = {};
    r.headers.forEach((v, k) => { if (k !== 'set-cookie') out[k] = v; });
    const cookies = r.headers.getSetCookie(); if (cookies.length) out['set-cookie'] = cookies;
    res.writeHead(r.status, out);
    if (!r.body || req.method === 'HEAD') return res.end();
    if (String(out['content-type'] || '').includes('text/event-stream')) res.flushHeaders();
    Readable.fromWeb(r.body).on('error', () => res.destroy()).pipe(res);
  } catch (e) {
    console.error('request failed:', e);
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Server error');
  }
});
srv.requestTimeout = Math.max(360000, (+process.env.LLM_TIMEOUT_MS || 300000) + 30000);
srv.listen(PORT, '127.0.0.1', () => console.log(`vlab listening on 127.0.0.1:${PORT}, data in ${DATA}`));

// Daily at 03:17 UTC, as wrangler.toml's cron: the Worker's clean-up, then a consistent copy of the database.
async function daily() {
  try {
    await worker.scheduled({ cron: '17 3 * * *', scheduledTime: Date.now() }, env, ctx);
    const dir = path.join(DATA, 'backups'), name = `vlab-${new Date().toISOString().slice(0, 10)}.db`;
    fs.rmSync(path.join(dir, name), { force: true });
    DB._db.exec(`VACUUM INTO '${path.join(dir, name).replace(/'/g, "''")}'`);
    fs.readdirSync(dir).filter(f => /^vlab-\d{4}-\d\d-\d\d\.db$/.test(f)).sort().slice(0, -KEEP_BACKUPS).forEach(f => fs.rmSync(path.join(dir, f)));
    console.log('daily clean-up and backup done:', name);
  } catch (e) { console.error('daily task failed:', e); }
}
const next = new Date(); next.setUTCHours(3, 17, 0, 0); if (next <= new Date()) next.setUTCDate(next.getUTCDate() + 1);
setTimeout(() => { daily(); setInterval(daily, 864e5); }, next - Date.now());
process.on('SIGUSR2', daily);   // on demand, e.g. a backup before an update: systemctl kill -s USR2 vlab
