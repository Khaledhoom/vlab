// Sign-up requests, owner-built exams graded on the server, and the rules for courses, the media library and notices.
// Answers never leave the server: trainees get the questions without them, and the score is computed here.
import { now, clean, normEmail, normUser, EMAIL_RE, USER_RE, fail, hashPw, pwProblem, limited, audit } from './core.js';

const STR = (v, a, b) => typeof v === 'string' && v.trim().length >= a && v.length <= b;
const HTTPS = v => typeof v === 'string' && v.length <= 500 && /^https:\/\/[^\s"'<>]{4,}$/.test(v);
const ID = v => typeof v === 'string' && /^\w{1,30}$/.test(v);
const only = (x, keys) => x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).every(k => keys.includes(k));
const ROLESET = ['trainee', 'supervisor', 'admin', 'owner'];

// ---------- content the owners manage: courses, media library, notices ----------
export const LEARN_RULES = {
  courses: v => Array.isArray(v) && v.length <= 100 && v.every(c => only(c, ['id', 'name', 'desc', 'level', 'exps', 'boards', 'materials', 'exams']) && ID(c.id) && STR(c.name, 2, 120)
    && (c.desc === undefined || STR(c.desc, 0, 2000)) && (c.level === undefined || STR(c.level, 0, 60))
    && Array.isArray(c.exps) && c.exps.length <= 100 && c.exps.every(ID) && (c.boards === undefined || (Array.isArray(c.boards) && c.boards.every(b => /^B[1-5]$/.test(b))))
    && (c.exams === undefined || (Array.isArray(c.exams) && c.exams.length <= 50 && c.exams.every(n => Number.isInteger(n) && n > 0)))
    && (c.materials === undefined || (Array.isArray(c.materials) && c.materials.length <= 40 && c.materials.every(m => only(m, ['title', 'url']) && STR(m.title, 1, 200) && HTTPS(m.url))))),
  media: v => Array.isArray(v) && v.length <= 300 && v.every(m => only(m, ['id', 'title', 'url', 'cat']) && ID(m.id) && STR(m.title, 1, 200) && HTTPS(m.url) && (m.cat === undefined || STR(m.cat, 0, 60))),
  notices: v => Array.isArray(v) && v.length <= 200 && v.every(n => only(n, ['id', 'title', 'text', 'to', 'at', 'until', 'archived', 'by', 'created']) && ID(n.id) && STR(n.title, 1, 150) && STR(n.text, 1, 3000)
    && Array.isArray(n.to) && n.to.length >= 1 && n.to.every(r => ROLESET.includes(r)) && Number.isFinite(n.at) && (n.until === undefined || n.until === null || Number.isFinite(n.until)) && typeof n.archived === 'boolean')
};
export function stampNotices(value, prev, by) {           // the issuing owner and the time are set here, never taken from the request
  const old = Object.fromEntries((prev || []).map(n => [n.id, n]));
  return value.map(n => old[n.id] ? { ...n, by: old[n.id].by, created: old[n.id].created } : { ...n, by, created: now() });
}
export function visibleContent(c, user, manager) {        // a trainee sees only the notices meant for them, published and not archived
  if (Array.isArray(c.notices) && !manager) c.notices = c.notices.filter(n => !n.archived && n.at <= now() && (!n.until || n.until > now()) && n.to.includes(user.role));
  return c;
}

// ---------- sign-up requests ----------
export async function signup(env, ctx, b) {
  if (ctx.st.signup_open !== '1') fail(403, 'إنشاء الحسابات مغلق حاليًا؛ راجع الإدارة — Sign-up is closed', 'closed');
  if (b.website) return [200, { ok: true }];                // a bot filled the hidden field
  if (await limited(env, `signup:${ctx.ip}`, 5, 3600e3)) fail(429, 'طلبات كثيرة، حاول لاحقًا — Too many requests', 'rate_limited');
  const name = clean(b.name, 80), username = normUser(b.username), email = b.email ? normEmail(b.email) : '';
  if (name.length < 6 || !/\s/.test(name)) fail(400, 'اكتب الاسم الثلاثي — Full name required', 'name');
  if (!USER_RE.test(username)) fail(400, 'اسم المستخدم: 3–32 من الحروف الإنجليزية الصغيرة والأرقام و . _ - — User name: 3–32 of a–z 0–9 . _ -', 'username');
  if (email && !EMAIL_RE.test(email)) fail(400, 'البريد غير صالح — Invalid e-mail', 'email');
  if (b.password !== b.confirm) fail(400, 'تأكيد كلمة المرور لا يطابق — Passwords do not match', 'confirm');
  if (b.terms !== true) fail(400, 'يجب الموافقة على شروط الاستخدام — Accept the terms of use', 'terms');
  const prob = pwProblem(b.password, username); if (prob) fail(400, prob, 'password');
  if (await env.DB.prepare('SELECT id FROM users WHERE username=?').bind(username).first()
    || await env.DB.prepare("SELECT id FROM signups WHERE username=? AND status='pending'").bind(username).first()) fail(409, 'اسم المستخدم مستخدم — User name taken', 'exists');
  if (email && (await env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first()
    || await env.DB.prepare("SELECT id FROM signups WHERE email=? AND status='pending'").bind(email).first())) fail(409, 'البريد مستخدم — E-mail in use', 'exists');
  await env.DB.prepare('INSERT INTO signups (username, name, email, pw_hash, created_at, ip) VALUES (?, ?, ?, ?, ?, ?)').bind(username, name, email || null, await hashPw(env, b.password), now(), ctx.ip).run();
  await audit(env, { ...ctx, actor: username }, 'signup_request', username, 'ok', '');
  return [201, { ok: true }];
}

// ---------- exams ----------
const QTYPES = ['mc', 'tf', 'num', 'text', 'lab'];
function examProblem(e) {                                   // → reason, or '' when the exam can be stored
  if (!STR(e.title, 2, 150)) return 'عنوان الاختبار مطلوب — Title required';
  if (!Number.isInteger(e.minutes) || e.minutes < 1 || e.minutes > 300) return 'المدة من 1 إلى 300 دقيقة — Duration 1–300 min';
  if (!Number.isInteger(e.pass) || e.pass < 0 || e.pass > 100) return 'درجة النجاح من 0 إلى 100 — Pass mark 0–100';
  if (!Number.isInteger(e.attempts) || e.attempts < 1 || e.attempts > 20) return 'عدد المحاولات من 1 إلى 20 — Attempts 1–20';
  if (!['draft', 'open', 'archived'].includes(e.status)) return 'حالة غير صالحة — Invalid status';
  if (e.opens_at != null && !Number.isFinite(e.opens_at) || e.closes_at != null && !Number.isFinite(e.closes_at) || (e.opens_at && e.closes_at && e.closes_at <= e.opens_at)) return 'وقت الإتاحة والإغلاق غير صالحين — Invalid window';
  if (!Array.isArray(e.questions) || e.questions.length < 1 || e.questions.length > 100) return 'من سؤال إلى 100 سؤال — 1–100 questions';
  for (const [i, q] of e.questions.entries()) {
    const bad = `السؤال ${i + 1} غير مكتمل — Question ${i + 1} is incomplete`;
    if (!only(q, ['type', 'q', 'options', 'answer', 'tol', 'unit', 'points', 'exp']) || !QTYPES.includes(q.type) || !STR(q.q, 2, 1500) || !Number.isInteger(q.points) || q.points < 1 || q.points > 50) return bad;
    if (q.type === 'mc' && !(Array.isArray(q.options) && q.options.length >= 2 && q.options.length <= 8 && q.options.every(o => STR(o, 1, 300)) && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length)) return bad;
    if (q.type === 'tf' && typeof q.answer !== 'boolean') return bad;
    if (q.type === 'num' && !(Number.isFinite(q.answer) && Number.isFinite(q.tol) && q.tol >= 0 && q.tol <= 50 && (q.unit === undefined || STR(q.unit, 0, 20)))) return bad;
    if (q.type === 'text' && !(Array.isArray(q.answer) && q.answer.length >= 1 && q.answer.length <= 10 && q.answer.every(k => STR(k, 1, 60)))) return bad;
    if (q.type === 'lab' && !ID(q.exp)) return bad;
  }
  return '';
}
const forTrainee = qs => qs.map(q => ({ type: q.type, q: q.q, points: q.points, ...(q.type === 'mc' ? { options: q.options } : {}), ...(q.unit ? { unit: q.unit } : {}), ...(q.type === 'lab' ? { exp: q.exp } : {}) }));
const norm = s => String(s || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
async function grade(env, att, qs, answers) {               // → { marks, score }
  const marks = await Promise.all(qs.map(async (q, i) => {
    const a = answers[i];
    if (q.type === 'mc') return a === q.answer ? q.points : 0;
    if (q.type === 'tf') return a === q.answer ? q.points : 0;
    if (q.type === 'num') { const v = typeof a === 'number' ? a : parseFloat(String(a).replace(',', '.')); return Number.isFinite(v) && Math.abs(v - q.answer) <= Math.abs(q.answer) * q.tol / 100 + 1e-12 ? q.points : 0; }
    if (q.type === 'text') { const t = norm(a); return t && q.answer.every(k => t.includes(norm(k))) ? q.points : 0; }
    // a lab task: the best practical test the trainee submitted for that experiment during this attempt, scaled to the points
    const r = await env.DB.prepare('SELECT MAX(score) s FROM tests WHERE user_id=? AND exp=? AND t>=?').bind(att.user_id, q.exp, att.started_at).first();
    return Math.round((r && r.s || 0) * q.points / 100 * 10) / 10;
  }));
  const total = qs.reduce((s, q) => s + q.points, 0);
  return { marks, score: Math.round(100 * marks.reduce((s, m) => s + m, 0) / total) };
}
const GRACE = 90e3;                                         // seconds of network slack after the time runs out

export async function examRoutes(env, ctx, m, p, b) {
  const u = ctx.user;
  if (m === 'GET' && p === '/api/exams') {
    const t = now(), { results } = await env.DB.prepare("SELECT id, title, course, minutes, pass, attempts, opens_at, closes_at, show_result, data FROM exams WHERE status='open' ORDER BY id DESC").all();
    const out = [];
    for (const e of results) {
      const mine = (await env.DB.prepare('SELECT id, started_at, submitted_at, score, passed FROM exam_attempts WHERE exam_id=? AND user_id=? ORDER BY id').bind(e.id, u.id).all()).results;
      out.push({ id: e.id, title: e.title, course: e.course, minutes: e.minutes, pass: e.pass, attempts: e.attempts, opens_at: e.opens_at, closes_at: e.closes_at, questions: JSON.parse(e.data).length,
        available: (!e.opens_at || e.opens_at <= t) && (!e.closes_at || e.closes_at > t), used: mine.length,
        results: e.show_result ? mine.filter(a => a.submitted_at).map(a => ({ score: a.score, passed: !!a.passed, at: a.submitted_at })) : mine.filter(a => a.submitted_at).map(a => ({ at: a.submitted_at })) });
    }
    return [200, out];
  }
  if (m === 'POST' && p === '/api/exams/start') {
    const e = await env.DB.prepare("SELECT * FROM exams WHERE id=? AND status='open'").bind(+b.id || 0).first(), t = now();
    if (!e) fail(404, 'الاختبار غير متاح — Exam not available', 'unavailable');
    if ((e.opens_at && e.opens_at > t) || (e.closes_at && e.closes_at <= t)) fail(403, 'الاختبار خارج وقت الإتاحة — Outside the exam window', 'window');
    let a = await env.DB.prepare('SELECT * FROM exam_attempts WHERE exam_id=? AND user_id=? AND submitted_at IS NULL ORDER BY id DESC').bind(e.id, u.id).first();
    if (a && a.started_at + e.minutes * 60e3 + GRACE < t) { await finish(env, a, e, [], t); a = null; }   // an attempt left open past its time
    if (!a) {
      const n = await env.DB.prepare('SELECT COUNT(*) n FROM exam_attempts WHERE exam_id=? AND user_id=?').bind(e.id, u.id).first();
      if (n.n >= e.attempts) fail(403, 'استنفدت عدد المحاولات — No attempts left', 'attempts');
      const r = await env.DB.prepare('INSERT INTO exam_attempts (exam_id, user_id, username, started_at) VALUES (?, ?, ?, ?)').bind(e.id, u.id, u.username, t).run();
      a = { id: r.meta.last_row_id, started_at: t };
      await audit(env, ctx, 'exam_start', `exam ${e.id}`, 'ok', '');
    }
    return [200, { attempt: a.id, title: e.title, ends_at: a.started_at + e.minutes * 60e3, questions: forTrainee(JSON.parse(e.data)) }];
  }
  if (m === 'POST' && p === '/api/exams/submit') {
    const a = await env.DB.prepare('SELECT * FROM exam_attempts WHERE id=? AND user_id=?').bind(+b.attempt || 0, u.id).first();
    if (!a) fail(404, 'محاولة غير موجودة — Attempt not found', 'not_found');
    if (a.submitted_at) fail(409, 'سُلّمت هذه المحاولة من قبل — Already submitted', 'submitted');
    const e = await env.DB.prepare('SELECT * FROM exams WHERE id=?').bind(a.exam_id).first(), t = now();
    const late = t > a.started_at + e.minutes * 60e3 + GRACE;
    const answers = Array.isArray(b.answers) ? b.answers.slice(0, 100).map(x => typeof x === 'string' ? x.slice(0, 500) : x) : [];
    const r = await finish(env, a, e, late ? [] : answers, t);
    await audit(env, ctx, 'exam_submit', `exam ${e.id}`, late ? 'late' : 'ok', `score ${r.score}`);
    return [200, e.show_result ? { score: r.score, passed: r.score >= e.pass, pass: e.pass, late } : { submitted: true, late }];
  }
  return null;
}
async function finish(env, a, e, answers, t) {
  const r = await grade(env, a, JSON.parse(e.data), answers);
  await env.DB.prepare('UPDATE exam_attempts SET submitted_at=?, answers=?, marks=?, score=?, passed=? WHERE id=? AND submitted_at IS NULL')
    .bind(t, JSON.stringify(answers), JSON.stringify(r.marks), r.score, r.score >= e.pass ? 1 : 0, a.id).run();
  return r;
}

// ---------- owners: sign-ups and exams ----------
export async function ownerLearnRoutes(env, ctx, m, p, b, url) {
  if (m === 'GET' && p === '/api/owner/signups') {
    return [200, (await env.DB.prepare("SELECT id, username, name, email, created_at, status, decided_by, decided_at FROM signups ORDER BY status='pending' DESC, id DESC LIMIT 300").all()).results];
  }
  if (m === 'POST' && p === '/api/owner/signups/decide') {
    const s = await env.DB.prepare("SELECT * FROM signups WHERE id=? AND status='pending'").bind(+b.id || 0).first();
    if (!s) fail(404, 'الطلب غير موجود أو سبق البت فيه — Request not found or already decided', 'not_found');
    if (b.approve === true) {
      if (await env.DB.prepare('SELECT id FROM users WHERE username=?').bind(s.username).first()) fail(409, 'اسم المستخدم أُخذ في هذه الأثناء — User name taken meanwhile', 'exists');
      if (s.email && await env.DB.prepare('SELECT id FROM users WHERE email=?').bind(s.email).first()) fail(409, 'البريد مستخدم — E-mail in use', 'exists');
      await env.DB.prepare("INSERT INTO users (username, name, email, role, status, pw_hash, must_change, created_at, created_by, pw_changed, terms_at) VALUES (?, ?, ?, 'trainee', 'active', ?, 0, ?, ?, ?, ?)")
        .bind(s.username, s.name, s.email || null, s.pw_hash, now(), `signup:${ctx.user.username}`, now(), s.created_at).run();   // terms accepted with the request; the e-mail stays unverified until confirmed
    }
    await env.DB.prepare('UPDATE signups SET status=?, decided_by=?, decided_at=?, pw_hash=? WHERE id=?').bind(b.approve === true ? 'approved' : 'rejected', ctx.user.username, now(), '-', s.id).run();
    await audit(env, ctx, b.approve === true ? 'signup_approve' : 'signup_reject', s.username, 'ok', '');
    return [200, { ok: true }];
  }
  if (m === 'GET' && p === '/api/owner/exams') {
    const { results } = await env.DB.prepare('SELECT e.*, (SELECT COUNT(*) FROM exam_attempts a WHERE a.exam_id=e.id) n FROM exams e ORDER BY e.id DESC').all();
    return [200, results.map(e => ({ ...e, questions: JSON.parse(e.data), data: undefined }))];
  }
  if (m === 'POST' && p === '/api/owner/exams/save') {
    const e = { title: clean(b.title, 150), course: clean(b.course, 30) || null, minutes: +b.minutes, pass: +b.pass, attempts: +b.attempts, opens_at: b.opens_at ? +b.opens_at : null, closes_at: b.closes_at ? +b.closes_at : null,
      show_result: b.show_result === false ? 0 : 1, status: b.status || 'draft', questions: b.questions };
    const prob = examProblem(e); if (prob) fail(400, prob, 'invalid');
    const data = JSON.stringify(e.questions); if (data.length > 200000) fail(400, 'الاختبار كبير جدًا — Exam too large', 'invalid');
    let id = +b.id || 0;
    if (id) {
      const old = await env.DB.prepare('SELECT id FROM exams WHERE id=?').bind(id).first(); if (!old) fail(404, 'الاختبار غير موجود — Exam not found');
      await env.DB.prepare('UPDATE exams SET title=?, course=?, data=?, minutes=?, pass=?, attempts=?, opens_at=?, closes_at=?, show_result=?, status=?, updated_at=? WHERE id=?')
        .bind(e.title, e.course, data, e.minutes, e.pass, e.attempts, e.opens_at, e.closes_at, e.show_result, e.status, now(), id).run();
    } else id = (await env.DB.prepare('INSERT INTO exams (title, course, data, minutes, pass, attempts, opens_at, closes_at, show_result, status, created_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(e.title, e.course, data, e.minutes, e.pass, e.attempts, e.opens_at, e.closes_at, e.show_result, e.status, ctx.user.username, now()).run()).meta.last_row_id;
    await audit(env, ctx, 'exam_save', `exam ${id}`, 'ok', `${e.status}; ${e.questions.length} questions`);
    return [200, { id }];
  }
  if (m === 'POST' && p === '/api/owner/exams/delete') {    // an exam that has attempts is archived, never erased with its grades
    const e = await env.DB.prepare('SELECT id, (SELECT COUNT(*) FROM exam_attempts a WHERE a.exam_id=exams.id) n FROM exams WHERE id=?').bind(+b.id || 0).first();
    if (!e) fail(404, 'الاختبار غير موجود — Exam not found');
    if (e.n) await env.DB.prepare("UPDATE exams SET status='archived', updated_at=? WHERE id=?").bind(now(), e.id).run();
    else await env.DB.prepare('DELETE FROM exams WHERE id=?').bind(e.id).run();
    await audit(env, ctx, e.n ? 'exam_archive' : 'exam_delete', `exam ${e.id}`, 'ok', '');
    return [200, { archived: !!e.n }];
  }
  if (m === 'GET' && p === '/api/owner/exams/results') {
    const id = +url.searchParams.get('id') || 0;
    return [200, (await env.DB.prepare('SELECT a.id, a.username, u.name, a.started_at, a.submitted_at, a.score, a.passed, a.answers, a.marks FROM exam_attempts a LEFT JOIN users u ON u.id=a.user_id WHERE a.exam_id=? ORDER BY a.id DESC LIMIT 2000').bind(id).all()).results];
  }
  return null;
}
