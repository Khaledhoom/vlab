// Signed-in features of the lab: who am I, tickets, projects kept on the server, program-error reports, AI assistant.
import { now, rand, clean, fail, limited, audit, sendMail, mailReady, aiReady, isManager } from './core.js';
import { visibleContent, examRoutes } from './learn.js';
import { KB_DIRECT, kbMatch, kbText } from './kb.js';

const BOARDS = ['B1', 'B2', 'B3', 'B4', 'B5'];
const STATUS = ['new', 'review', 'work', 'info', 'solved', 'closed'];
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const staff = u => ['owner', 'admin', 'supervisor'].includes(u.role);
const BOT = 'الرد الآلي — Automatic reply';
async function staffMail(env, subject, text) {            // active staff with a confirmed e-mail
  const { results } = await env.DB.prepare('SELECT email FROM users WHERE role IN (\'owner\', \'admin\', \'supervisor\') AND status=\'active\' AND email IS NOT NULL AND verified_at IS NOT NULL').all();
  return sendMail(env, results.map(r => r.email), subject, text);
}
// The first answer to a ticket: the maintenance knowledge (kb.js), then the AI model with that knowledge when a key is
// set. Suggestions and complaints, problems only the admins can fix, and anything not covered go to the people.
// The language model behind the assistant and the ticket desk: Anthropic when ANTHROPIC_API_KEY is set, otherwise any
// OpenAI-compatible endpoint (LLM_BASE_URL + LLM_API_KEY, e.g. a self-hosted FreeLLMAPI at http://127.0.0.1:3001/v1).
async function llm(env, { system, messages, max_tokens, ms }) {   // → text ('' when the model answered nothing), or null on failure
  const local = !env.ANTHROPIC_API_KEY, signal = AbortSignal.timeout(local ? Math.max(ms * 5, 180000) : ms), json = { 'content-type': 'application/json' };   // a local model on a small server reads and writes slowly
  try {
    if (env.ANTHROPIC_API_KEY) {
      const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal, headers: { ...json, 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: env.AI_MODEL || 'claude-sonnet-5-5', max_tokens, ...(system ? { system } : {}), messages }) });
      return r.ok ? ((await r.json()).content || []).filter(c => c.type === 'text').map(c => c.text).join('').trim() : null;
    }
    const r = await fetch(env.LLM_BASE_URL.replace(/\/+$/, '') + '/chat/completions', { method: 'POST', signal, headers: { ...json, authorization: `Bearer ${env.LLM_API_KEY}` },
      body: JSON.stringify({ model: env.LLM_MODEL || 'auto', max_tokens: local ? Math.min(max_tokens, 700) : max_tokens, messages: system ? [{ role: 'system', content: system }, ...messages] : messages }) });
    return r.ok ? (((await r.json()).choices || [])[0]?.message?.content || '').trim() : null;
  } catch (e) { return null; }
}
async function autoReply(env, t) {                         // → { text, src, admin } or null
  if (KB_DIRECT.includes(t.type)) return null;
  const ar = /[\u0600-\u06FF]/.test(t.title + t.descr), m = kbMatch(`${t.title} ${t.descr}`);
  if (m) return { text: m.e[ar ? 'ar' : 'en'], src: 'kb:' + m.e.id, admin: !!m.e.admin };
  if (!aiReady(env)) return null;
  const sys = 'You are the maintenance desk of a virtual electronics lab. Answer the trainee\'s ticket ONLY from the maintenance knowledge below, '
    + `in ${ar ? 'Arabic' : 'English'}, in at most 8 short lines with concrete steps. If the knowledge does not cover the problem, if the fix needs the admins `
    + '(accounts, passwords without e-mail, suspensions, suspected program bugs), or if you are not sure, reply with exactly: ESCALATE\n\nMAINTENANCE KNOWLEDGE:\n' + kbText(ar ? 'ar' : 'en');
  const text = await llm(env, { system: sys, max_tokens: 700, ms: 20000, messages: [{ role: 'user', content: `Type: ${t.type}\nSection: ${t.section}\nTitle: ${t.title}\n\n${t.descr}` }] });
  return !text || /ESCALATE/.test(text) ? null : { text: text.slice(0, 2000), src: 'ai', admin: false };
}
const pub = t => ({ no: t.no, type: t.type, section: t.section, title: t.title, board: t.board, t: t.t, status: t.status, replies: JSON.parse(t.replies) });

export async function appRoutes(req, env, ctx, p, b) {
  const u = ctx.user, m = req.method;
  if (m === 'GET' && p === '/api/me') return [200, { user: u, ai: aiReady(env), ai_local: aiReady(env) && !env.ANTHROPIC_API_KEY, mail: mailReady(env), idle_minutes: +ctx.st.idle_minutes || 60 }];

  if (m === 'GET' && p === '/api/content') {
    const { results } = await env.DB.prepare('SELECT key, value FROM content').all();
    return [200, visibleContent(Object.fromEntries(results.map(r => [r.key, JSON.parse(r.value)])), u, isManager(u))];
  }
  if (m === 'POST' && p === '/api/tickets') {
    if (b.website) return [200, { no: 'VL-0', mailed: false }];
    const t = { name: clean(b.name, 80) || u.name, type: clean(b.type, 60), section: clean(b.section, 60), title: clean(b.title, 120), descr: clean(b.desc, 3000), board: BOARDS.includes(b.board) ? b.board : '' };
    if (!t.title || !t.descr) fail(400, 'العنوان والوصف مطلوبان — Title and description are required', 'invalid');
    if (await limited(env, `tk:${u.id}`, 5, 3600e3)) fail(429, 'تذاكر كثيرة، حاول لاحقًا — Too many tickets', 'rate_limited');
    const d = new Date(), no = `VL-${d.toISOString().slice(0, 10).replace(/-/g, '')}-${rand(3).toUpperCase()}`, auto = await autoReply(env, t);
    const solvable = auto && !auto.admin, ar = /[\u0600-\u06FF]/.test(t.title + t.descr);
    const note = !auto ? '' : solvable ? (ar ? '\n\n— رد آلي من دليل الصيانة. إن لم يحل مشكلتك فاضغط «لم تُحل — حوّلها للإدارة» في «تذاكري». إن لم تردّ خلال 7 أيام تُعد محلولة.' : '\n\n— Automatic reply from the maintenance guide. If it does not solve your problem, press “Not solved — send to the admins” in My tickets. Without an answer in 7 days it counts as solved.')
      : (ar ? '\n\n— حُوّلت تذكرتك إلى الإدارة.' : '\n\n— Your ticket was sent to the admins.');
    const replies = auto ? [{ text: auto.text + note, t: now(), by: BOT, auto: true }] : [];
    await env.DB.prepare('INSERT INTO tickets (no, user_id, name, username, email, type, section, title, descr, board, t, status, replies) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(no, u.id, t.name, u.username, u.email || null, t.type, t.section, t.title, t.descr, t.board, d.getTime(), solvable ? 'auto' : 'new', JSON.stringify(replies)).run();
    if (auto) await audit(env, ctx, 'ticket_auto', no, solvable ? 'ok' : 'escalated', auto.src);
    if (solvable) { await audit(env, ctx, 'ticket_create', no, 'ok'); return [201, { no, status: 'auto', auto: replies[0].text, mailed: false }]; }
    const mailed = await staffMail(env, `[${no}] ${t.type}: ${t.title}`, `Ticket: ${no}\nName: ${t.name}\nUser: ${u.username}${u.email ? ' <' + u.email + '>' : ''}\nType: ${t.type}\nSection: ${t.section}\nBoard: ${t.board}\n\n${t.descr}`);
    await audit(env, ctx, 'ticket_create', no, 'ok');
    return [201, { no, status: 'new', auto: auto ? replies[0].text : '', mailed }];
  }
  if (m === 'POST' && p === '/api/tickets/confirm') {      // the trainee answers the automatic reply: solved, or to the admins
    const t = await env.DB.prepare('SELECT * FROM tickets WHERE no=? AND user_id=?').bind(clean(b.no, 40), u.id).first();
    if (!t) fail(404, 'التذكرة غير موجودة — Ticket not found');
    if (t.status !== 'auto') fail(409, 'التذكرة ليست بانتظار تأكيدك — Ticket is not awaiting your answer', 'state');
    const replies = JSON.parse(t.replies);
    if (b.solved === true) {
      await env.DB.prepare('UPDATE tickets SET status=\'solved\' WHERE no=?').bind(t.no).run();
      await audit(env, ctx, 'ticket_auto_solved', t.no, 'ok');
      return [200, { status: 'solved' }];
    }
    const why = clean(b.note, 1000);
    replies.push({ text: 'لم يحل الرد الآلي المشكلة؛ حُوّلت التذكرة إلى الإدارة — The automatic reply did not solve it; sent to the admins.' + (why ? `\n${why}` : ''), t: now(), by: u.name });
    await env.DB.prepare('UPDATE tickets SET status=\'new\', replies=? WHERE no=?').bind(JSON.stringify(replies), t.no).run();
    await audit(env, ctx, 'ticket_escalate', t.no, 'ok');
    const mailed = await staffMail(env, `[${t.no}] ${t.type}: ${t.title} (لم يحلها الرد الآلي)`, `Ticket: ${t.no}\nUser: ${t.username}\nThe automatic reply did not solve it.\n${why}\n\n${t.descr}`);
    return [200, { status: 'new', mailed }];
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
      if (!STATUS.includes(b.status) && !(b.status === 'auto' && t.status === 'auto')) fail(400, 'حالة غير صالحة — Invalid status');   // staff never set 'auto' themselves
      const reply = clean(b.reply, 2000), replies = JSON.parse(t.replies);
      if (reply) replies.push({ text: reply, t: now(), by: u.name });
      await env.DB.prepare('UPDATE tickets SET status=?, replies=? WHERE no=?').bind(b.status, JSON.stringify(replies), t.no).run();
      await audit(env, ctx, 'ticket_update', t.no, 'ok', `${t.status} → ${b.status}${reply ? ' + reply' : ''}`);
      if (t.email && (reply || t.status !== b.status)) await sendMail(env, [t.email], `[${t.no}] ${t.title}`, `Status: ${b.status}\n\n${reply}\n\nCopyright © VEL 2026 — All Rights Reserved.`);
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
      if (!old && (await env.DB.prepare('SELECT COUNT(*) n FROM projects WHERE user_id=?').bind(u.id).first()).n >= 60) fail(409, 'وصلت إلى حد المشاريع (60): احذف مشروعًا قديمًا — Project limit (60) reached: delete an old one', 'limit');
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
    if (!aiReady(env)) fail(503, 'المتدرب الآلي غير مفعّل — Assistant not configured', 'unavailable');
    if (await limited(env, `ai:${u.id}`, 30, 3600e3)) fail(429, 'تم تجاوز حد الأسئلة مؤقتًا — Rate limited', 'rate_limited');
    const msgs = Array.isArray(b.messages) ? b.messages : [];
    const ok = msgs.length >= 1 && msgs.length <= 30 && msgs.every(x => x && (x.role === 'user' || x.role === 'assistant') && typeof x.content === 'string' && x.content.length <= 40000) && msgs[msgs.length - 1].role === 'user';
    if (!ok) fail(400, 'محادثة غير صالحة — Invalid conversation', 'invalid');
    const text = await llm(env, { messages: msgs, max_tokens: 1500, ms: 45000 });
    if (text === null) fail(502, 'تعذّر الوصول إلى المتدرب الآلي — Assistant error', 'error');
    return [200, { text }];
  }
  return examRoutes(env, ctx, m, p, b);
}
