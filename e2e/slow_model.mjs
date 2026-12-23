// Test stand-in for the lab's local model (llama-server): silent while it "reads" the question, then a few words a second.
// usage: node e2e/slow_model.mjs <port> <seconds before the first word> <words per second> <words>
import http from 'node:http';
const [port, first, rate, words] = process.argv.slice(2).map(Number), wait = s => new Promise(r => setTimeout(r, s * 1000));
http.createServer(async (req, res) => {
  let body = ''; for await (const c of req) body += c;
  console.log(JSON.stringify({ chars: JSON.parse(body).messages.reduce((n, m) => n + m.content.length, 0) }));
  let open = true; res.on('close', () => { open = false; });
  await wait(first); res.writeHead(200, { 'content-type': 'text/event-stream' });
  for (let i = 1; i <= words && open; i++) { res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: `كلمة${i} ` } }] })}\n\n`); await wait(1 / rate); }
  if (open) res.end('data: [DONE]\n\n'); else console.log('stopped');
}).listen(port, '127.0.0.1', () => console.log('ready'));
