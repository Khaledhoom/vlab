// Test stand-in for Caddy in front of worker/node/server.mjs: HTTPS with a self-signed certificate, and the headers
// Caddy adds (the caller's address appended to X-Forwarded-For, X-Forwarded-Proto: https, Host kept).
// usage: node e2e/tls_proxy.mjs <listen port> <backend port> <cert.pem> <key.pem>
import https from 'node:https';
import http from 'node:http';
import fs from 'node:fs';
const [port, backend, cert, key] = process.argv.slice(2);
https.createServer({ cert: fs.readFileSync(cert), key: fs.readFileSync(key) }, (req, res) => {
  const headers = { ...req.headers, 'x-forwarded-proto': 'https',
    'x-forwarded-for': [req.headers['x-forwarded-for'], req.socket.remoteAddress.replace(/^::ffff:/, '')].filter(Boolean).join(', ') };
  const up = http.request({ host: '127.0.0.1', port: +backend, method: req.method, path: req.url, headers }, r => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  up.on('error', () => { res.writeHead(502); res.end(); });
  req.pipe(up);
}).listen(+port, '127.0.0.1', () => console.log('proxy ready'));
