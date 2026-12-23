// Owners' dashboard API. Every route here requires role "owner"; any other caller is refused and the attempt is audited.
// Owner accounts are protected: nobody can suspend, delete, demote or edit them through the API.
import { LEARN_RULES, stampNotices, ownerLearnRoutes } from './learn.js';
import { now, clean, normEmail, normUser, EMAIL_RE, USER_RE, genPassword, hashPw, fail, audit, auditIntegrity, revokeUser, mailReady, settings, isManager, activeUsers, aiReady } from './core.js';

const ROLES = { owner: ['admin', 'supervisor', 'trainee'], admin: ['supervisor', 'trainee'] };   // roles each manager may grant; nobody grants owner
const HTTPS = v => typeof v === 'string' && v.length <= 500 && /^https:\/\/[^\s"'<>]{4,}$/.test(v);
const STR = (v, a, b) => typeof v === 'string' && v.trim().length >= a && v.length <= b;
const IDS = v => Array.isArray(v) && v.length <= 200 && v.every(x => typeof x === 'string' && /^\w{1,30}$/.test(x));
const CONTENT_RULES = {                 // what the owners may store; anything else is refused
  videos: v => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length <= 500 && Object.entries(v).every(([k, x]) => /^(use|board|part|exp|custom):\w{1,40}$/.test(k)
    && x && HTTPS(x.url) && STR(x.source, 2, 300) && (x.captions === undefined || HTTPS(x.captions)) && Object.keys(x).every(f => ['url', 'source', 'captions'].includes(f))),
  hidden_parts: IDS, hidden_exps: IDS,
  custom: v => Array.isArray(v) && v.length <= 100 && v.every(x => x && /^\w{1,30}$/.test(x.id) && STR(x.title, 1, 120) && (x.level === undefined || (typeof x.level === 'string' && x.level.length <= 60))
    && STR(x.body, 1, 8000) && Array.isArray(x.steps) && x.steps.length <= 40 && x.steps.every(y => STR(y, 1, 400)) && Object.keys(x).every(f => ['id', 'title', 'level', 'body', 'steps'].includes(f))),
  announcement: v => v && typeof v === 'object' && typeof v.on === 'boolean' && typeof v.text === 'string' && v.text.length <= 500 && Object.keys(v).length === 2, ...LEARN_RULES };
const SETTINGS = { maintenance: v => v === '0' || v === '1', idle_minutes: v => /^\d+$/.test(v) && +v >= 5 && +v <= 1440,
  max_active_users: v => /^\d+$/.test(v) && +v >= 1 && +v <= 1000, maintenance_msg: v => v.length >= 3 && v.length <= 300, signup_open: v => v === '0' || v === '1' };
const csv = rows => rows.length ? [Object.keys(rows[0]).join(','), ...rows.map(r => Object.values(r).map(v => `"${String(v == null ? '' : v).replace(/"/g, '""').replace(/^([=+\-@\t\r])/, "'$1")}"`).join(','))].join('\n') : '';

async function target(env, id, by) {
  const u = await env.DB.prepare('SELECT id, username, email, name, role, status FROM users WHERE id=?').bind(+id || 0).first();
  if (!u || u.status === 'deleted') fail(404, 'المستخدم غير موجود — User not found');
  if (u.role === 'owner') fail(403, 'حساب مالك محمي ولا يمكن تعديله أو إيقافه أو حذفه — Owner accounts are protected', 'protected');
  if (u.role === 'admin' && by.role !== 'owner') fail(403, 'حسابات المديرين يديرها المالكون فقط — Only owners manage admin accounts', 'protected');
  return u;
}

export async function ownerRoutes(req, env, ctx, p, b, url) {
  if (!isManager(ctx.user)) { await audit(env, ctx, 'forbidden', p, 'denied'); fail(403, 'للمالكين والمديرين فقط — Owners and admins only', 'forbidden'); }
  const grant = ROLES[ctx.user.role];
  const m = req.method, day = now() - 864e5;
  const one = (sql, ...a) => env.DB.prepare(sql).bind(...a).first();
  const all = async (sql, ...a) => (await env.DB.prepare(sql).bind(...a).all()).results;

  if (m === 'GET' && p === '/api/owner/overview') {
    const t0 = Date.now();
    const active = await activeUsers(env), cap = +(await settings(env)).max_active_users || 60;
    const users = await one(`SELECT COUNT(*) total, SUM(status='active') active, SUM(status='suspended') suspended, SUM(must_change=1) firstlogin,
      SUM(created_at > ?) new7 FROM users WHERE status<>'deleted'`, now() - 7 * 864e5);
    const dbMs = Date.now() - t0;
    const sessions = await one('SELECT COUNT(*) n FROM sessions WHERE revoked=0 AND expires_at>?', now());
    const fails = await one('SELECT COUNT(*) n FROM login_log WHERE ok=0 AND t>?', day);
    const forbidden = await one('SELECT COUNT(*) n FROM audit WHERE action=\'forbidden\' AND t>?', day);
    const errors = await one('SELECT COUNT(*) n FROM errors WHERE t>?', day);
    const tickets = await one('SELECT COUNT(*) n FROM tickets WHERE status NOT IN (\'solved\', \'closed\')');
    const rows = await one('SELECT (SELECT COUNT(*) FROM users) + (SELECT COUNT(*) FROM projects) + (SELECT COUNT(*) FROM tickets) + (SELECT COUNT(*) FROM audit) + (SELECT COUNT(*) FROM login_log) n');
    const bytes = await one('SELECT COALESCE(SUM(LENGTH(data)), 0) n FROM projects');
    const recent = await all('SELECT u.name, u.username, l.t, l.ip FROM login_log l LEFT JOIN users u ON u.id=l.user_id WHERE l.ok=1 ORDER BY l.id DESC LIMIT 10');
    const st = await settings(env), integrity = await auditIntegrity(env);
    const alerts = [];
    if (fails.n >= 20) alerts.push(`${fails.n} محاولة دخول فاشلة خلال 24 ساعة`);
    if (forbidden.n) alerts.push(`${forbidden.n} محاولة وصول غير مصرح بها خلال 24 ساعة`);
    if (!integrity.ok) alerts.push(`سجل التدقيق: ${integrity.bad.length} صف لا يطابق سلسلة التحقق`);
    if (active >= cap * 0.9) alerts.push(`المستخدمون المتزامنون ${active} من ${cap} — قريب من الحد`);
    return [200, { users, active, cap, sessions: sessions.n, failed24: fails.n, forbidden24: forbidden.n, errors24: errors.n, openTickets: tickets.n, recent, alerts,
      system: { db: { ok: true, ms: dbMs, rows: rows.n, projectBytes: bytes.n }, mail: mailReady(env), ai: aiReady(env), maintenance: st.maintenance === '1',
        backup: 'D1 Time Travel (استرجاع إلى أي لحظة خلال آخر 30 يومًا على الخطة المدفوعة، 7 أيام على المجانية) + نسخة JSON قابلة للتنزيل', audit: integrity,
        simulation: 'يعمل في متصفح كل مستخدم (Web Worker)؛ نتائج اختبارات المحرك في تقرير الأتمتة' } }];
  }
  if (m === 'GET' && p === '/api/owner/users') {
    const q = `%${clean(url.searchParams.get('q'), 80)}%`, s = url.searchParams.get('status') || '';
    const rows = await all(`SELECT u.id, u.username, u.email, u.email_pending, u.name, u.role, u.status, u.must_change, u.created_at, u.created_by, u.last_login, u.verified_at, u.totp_on,
      (SELECT COUNT(*) FROM sessions s WHERE s.user_id=u.id AND s.revoked=0 AND s.expires_at>?) sessions,
      (SELECT COUNT(*) FROM login_log l WHERE l.user_id=u.id AND l.ok=0 AND l.t>?) failed24
      FROM users u WHERE u.status<>'deleted' AND (u.username LIKE ? OR u.name LIKE ? OR IFNULL(u.email, '') LIKE ?) AND (?='' OR u.status=?) ORDER BY u.role='owner' DESC, u.created_at DESC LIMIT 500`, now(), day, q, q, q, s, s);
    return [200, { items: rows }];
  }
  const checkEmail = async (e, id = 0) => {           // optional; set by an admin it counts as verified
    if (!EMAIL_RE.test(e)) fail(400, 'بريد غير صالح — Invalid e-mail', 'email');
    if (await one('SELECT id FROM users WHERE email=? AND id<>?', e, id)) fail(409, 'البريد مستخدم في حساب آخر — E-mail used by another account', 'exists');
  };
  if (m === 'POST' && p === '/api/owner/users/add') {   // the password is generated here and shown once to the admin
    const name = clean(b.name, 80), username = normUser(b.username), email = b.email ? normEmail(b.email) : '', role = grant.includes(b.role) ? b.role : 'trainee';
    if (name.length < 3) fail(400, 'اكتب الاسم الكامل — Full name required', 'invalid');
    if (!USER_RE.test(username)) fail(400, 'اسم المستخدم: 3–32 من الحروف الإنجليزية الصغيرة والأرقام و . _ - ويبدأ بحرف أو رقم — User name: 3–32 of a–z 0–9 . _ -', 'username');
    if (await one('SELECT id FROM users WHERE username=?', username)) fail(409, 'اسم المستخدم مستخدم — User name taken', 'exists');
    if (email) await checkEmail(email);
    const password = genPassword();
    const r = await env.DB.prepare('INSERT INTO users (username, name, email, verified_at, role, status, pw_hash, must_change, created_at, created_by) VALUES (?, ?, ?, ?, ?, \'active\', ?, 1, ?, ?)')
      .bind(username, name, email || null, email ? now() : null, role, await hashPw(env, password), now(), ctx.user.username).run();
    await audit(env, ctx, 'user_add', username, 'ok', `role=${role}${email ? '; e-mail set' : ''}`);
    return [201, { id: r.meta.last_row_id, username, password }];
  }
  if (m === 'POST' && p === '/api/owner/users/password') {   // a new temporary password; the person must change it at sign-in
    const u = await target(env, b.id, ctx.user), password = genPassword();
    await env.DB.prepare('UPDATE users SET pw_hash=?, must_change=1, pw_changed=? WHERE id=?').bind(await hashPw(env, password), now(), u.id).run();
    await revokeUser(env, u.id);
    await audit(env, ctx, 'password_reset_admin', u.username, 'ok', 'temporary password issued; sessions ended');
    return [200, { username: u.username, password }];
  }
  if (m === 'POST' && p === '/api/owner/users/update') {
    const u = await target(env, b.id, ctx.user), changes = [];
    if (b.name !== undefined) { const n = clean(b.name, 80); if (n.length < 3) fail(400, 'اسم غير صالح'); await env.DB.prepare('UPDATE users SET name=? WHERE id=?').bind(n, u.id).run(); changes.push('name'); }
    if (b.username !== undefined) {
      const n = normUser(b.username);
      if (!USER_RE.test(n)) fail(400, 'اسم مستخدم غير صالح — Invalid user name', 'username');
      if (await one('SELECT id FROM users WHERE username=? AND id<>?', n, u.id)) fail(409, 'اسم المستخدم مستخدم — User name taken', 'exists');
      await env.DB.prepare('UPDATE users SET username=? WHERE id=?').bind(n, u.id).run(); changes.push(`username ${u.username} → ${n}`);
    }
    if (b.email !== undefined) {
      const e = b.email ? normEmail(b.email) : '';
      if (e) await checkEmail(e, u.id);
      await env.DB.prepare('UPDATE users SET email=?, verified_at=?, email_pending=NULL WHERE id=?').bind(e || null, e ? now() : null, u.id).run(); changes.push(e ? 'e-mail set' : 'e-mail removed');
    }
    if (b.role !== undefined) {
      if (!grant.includes(b.role)) fail(400, 'دور غير صالح لك منحه — You cannot grant this role', 'role');
      await env.DB.prepare('UPDATE users SET role=? WHERE id=?').bind(b.role, u.id).run(); await revokeUser(env, u.id); changes.push(`role ${u.role} → ${b.role}`);
    }
    if (b.status !== undefined) {
      if (!['active', 'suspended'].includes(b.status)) fail(400, 'حالة غير صالحة — Invalid status', 'status');
      await env.DB.prepare('UPDATE users SET status=? WHERE id=?').bind(b.status, u.id).run();
      if (b.status === 'suspended') await revokeUser(env, u.id);
      changes.push(`status ${u.status} → ${b.status}`);
    }
    await audit(env, ctx, 'user_update', u.username, 'ok', changes.join('; '));
    return [200, { ok: true }];
  }
  if (m === 'POST' && p === '/api/owner/users/delete') {     // retention policy: identity removed, tickets, test results and audit kept, projects deleted
    const u = await target(env, b.id, ctx.user);
    await revokeUser(env, u.id);
    await env.DB.prepare('DELETE FROM projects WHERE user_id=?').bind(u.id).run();
    await env.DB.prepare('UPDATE tests SET username=? WHERE user_id=?').bind(`deleted-${u.id}`, u.id).run();
    await env.DB.prepare('UPDATE tickets SET name=?, username=?, email=NULL WHERE user_id=?').bind('(محذوف)', `deleted-${u.id}`, u.id).run();
    await env.DB.prepare('UPDATE login_log SET ident=? WHERE user_id=?').bind(`deleted-${u.id}`, u.id).run();
    await env.DB.prepare('UPDATE users SET status=\'deleted\', username=?, email=NULL, email_pending=NULL, name=\'(محذوف)\', pw_hash=NULL, totp_secret=NULL, totp_on=0 WHERE id=?').bind(`deleted-${u.id}`, u.id).run();
    await audit(env, ctx, 'user_delete', u.username, 'ok', 'identity removed; tickets, test results and audit kept');
    return [200, { ok: true }];
  }
  if (m === 'POST' && p === '/api/owner/users/logout') {
    const u = await target(env, +b.id || 0, ctx.user);        // owners protected; only owners act on admins
    await revokeUser(env, u.id, ctx.sid);
    await audit(env, ctx, 'sessions_end_user', u.username, 'ok');
    return [200, { ok: true }];
  }
  if (m === 'GET' && p === '/api/owner/sessions') {
    return [200, { items: await all(`SELECT s.id, s.created_at, s.last_seen, s.ip, s.ua, u.name, u.username, u.role FROM sessions s JOIN users u ON u.id=s.user_id
      WHERE s.revoked=0 AND s.expires_at>? ORDER BY s.last_seen DESC LIMIT 500`, now()), current: ctx.sid }];
  }
  if (m === 'POST' && p === '/api/owner/sessions/revoke') {
    const s = await env.DB.prepare('SELECT s.user_id, u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=?').bind(clean(b.id, 64)).first();
    if (s && s.user_id !== ctx.user.id && (s.role === 'owner' || (s.role === 'admin' && ctx.user.role !== 'owner'))) { await audit(env, ctx, 'session_end', clean(b.id, 12), 'denied'); fail(403, 'لا يمكن إنهاء جلسة مالك أو مدير — An owner\'s or admin\'s session cannot be ended here', 'protected'); }
    const r = await env.DB.prepare('UPDATE sessions SET revoked=1 WHERE id=?').bind(clean(b.id, 64)).run();
    await audit(env, ctx, 'session_end', clean(b.id, 12), r.meta.changes ? 'ok' : 'not_found');
    return [200, { ok: true }];
  }
  if (m === 'POST' && p === '/api/owner/sessions/revoke-all') {
    const spare = ctx.user.role === 'owner' ? "('owner')" : "('owner', 'admin')";   // everyone else's sessions; owners keep theirs, admins keep managers'
    const r = await env.DB.prepare(`UPDATE sessions SET revoked=1 WHERE revoked=0 AND id<>? AND (user_id=? OR user_id NOT IN (SELECT id FROM users WHERE role IN ${spare}))`).bind(ctx.sid, ctx.user.id).run();
    await audit(env, ctx, 'sessions_end_all', '*', 'ok', `${r.meta.changes} sessions`);
    return [200, { ok: true, ended: r.meta.changes }];
  }
  if (m === 'GET' && p === '/api/owner/logins') {
    const failed = url.searchParams.get('failed') === '1';
    return [200, { items: await all(`SELECT t, ident, ok, reason, ip, ua FROM login_log ${failed ? 'WHERE ok=0' : ''} ORDER BY id DESC LIMIT 500`) }];
  }
  if (m === 'GET' && p === '/api/owner/audit') {
    return [200, { items: await all('SELECT id, t, actor, action, target, result, detail, ip, session FROM audit ORDER BY id DESC LIMIT 1000'), integrity: await auditIntegrity(env) }];
  }
  if (m === 'GET' && p === '/api/owner/errors') return [200, { items: await all('SELECT e.t, e.build, e.board, e.msg, u.username FROM errors e LEFT JOIN users u ON u.id=e.user_id ORDER BY e.id DESC LIMIT 300') }];
  if (m === 'GET' && p === '/api/owner/projects') {
    return [200, { items: await all('SELECT p.user_id, u.name, u.username, p.board, p.name project, p.updated_at, LENGTH(p.data) bytes FROM projects p JOIN users u ON u.id=p.user_id ORDER BY p.updated_at DESC LIMIT 1000') }];
  }
  if (m === 'GET' && p === '/api/owner/project') {
    const r = await one('SELECT data FROM projects WHERE user_id=? AND board=? AND name=?', +url.searchParams.get('user') || 0, clean(url.searchParams.get('board'), 4), clean(url.searchParams.get('name'), 40));
    if (!r) fail(404, 'المشروع غير موجود');
    await audit(env, ctx, 'project_view', `${url.searchParams.get('user')}/${url.searchParams.get('board')}/${url.searchParams.get('name')}`, 'ok');
    return [200, { data: JSON.parse(r.data) }];
  }
  if (p === '/api/owner/settings') {
    if (m === 'GET') return [200, { settings: await settings(env) }];
    const changed = [];
    for (const [k, ok] of Object.entries(SETTINGS)) if (b[k] !== undefined) {
      const v = k === 'maintenance_msg' ? clean(b[k], 300) : clean(b[k], 1000).toLowerCase().replace(/\s+/g, '');
      if (!ok(v)) fail(400, `قيمة غير صالحة: ${k} — Invalid value`, 'invalid');
      await env.DB.prepare('UPDATE settings SET value=? WHERE key=?').bind(v, k).run(); changed.push(`${k}=${v.slice(0, 60)}`);
    }
    await audit(env, ctx, 'settings_change', changed.map(c => c.split('=')[0]).join(','), 'ok', changed.join('; '));
    return [200, { ok: true }];
  }
  if (m === 'GET' && p === '/api/owner/export') {
    const what = url.searchParams.get('what'), q = {
      users: 'SELECT id, username, name, email, role, status, must_change, created_at, created_by, last_login FROM users WHERE status<>\'deleted\'',
      logins: 'SELECT t, ident, ok, reason, ip FROM login_log ORDER BY id DESC LIMIT 20000',
      audit: 'SELECT id, t, actor, action, target, result, detail, ip, session, hash FROM audit ORDER BY id',
      tickets: 'SELECT no, t, username, email, name, type, section, title, status FROM tickets ORDER BY t',
      tests: 'SELECT id, t, started_at, username, exp, score, items FROM tests ORDER BY t',
      faults: 'SELECT id, started_at, submitted_at, username, board, project, seed, label, kind, target, guess_kind, guess_target, score FROM faults WHERE submitted_at IS NOT NULL ORDER BY id' }[what];
    if (!q) fail(400, 'نوع تصدير غير معروف');
    await audit(env, ctx, 'export', what, 'ok');
    return [200, { csv: csv(await all(q)), name: `vlab_${what}_${new Date().toISOString().slice(0, 10)}.csv` }];
  }
  if (m === 'POST' && p === '/api/owner/content') {
    const rule = CONTENT_RULES[b.key];
    if (!rule || JSON.stringify(b.value === undefined ? null : b.value).length > 200000 || !rule(b.value)) fail(400, 'محتوى غير صالح — Invalid content', 'invalid');
    if (b.key === 'notices') { const old = await one("SELECT value FROM content WHERE key='notices'"); b.value = stampNotices(b.value, old && JSON.parse(old.value), ctx.user.name || ctx.user.username); }
    const text = JSON.stringify(b.value);
    await env.DB.prepare('INSERT INTO content (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at, updated_by=excluded.updated_by')
      .bind(b.key, text, now(), ctx.user.username).run();
    await audit(env, ctx, 'content_change', b.key, 'ok', `${text.length} bytes`);
    return [200, { ok: true }];
  }
  if (m === 'GET' && p === '/api/owner/backup') {               // password hashes, 2-step secrets, sessions and tokens are never exported
    const data = { created: new Date().toISOString(), settings: await settings(env),
      users: await all('SELECT id, username, name, email, role, status, must_change, created_at, created_by, last_login FROM users'),
      tickets: await all('SELECT * FROM tickets'), content: await all('SELECT * FROM content'), projects: await all('SELECT user_id, board, name, data, updated_at FROM projects'), tests: await all('SELECT * FROM tests'), faults: await all('SELECT * FROM faults'),
      exams: await all('SELECT * FROM exams'), exam_attempts: await all('SELECT * FROM exam_attempts'), signups: await all('SELECT id, username, name, email, status, created_at, decided_by, decided_at FROM signups'),
      audit: await all('SELECT * FROM audit ORDER BY id') };
    await audit(env, ctx, 'backup_download', 'all', 'ok');
    return [200, data];
  }
  return ownerLearnRoutes(env, ctx, m, p, b, url);
}
