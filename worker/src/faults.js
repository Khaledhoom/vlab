// Fault-finding challenges. The simulator runs in the browser, so the browser has to be told the fault; the record, the
// clock and the marks are kept here, and the answer is never part of a saved or exported project.
import { now, clean, fail, limited, audit } from './core.js';
import { FAULT_KINDS, faultGrade } from './faultgrade.js';

const ID = v => typeof v === 'string' && /^[\w-]{1,40}$/.test(v), BOARD = /^B[1-5]$/;
const view = r => ({ id: r.id, board: r.board, project: r.project, seed: r.seed, kind: r.kind, target: r.target, options: JSON.parse(r.options), started_at: r.started_at });
const openRow = (env, uid) => env.DB.prepare('SELECT * FROM faults WHERE user_id=? AND submitted_at IS NULL').bind(uid).first();

export async function faultRoutes(env, ctx, m, p, b) {
  const u = ctx.user;
  if (m === 'GET' && p === '/api/faults/open') { const r = await openRow(env, u.id); return [200, { open: r ? view(r) : null }]; }
  if (m === 'GET' && p === '/api/faults/mine') {
    const { results } = await env.DB.prepare('SELECT id, project, kind, label, score, started_at, submitted_at FROM faults WHERE user_id=? AND submitted_at IS NOT NULL ORDER BY id DESC LIMIT 100').bind(u.id).all();
    return [200, { items: results }];
  }
  if (m === 'POST' && p === '/api/faults/start') {
    const project = clean(b.project, 40), label = clean(b.label, 160), options = Array.isArray(b.options) ? b.options.slice(0, 5000) : [];
    const listed = options.length > 0 && options.every(o => Array.isArray(o) && o.length === 2 && ID(o[0]) && typeof o[1] === 'string' && o[1].length <= 160);
    if (!BOARD.test(b.board) || !project || !label || !FAULT_KINDS.includes(b.kind) || !ID(b.target) || !Number.isInteger(b.seed) || b.seed < 1 || b.seed > 999999 || !listed || !options.some(o => o[0] === b.target)) fail(400, 'تحدٍ غير صالح — Invalid challenge', 'invalid');
    if (await limited(env, `ft:${u.id}`, 60, 3600e3)) fail(429, 'محاولات كثيرة، حاول لاحقًا — Too many attempts', 'rate_limited');
    await env.DB.prepare('DELETE FROM faults WHERE user_id=? AND submitted_at IS NULL').bind(u.id).run();   // a new challenge replaces the open one
    await env.DB.prepare('INSERT INTO faults (user_id, username, board, project, seed, kind, target, label, options, started_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(u.id, u.username, b.board, project, b.seed, b.kind, b.target, label, JSON.stringify(options), now()).run();
    return [201, { open: view(await openRow(env, u.id)) }];
  }
  if (m === 'POST' && p === '/api/faults/cancel') {
    await env.DB.prepare('DELETE FROM faults WHERE user_id=? AND submitted_at IS NULL').bind(u.id).run();
    return [200, { ok: true }];
  }
  if (m === 'POST' && p === '/api/faults/submit') {
    const r = await env.DB.prepare('SELECT * FROM faults WHERE id=? AND user_id=?').bind(+b.id || 0, u.id).first();
    if (!r) fail(404, 'التحدي غير موجود — Challenge not found', 'not_found');
    if (r.submitted_at) fail(409, 'سُلّم هذا التحدي من قبل — Already submitted', 'submitted');
    if (!FAULT_KINDS.includes(b.kind) || !ID(b.target) || !Number.isInteger(b.n) || b.n < 0 || b.n > 1000) fail(400, 'إجابة غير صالحة — Invalid answer', 'invalid');
    const t = now(), g = faultGrade(r, { kind: b.kind, target: b.target }, { n: b.n, on: b.on === true && b.n > 0 }, Math.max(1, Math.round((t - r.started_at) / 1000)));
    const done = await env.DB.prepare('UPDATE faults SET submitted_at=?, guess_kind=?, guess_target=?, result=?, score=? WHERE id=? AND submitted_at IS NULL').bind(t, b.kind, b.target, JSON.stringify(g), g.score, r.id).run();
    if (!done.meta.changes) fail(409, 'سُلّم هذا التحدي من قبل — Already submitted', 'submitted');
    await audit(env, ctx, 'fault_submit', r.project, 'ok', `${g.score}/100`);
    return [200, { result: g }];
  }
  return null;
}
export async function staffFaults(env) {
  const { results } = await env.DB.prepare('SELECT f.id, f.username, u.name, f.board, f.project, f.seed, f.kind, f.label, f.guess_kind, f.guess_target, f.result, f.score, f.started_at, f.submitted_at FROM faults f LEFT JOIN users u ON u.id = f.user_id WHERE f.submitted_at IS NOT NULL ORDER BY f.id DESC LIMIT 2000').all();
  return [200, { items: results.map(x => ({ ...x, result: JSON.parse(x.result) })) }];
}
