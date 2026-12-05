// Signed-in features of the lab: who am I, tickets, projects kept on the server, program-error reports, AI assistant.
import { now, rand, clean, fail, limited, audit, sendMail, mailReady } from './core.js';

const BOARDS = ['B1', 'B2', 'B3', 'B4'];
const STATUS = ['new', 'review', 'work', 'info', 'solved', 'closed'];
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const staff = u => ['owner', 'admin', 'supervisor'].includes(u.role);
const pub = t => ({ no: t.no, type: t.type, section: t.section, title: t.title, board: t.board, t: t.t, status: t.status, replies: JSON.parse(t.replies) });

export async function appRoutes(req, env, ctx, p, b) {
  const u = ctx.user, m = req.method;
  if (m === 'GET' && p === '/api/me') return [200, { user: u, ai: !!env.ANTHROPIC_API_KEY, mail: mailReady(env), idle_minutes: +ctx.st.idle_minutes || 60 }];

  if (m === 'GET' && p === '/api/content') {
    const { results } = await env.DB.prepare('SELECT key, value FROM content').all();
    return [200, Object.fromEntries(results.map(r => [r.key, JSON.parse(r.value)]))];
  }
  if (m === 'POST' && p === '/api/tickets') {
    if (b.website) return [200, { no: 'VL-0', mailed: false }];
    const t = { name: clean(b.name, 80) || u.name, type: clean(b.type, 60), section: clean(b.section, 60), title: clean(b.title, 120), descr: clean(b.desc, 3000), board: BOARDS.includes(b.board) ? b.board : '' };
    if (!t.title || !t.descr) fail(400, 'العنوان والوصف مطلوبان — Title and description are required', 'invalid');
    if (await limited(env, `tk:${u.id}`, 5, 3600e3)) fail(429, 'تذاكر كثيرة، حاول لاحقًا — Too many tickets', 'rate_limited');
    const d = new Date(), no = `VL-${d.toISOString().slice(0, 10).replace(/-/g, '')}-${rand(3).toUpperCase()}`;
    await env.DB.prepare('INSERT INTO tickets (no, user_id, name, username, email, type, section, title, descr, board, t) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(no, u.id, t.name, u.username, u.email || null, t.type, t.section, t.title, t.descr, t.board, d.getTime()).run();
    const { results } = await env.DB.prepare('SELECT email FROM users WHERE role IN (\'owner\', \'admin\', \'supervisor\') AND status=\'active\' AND email IS NOT NULL AND verified_at IS NOT NULL').all();
    const mailed = await sendMail(env, results.map(r => r.email), `[${no}] ${t.type}: ${t.title}`, `Ticket: ${no}\nName: ${t.name}\nUser: ${u.username}${u.email ? ' <' + u.email + '>' : ''}\nType: ${t.type}\nSection: ${t.section}\nBoard: ${t.board}\n\n${t.descr}`);
    await audit(env, ctx, 'ticket_create', no, 'ok');
    return [201, { no, mailed }];
  }
  if (m === 'GET' && p === '/api/tickets/mine') {
    const { results } = await env.DB.prepare('SELECT * FROM tickets WHERE user_id=? ORDER BY t').bind(u.id).all();
    return [200, { items: results.map(pub) }];
  }
  if (m === 'POST' && p === '/api/tests') {                  // a submitted practical test
    const exp = clean(b.exp, 40), score = b.score, items = Array.isArray(b.items) ? b.items.slice(0, 12) : null;
    if (!/^[A-Za-z0-9]+$/.test(exp) || !Number.isInteger(score) || score < 0 || score > 100 || !items || !items.length) fail(400, 'نتيجة غير صالحة — Invalid result', 'invalid');
    const row = items.map(x => ({ l: clean(x.l, 120), u: clean(x.u, 8), th: num(x.th), sim: num(x.sim), calc: clean(x.calc, 30), meas: clean(x.meas, 30), okC: !!x.okC, okM: !!x.okM }));
    const started = Number.isFinite(b.started) && b.started < now() && b.started > now() - 864e5 ? Math.floor(b.started) : now();
    if (await limited(env, `ts:${u.id}`, 30, 3600e3)) fail(429, 'محاولات كثيرة، حاول لاحقًا — Too many attempts', 'rate_limited');
    const r = await env.DB.prepare('INSERT INTO tests (user_id, username, exp, score, items, started_at, t) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(u.id, u.username, exp, score, JSON.stringify(row), started, now()).run();
    await audit(env, ctx, 'test_submit', exp, 'ok', `${score}/100`);
    return [201, { id: r.meta.last_row_id }];
  }
  if (m === 'GET' && p === '/api/tests/mine') {
    const { results } = await env.DB.prepare('SELECT id, exp, score, items, started_at, t FROM tests WHERE user_id=? ORDER BY t DESC LIMIT 100').bind(u.id).all();
    return [200, { items: results.map(x => ({ ...x, items: JSON.parse(x.items) })) }];
  }
  if (p.startsWith('/api/staff/')) {
    if (!staff(u)) { await audit(env, ctx, 'forbidden', p, 'denied'); fail(403, 'للمشرفين والمالكين فقط — Staff only', 'forbidden'); }
    if (m === 'GET' && p === '/api/staff/tickets') {
      const { results } = await env.DB.prepare('SELECT * FROM tickets ORDER BY t DESC LIMIT 1000').all();
      return [200, { items: results.map(t => ({ ...pub(t), name: t.name, username: t.username, email: t.email, desc: t.descr })) }];
    }
    if (m === 'POST' && p === '/api/staff/tickets/update') {
      const t = await env.DB.prepare('SELECT * FROM tickets WHERE no=?').bind(clean(b.no, 40)).first();
      if (!t) fail(404, 'التذكرة غير موجودة — Ticket not found');
      if (!STATUS.includes(b.status)) fail(400, 'حالة غير صالحة — Invalid status');
      const reply = clean(b.reply, 2000), replies = JSON.parse(t.replies);
      if (reply) replies.push({ text: reply, t: now(), by: u.name });
      await env.DB.prepare('UPDATE tickets SET status=?, replies=? WHERE no=?').bind(b.status, JSON.stringify(replies), t.no).run();
      await audit(env, ctx, 'ticket_update', t.no, 'ok', `${t.status} → ${b.status}${reply ? ' + reply' : ''}`);
      if (t.email && (reply || t.status !== b.status)) await sendMail(env, [t.email], `[${t.no}] ${t.title}`, `Status: ${b.status}\n\n${reply}\n\nCopyright © RAKAN 2026 — All Rights Reserved.`);
      return [200, { ok: true }];
    }
    if (m === 'GET' && p === '/api/staff/tests') {
      const { results } = await env.DB.prepare('SELECT t.id, t.username, u.name, t.exp, t.score, t.items, t.started_at, t.t FROM tests t LEFT JOIN users u ON u.id = t.user_id ORDER BY t.t DESC LIMIT 2000').all();
      return [200, { items: results.map(x => ({ ...x, items: JSON.parse(x.items) })) }];
    }
    if (m === 'GET' && p === '/api/staff/log') {
      const { results } = await env.DB.prepare('SELECT t, actor, target, detail FROM audit WHERE action=\'ticket_update\' ORDER BY id DESC LIMIT 300').all();
      return [200, { entries: results }];
    }
  }
  if (p === '/api/projects') {
    if (m === 'GET') {
      const { results } = await env.DB.prepare('SELECT board, name, data, updated_at FROM projects WHERE user_id=?').bind(u.id).all();
      return [200, { items: results.map(r => ({ board: r.board, name: r.name, updated_at: r.updated_at, data: JSON.parse(r.data) })) }];
    }
    const board = BOARDS.includes(b.board) ? b.board : null, name = clean(b.name, 40).replace(/[<>"'`&\\]/g, '');
    if (!board || !name) fail(400, 'مشروع غير صالح — Invalid project', 'invalid');
    if (m === 'PUT') {
      const data = JSON.stringify(b.data || null);
      if (!b.data || typeof b.data !== 'object' || data.length > 400000) fail(413, 'المشروع كبير جدًا أو غير صالح — Project too large or invalid', 'invalid');
      if (await limited(env, `pj:${u.id}`, 120, 3600e3)) fail(429, 'حفظ متكرر جدًا — Saving too often', 'rate_limited');
      const old = await env.DB.prepare('SELECT updated_at FROM projects WHERE user_id=? AND board=? AND name=?').bind(u.id, board, name).first();
      await env.DB.prepare('INSERT INTO projects (user_id, board, name, data, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, board, name) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at')
        .bind(u.id, board, name, data, now()).run();
      if (!old || now() - old.updated_at > 30 * 60e3) await audit(env, ctx, old ? 'project_update' : 'project_create', `${board}/${name}`, 'ok');
      return [200, { ok: true }];
    }
    if (m === 'DELETE') {
      const r = await env.DB.prepare('DELETE FROM projects WHERE user_id=? AND board=? AND name=?').bind(u.id, board, name).run();
      await audit(env, ctx, 'project_delete', `${board}/${name}`, r.meta.changes ? 'ok' : 'not_found');
      return [200, { ok: true }];
    }
  }
  if (m === 'POST' && p === '/api/errors') {
    if (await limited(env, `err:${u.id}`, 20, 3600e3)) return [200, { ok: true }];
    await env.DB.prepare('INSERT INTO errors (t, user_id, build, board, msg) VALUES (?, ?, ?, ?, ?)').bind(now(), u.id, clean(b.build, 40), clean(b.board, 4), clean(b.msg, 600) || '?').run();
    return [200, { ok: true }];
  }
  if (m === 'POST' && p === '/api/ai') {
    if (!env.ANTHROPIC_API_KEY) fail(503, 'المتدرب الآلي غير مفعّل — Assistant not configured', 'unavailable');
    if (await limited(env, `ai:${u.id}`, 30, 3600e3)) fail(429, 'تم تجاوز حد الأسئلة مؤقتًا — Rate limited', 'rate_limited');
    const msgs = Array.isArray(b.messages) ? b.messages : [];
    const ok = msgs.length >= 1 && msgs.length <= 30 && msgs.every(x => x && (x.role === 'user' || x.role === 'assistant') && typeof x.content === 'string' && x.content.length <= 40000) && msgs[msgs.length - 1].role === 'user';
    if (!ok) fail(400, 'محادثة غير صالحة — Invalid conversation', 'invalid');
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: env.AI_MODEL || 'claude-sonnet-5-5', max_tokens: 1500, messages: msgs }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (!r || !r.ok) fail(502, 'تعذّر الوصول إلى المتدرب الآلي — Assistant error', 'error');
    return [200, { text: (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('') }];
  }
  return null;
}
