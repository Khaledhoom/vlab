// Accounts: owners and admins create them (user name + generated password); people sign in with the user name, must
// replace the given password at the first sign-in, and may add an e-mail later (verified by a one-time link) to be able
// to recover a forgotten password by themselves. Owners and admins can use a second step (TOTP).
// Responses never reveal whether a user name or e-mail exists, except after the correct password has been given.
import { signup } from './learn.js';
import { now, sha256, b32, clean, normEmail, normUser, EMAIL_RE, fail, hashPw, checkPw, pwProblem, totpCheck, limited, newSession, sessionCookie, revokeUser, newToken, useToken, audit, sendMail, mailReady, siteURL, isManager, activeUsers, unhit } from './core.js';

const GENERIC_LOGIN = 'اسم المستخدم أو كلمة المرور غير صحيحة — Wrong user name or password';
const FOOT = '\n\nCopyright © RAKAN 2026 — All Rights Reserved.';
const findUser = (env, ident) => ident.includes('@')
  ? env.DB.prepare('SELECT * FROM users WHERE email=? AND verified_at IS NOT NULL AND status<>\'deleted\'').bind(normEmail(ident)).first()
  : env.DB.prepare('SELECT * FROM users WHERE username=? AND status<>\'deleted\'').bind(normUser(ident)).first();

async function sendEmailVerify(env, req, user, email) {
  const tok = await newToken(env, user.id, 'verify', 24 * 3600e3), link = `${siteURL(env, req)}/verify?token=${tok}`;
  return sendMail(env, [email], 'تأكيد البريد في المعمل الهندسي الافتراضي — Confirm your e-mail',
    `مرحبًا ${user.name}،\n\nأُضيف هذا البريد إلى حسابك (${user.username}) في المعمل الهندسي الافتراضي المتكامل. لتأكيده افتح الرابط التالي (صالح 24 ساعة ولمرة واحدة):\n${link}\n\nبعد التأكيد يمكنك استعادة كلمة المرور بنفسك عبر البريد. إذا لم تطلب ذلك فتجاهل الرسالة.\n\n— Open the link above within 24 hours to confirm this e-mail for account ${user.username}.${FOOT}`);
}
async function sendReset(env, req, user) {
  const tok = await newToken(env, user.id, 'reset', 30 * 60e3), link = `${siteURL(env, req)}/login?reset=${tok}`;
  return sendMail(env, [user.email], 'استعادة كلمة المرور — Password reset',
    `مرحبًا ${user.name}،\n\nطُلب تعيين كلمة مرور جديدة لحسابك (${user.username}). افتح الرابط التالي خلال 30 دقيقة (يُستخدم مرة واحدة):\n${link}\n\nإذا لم تطلب ذلك فتجاهل الرسالة؛ كلمة مرورك الحالية لم تتغير.\n\n— Open the link within 30 minutes to set a new password (single use). If you did not ask, ignore this message.${FOOT}`);
}

export async function authRoutes(req, env, ctx, p, b) {
  const st = ctx.st;
  if (p === '/api/auth/signup') return signup(env, ctx, b);
  if (p === '/api/auth/login') {
    const ident = clean(b.username, 120).toLowerCase();
    // the attempt is counted before the password is checked, in one statement, so simultaneous guesses cannot pass the limit
    if (await limited(env, `login:${ctx.ip}`, 20, 15 * 60e3) || await limited(env, `fail:${ident}:${ctx.ip}`, 5, 15 * 60e3) || await limited(env, `fail:${ident}`, 50, 15 * 60e3)) {   // a stranger elsewhere cannot lock the account with 5 guesses
      await logLogin(env, ctx, ident, null, false, 'rate_limited');
      fail(429, 'محاولات كثيرة، انتظر 15 دقيقة — Too many attempts, wait 15 minutes', 'rate_limited');
    }
    const u = ident ? await findUser(env, ident) : null;
    const ok = await checkPw(env, u && u.pw_hash, String(b.password || ''));
    if (!u || !ok) {
      const req0 = !u && ident && await env.DB.prepare("SELECT pw_hash FROM signups WHERE username=? AND status='pending'").bind(ident).first();
      if (req0 && await checkPw(env, req0.pw_hash, String(b.password || ''))) fail(403, 'طلب حسابك قيد المراجعة؛ ستتمكن من الدخول بعد موافقة الإدارة — Your sign-up is awaiting approval', 'pending');
      await logLogin(env, ctx, ident, u && u.id, false, u ? 'password' : 'unknown');
      fail(401, GENERIC_LOGIN, 'auth');
    }
    await unhit(env, `fail:${ident}:${ctx.ip}`); await unhit(env, `fail:${ident}`);   // a right password is not a failed attempt
    if (u.status === 'suspended') { await logLogin(env, ctx, ident, u.id, false, 'suspended'); fail(403, 'الحساب موقوف؛ راجع الإدارة — Account suspended', 'suspended'); }
    if (st.maintenance === '1' && !isManager(u)) { await logLogin(env, ctx, ident, u.id, false, 'maintenance'); fail(503, st.maintenance_msg, 'maintenance'); }
    if (!isManager(u) && await activeUsers(env, u.id) >= (+st.max_active_users || 60)) { await logLogin(env, ctx, ident, u.id, false, 'capacity'); fail(503, full(st), 'capacity'); }
    if (u.totp_on) return [200, { mfa: true, ticket: await newToken(env, u.id, 'mfa', 5 * 60e3) }];
    return done(env, req, ctx, u, ident, b.remember === true);
  }
  if (p === '/api/auth/mfa') {
    if (await limited(env, `mfa:${ctx.ip}`, 10, 15 * 60e3)) fail(429, 'محاولات كثيرة — Too many attempts', 'rate_limited');
    const uid = await useToken(env, b.ticket, 'mfa');
    const u = uid && await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(uid).first();
    if (!u || u.status !== 'active') fail(401, 'انتهت مهلة الخطوة الثانية، سجّل الدخول من جديد — Sign in again', 'auth');
    if (!(await totpCheck(env, u.id, u.totp_secret, b.code))) { await logLogin(env, ctx, u.username, u.id, false, 'mfa'); fail(401, 'رمز التحقق غير صحيح؛ سجّل الدخول من جديد — Wrong code, sign in again', 'mfa'); }
    return done(env, req, ctx, u, u.username, b.remember === true);
  }
  if (p === '/api/auth/forgot') {                                   // works only for accounts with a verified e-mail
    const ident = clean(b.username, 120).toLowerCase();
    if (!mailReady(env)) fail(503, 'البريد غير مهيأ في الخادم؛ اطلب من الإدارة إعادة تعيين كلمة المرور — E-mail is not configured; ask an admin', 'mail');
    if (!(await limited(env, `forgot:${ctx.ip}`, 5, 3600e3)) && !(await limited(env, `forgot:${ident}`, 3, 3600e3))) {
      const u = ident ? await findUser(env, ident) : null, can = !!(u && u.status === 'active' && u.email && u.verified_at != null);
      if (can) await sendReset(env, req, u);
      await audit(env, { ...ctx, actor: ident }, 'reset_request', ident, can ? 'sent' : 'not_sent');
    }
    return [200, { ok: true }];
  }
  if (p === '/api/auth/reset') {
    if (await limited(env, `reset:${ctx.ip}`, 10, 3600e3)) fail(429, 'محاولات كثيرة — Too many attempts', 'rate_limited');
    if (b.password !== b.confirm) fail(400, 'تأكيد كلمة المرور لا يطابق — Passwords do not match', 'confirm');
    const peek = await env.DB.prepare('SELECT u.username FROM tokens t JOIN users u ON u.id=t.user_id WHERE t.hash=? AND t.kind=\'reset\'').bind(await sha256(String(b.token || ''))).first();
    const prob = pwProblem(b.password, peek && peek.username); if (prob) fail(400, prob, 'password');
    const uid = await useToken(env, b.token, 'reset');
    if (!uid) fail(400, 'الرابط غير صالح أو منتهي أو مستخدم — Link invalid, expired or already used', 'badlink');
    await env.DB.prepare('UPDATE users SET pw_hash=?, pw_changed=?, must_change=0 WHERE id=?').bind(await hashPw(env, b.password), now(), uid).run();
    await env.DB.prepare('UPDATE tokens SET used_at=? WHERE user_id=? AND kind=\'reset\' AND used_at IS NULL').bind(now(), uid).run();
    await revokeUser(env, uid);
    const u = await env.DB.prepare('SELECT id, username FROM users WHERE id=?').bind(uid).first();
    await audit(env, { ...ctx, user: u }, 'password_reset', u.username, 'ok', 'by e-mail link; all sessions ended');
    return [200, { ok: true }];
  }
  // ---------- signed-in ----------
  if (!ctx.user) fail(401, 'سجّل الدخول — Sign in', 'auth');
  if (p === '/api/auth/logout') {
    await env.DB.prepare('UPDATE sessions SET revoked=1 WHERE id=?').bind(ctx.sid).run();
    await audit(env, ctx, 'logout', ctx.user.username, 'ok');
    return [200, { ok: true }, sessionCookie(env, '', 0)];
  }
  if (p === '/api/auth/logout-all') {
    await revokeUser(env, ctx.user.id);
    await env.DB.prepare('UPDATE sessions SET revoked=1 WHERE id=?').bind(ctx.sid).run();
    await audit(env, ctx, 'logout_all', ctx.user.username, 'ok');
    return [200, { ok: true }, sessionCookie(env, '', 0)];
  }
  if (p === '/api/auth/password') {                               // also the forced change at the first sign-in
    if (await limited(env, `pwchg:${ctx.user.id}`, 5, 15 * 60e3)) fail(429, 'محاولات كثيرة — Too many attempts', 'rate_limited');
    const u = await env.DB.prepare('SELECT pw_hash, must_change, terms_at FROM users WHERE id=?').bind(ctx.user.id).first();
    if (!(await checkPw(env, u.pw_hash, String(b.current || '')))) { await audit(env, ctx, 'password_change', ctx.user.username, 'denied', 'wrong current password'); fail(400, 'كلمة المرور الحالية غير صحيحة — Current password is wrong', 'current'); }
    const prob = pwProblem(b.password, ctx.user.username); if (prob) fail(400, prob, 'password');
    if (b.password !== b.confirm) fail(400, 'تأكيد كلمة المرور لا يطابق — Passwords do not match', 'confirm');
    if (b.password === b.current) fail(400, 'اختر كلمة مرور مختلفة عن الحالية — Choose a different password', 'password');
    if (!u.terms_at && b.terms !== true) fail(400, 'يجب الموافقة على شروط الاستخدام وسياسة الخصوصية — Accept the terms', 'terms');
    await env.DB.prepare('UPDATE users SET pw_hash=?, pw_changed=?, must_change=0, terms_at=COALESCE(terms_at, ?) WHERE id=?').bind(await hashPw(env, b.password), now(), now(), ctx.user.id).run();
    await revokeUser(env, ctx.user.id, ctx.sid);
    await audit(env, ctx, 'password_change', ctx.user.username, 'ok', u.must_change ? 'first sign-in; other sessions ended' : 'other sessions ended');
    return [200, { ok: true }];
  }
  if (ctx.user.must_change) fail(403, 'غيّر كلمة المرور المؤقتة أولًا — Change the temporary password first', 'must_change');
  if (p === '/api/auth/email') {                                   // add or change one's own e-mail; it counts once verified
    const email = normEmail(b.email);
    if (!EMAIL_RE.test(email)) fail(400, 'بريد غير صالح — Invalid e-mail', 'email');
    if (!mailReady(env)) fail(503, 'البريد غير مهيأ في الخادم؛ اطلب من الإدارة إضافة بريدك — E-mail is not configured; ask an admin', 'mail');
    if (await limited(env, `email:${ctx.user.id}`, 5, 3600e3)) fail(429, 'محاولات كثيرة — Too many attempts', 'rate_limited');
    if (await env.DB.prepare('SELECT id FROM users WHERE email=? AND id<>?').bind(email, ctx.user.id).first()) fail(409, 'البريد مستخدم في حساب آخر — E-mail used by another account', 'exists');
    await env.DB.prepare('UPDATE users SET email_pending=? WHERE id=?').bind(email, ctx.user.id).run();
    await sendEmailVerify(env, req, ctx.user, email);
    await audit(env, ctx, 'email_add', ctx.user.username, 'pending');   // the audit log is permanent: no addresses in it
    return [200, { ok: true }];
  }
  if (p === '/api/auth/totp/setup' || p === '/api/auth/totp/enable' || p === '/api/auth/totp/disable') {
    if (!isManager(ctx.user)) fail(403, 'للمالكين والمديرين فقط — Owners and admins only', 'forbidden');
    if (p.endsWith('setup')) {
      if (ctx.user.totp_on) fail(400, 'التحقق بخطوتين مفعّل بالفعل — Already on', 'invalid');
      const secret = b32(crypto.getRandomValues(new Uint8Array(20)));
      await env.DB.prepare('UPDATE users SET totp_secret=? WHERE id=?').bind(secret, ctx.user.id).run();
      return [200, { secret, uri: `otpauth://totp/VLab:${encodeURIComponent(ctx.user.username)}?secret=${secret}&issuer=VLab&digits=6&period=30` }];
    }
    const u = await env.DB.prepare('SELECT totp_secret FROM users WHERE id=?').bind(ctx.user.id).first();
    if (!(await totpCheck(env, ctx.user.id, u.totp_secret, b.code))) fail(400, 'رمز التحقق غير صحيح — Wrong code', 'mfa');
    const on = p.endsWith('enable') ? 1 : 0;
    await env.DB.prepare(`UPDATE users SET totp_on=?${on ? '' : ', totp_secret=NULL'} WHERE id=?`).bind(on, ctx.user.id).run();
    await audit(env, ctx, on ? 'mfa_enable' : 'mfa_disable', ctx.user.username, 'ok');
    return [200, { ok: true }];
  }
  return null;
}
const full = st => `المعمل ممتلئ حاليًا (${+st.max_active_users || 60} مستخدمًا في الوقت نفسه). حاول بعد دقائق — The lab is full right now, try again in a few minutes`;
async function done(env, req, ctx, u, ident, remember = false) {
  const { cookie, sid } = await newSession(env, u, req, remember);                      // a fresh session id at every sign-in
  if (!isManager(u) && await activeUsers(env) > (+ctx.st.max_active_users || 60)) {   // second check: many people pressing at once
    await env.DB.prepare('UPDATE sessions SET revoked=1 WHERE id=?').bind(sid).run();
    await logLogin(env, ctx, ident, u.id, false, 'capacity');
    fail(503, full(ctx.st), 'capacity');
  }
  await logLogin(env, ctx, ident, u.id, true, '');
  await audit(env, { ...ctx, user: u }, 'login', u.username, 'ok');
  return [200, { ok: true, role: u.role, must_change: !!u.must_change, terms: !!u.terms_at }, cookie];
}
const logLogin = (env, ctx, ident, uid, ok, reason) => env.DB.prepare('INSERT INTO login_log (t, ident, user_id, ok, reason, ip, ua) VALUES (?, ?, ?, ?, ?, ?, ?)')
  .bind(now(), String(ident || '').slice(0, 120), uid || null, ok ? 1 : 0, reason, ctx.ip, ctx.ua).run();

export async function verifyLink(env, req, ctx, token) {                      // GET /verify?token=… confirms an added e-mail
  const uid = await useToken(env, token, 'verify');
  if (!uid) return '/login?m=badlink';
  const u = await env.DB.prepare('SELECT id, username, email_pending FROM users WHERE id=?').bind(uid).first();
  if (!u.email_pending || await env.DB.prepare('SELECT id FROM users WHERE email=? AND id<>?').bind(u.email_pending, uid).first()) return '/login?m=badlink';
  await env.DB.prepare('UPDATE users SET email=email_pending, email_pending=NULL, verified_at=? WHERE id=?').bind(now(), uid).run();
  await audit(env, { ...ctx, user: u }, 'email_verify', u.username, 'ok');
  return '/login?m=verified';
}
