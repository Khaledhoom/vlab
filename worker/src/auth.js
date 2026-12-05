// Accounts: sign-up with college e-mail + verification link, password sign-in (+ owners' two-step code), password
// recovery by one-time link, sessions, password change, two-step setup. Responses never reveal whether an e-mail is
// registered, except after the correct password has been given.
import { now, sha256, b32, clean, normEmail, EMAIL_RE, list, fail, hashPw, checkPw, pwProblem, totpCheck, limited, over,
  newSession, sessionCookie, revokeUser, newToken, useToken, audit, sendMail, mailReady, siteURL, isManager, activeUsers } from './core.js';

const GENERIC_LOGIN = 'البريد أو كلمة المرور غير صحيحة — Wrong e-mail or password';
export function emailAllowed(st, email) {
  if (!EMAIL_RE.test(email)) return false;
  if (list(st.allowed_emails).includes(email)) return true;
  const [local, dom] = email.split('@');
  if (!list(st.allowed_domains).includes(dom)) return false;
  return st.digits_only !== '1' || /^\d{1,20}$/.test(local);
}
const policyText = st => `${st.digits_only === '1' ? 'رقمك' : 'اسمك'}@${list(st.allowed_domains).join(' / @')}`;

async function sendVerify(env, req, user) {
  const tok = await newToken(env, user.id, 'verify', 24 * 3600e3), link = `${siteURL(env, req)}/verify?token=${tok}`;
  return sendMail(env, [user.email], 'تفعيل حسابك في المعمل الهندسي الافتراضي — Verify your account',
    `مرحبًا ${user.name}،\n\nلتفعيل حسابك في المعمل الهندسي الافتراضي المتكامل افتح الرابط التالي (صالح 24 ساعة ولمرة واحدة):\n${link}\n\nإذا لم تنشئ حسابًا فتجاهل هذه الرسالة.\n\n— To verify your account open the link above (valid 24 hours, single use).\n\nCopyright © RAKAN 2026 — All Rights Reserved.`);
}
async function sendReset(env, req, user) {
  const tok = await newToken(env, user.id, 'reset', 30 * 60e3), link = `${siteURL(env, req)}/login?reset=${tok}`;
  return sendMail(env, [user.email], 'استعادة كلمة المرور — Password reset',
    `مرحبًا ${user.name}،\n\nطُلب تعيين كلمة مرور جديدة لحسابك. افتح الرابط التالي خلال 30 دقيقة (يُستخدم مرة واحدة):\n${link}\n\nإذا لم تطلب ذلك فتجاهل الرسالة؛ كلمة مرورك الحالية لم تتغير.\n\n— Open the link within 30 minutes to set a new password (single use). If you did not ask, ignore this message.\n\nCopyright © RAKAN 2026 — All Rights Reserved.`);
}

export async function authRoutes(req, env, ctx, p, b) {
  const st = ctx.st;
  if (p === '/api/auth/register') {
    if (st.registration_open !== '1') fail(403, 'التسجيل مغلق حاليًا — Registration is closed', 'closed');
    if (b.website) return [200, { ok: true }];                                    // honeypot
    if (!mailReady(env)) fail(503, 'البريد غير مهيأ في الخادم؛ لا يمكن إرسال رابط التحقق الآن — E-mail is not configured', 'mail');
    const name = clean(b.name, 80), email = normEmail(b.email);
    if (name.length < 3) fail(400, 'اكتب الاسم الكامل — Full name required', 'invalid');
    if (!emailAllowed(st, email)) fail(400, `يُقبل البريد الجامعي فقط: ${policyText(st)} — College e-mail only`, 'email');
    const prob = pwProblem(b.password, email); if (prob) fail(400, prob, 'password');
    if (b.password !== b.confirm) fail(400, 'تأكيد كلمة المرور لا يطابق — Passwords do not match', 'confirm');
    if (b.terms !== true) fail(400, 'يجب الموافقة على شروط الاستخدام وسياسة الخصوصية — Accept the terms', 'terms');
    if (await limited(env, `reg:${ctx.ip}`, 5, 3600e3)) fail(429, 'محاولات كثيرة، حاول بعد ساعة — Too many attempts', 'rate_limited');
    const ex = await env.DB.prepare('SELECT id, name, email, status FROM users WHERE email=?').bind(email).first();
    if (ex) {                                                                       // same answer either way
      if (ex.status === 'pending') await sendVerify(env, req, ex);
      else if (ex.status === 'active') await sendMail(env, [email], 'لديك حساب بالفعل — You already have an account', `لديك حساب مسجل بهذا البريد. إذا نسيت كلمة المرور استخدم «نسيت كلمة المرور؟» في صفحة الدخول.\n\nCopyright © RAKAN 2026 — All Rights Reserved.`);
      await audit(env, { ...ctx, email }, 'register', email, 'duplicate');
      return [200, { ok: true }];
    }
    const r = await env.DB.prepare('INSERT INTO users (email, name, role, status, pw_hash, terms_at, created_at, pw_changed) VALUES (?, ?, \'trainee\', \'pending\', ?, ?, ?, ?)')
      .bind(email, name, await hashPw(env, b.password), now(), now(), now()).run();
    await sendVerify(env, req, { id: r.meta.last_row_id, name, email });
    await audit(env, { ...ctx, email }, 'register', email, 'ok');
    return [200, { ok: true }];
  }
  if (p === '/api/auth/resend') {
    const email = normEmail(b.email);
    if (!(await limited(env, `resend:${ctx.ip}`, 5, 3600e3)) && !(await limited(env, `resend:${email}`, 3, 3600e3))) {
      const u = await env.DB.prepare('SELECT id, name, email FROM users WHERE email=? AND status=\'pending\'').bind(email).first();
      if (u) await sendVerify(env, req, u);
    }
    return [200, { ok: true }];
  }
  if (p === '/api/auth/login') {
    const email = normEmail(b.email);
    if (await limited(env, `login:${ctx.ip}`, 20, 15 * 60e3) || await over(env, `fail:${email}`, 5)) {
      await logLogin(env, ctx, email, null, false, 'rate_limited');
      fail(429, 'محاولات كثيرة، انتظر 15 دقيقة — Too many attempts, wait 15 minutes', 'rate_limited');
    }
    const u = await env.DB.prepare('SELECT id, email, name, role, status, pw_hash, totp_on FROM users WHERE email=?').bind(email).first();
    const ok = await checkPw(env, u && u.pw_hash, String(b.password || ''));
    if (!u || !ok || u.status === 'deleted') {
      await limited(env, `fail:${email}`, 5, 15 * 60e3);
      await logLogin(env, ctx, email, u && u.id, false, u ? 'password' : 'unknown');
      fail(401, GENERIC_LOGIN, 'auth');
    }
    if (u.status === 'pending') { await logLogin(env, ctx, email, u.id, false, 'pending'); fail(403, 'الحساب غير مفعّل: افتح رابط التحقق المرسل إلى بريدك — Account not verified yet', 'pending'); }
    if (u.status === 'suspended') { await logLogin(env, ctx, email, u.id, false, 'suspended'); fail(403, 'الحساب موقوف؛ راجع المالكين — Account suspended', 'suspended'); }
    if (st.maintenance === '1' && !isManager(u)) { await logLogin(env, ctx, email, u.id, false, 'maintenance'); fail(503, st.maintenance_msg, 'maintenance'); }
    if (!isManager(u) && await activeUsers(env, u.id) >= (+st.max_active_users || 60)) { await logLogin(env, ctx, email, u.id, false, 'capacity'); fail(503, `المعمل ممتلئ حاليًا (${+st.max_active_users || 60} مستخدمًا في الوقت نفسه). حاول بعد دقائق — The lab is full right now, try again in a few minutes`, 'capacity'); }
    if (u.totp_on) return [200, { mfa: true, ticket: await newToken(env, u.id, 'mfa', 5 * 60e3) }];
    return done(env, req, ctx, u);
  }
  if (p === '/api/auth/mfa') {
    if (await limited(env, `mfa:${ctx.ip}`, 10, 15 * 60e3)) fail(429, 'محاولات كثيرة — Too many attempts', 'rate_limited');
    const uid = await useToken(env, b.ticket, 'mfa');
    const u = uid && await env.DB.prepare('SELECT id, email, name, role, status, totp_secret FROM users WHERE id=?').bind(uid).first();
    if (!u || u.status !== 'active') fail(401, 'انتهت مهلة الخطوة الثانية، سجّل الدخول من جديد — Sign in again', 'auth');
    if (!(await totpCheck(env, u.id, u.totp_secret, b.code))) { await logLogin(env, ctx, u.email, u.id, false, 'mfa'); fail(401, 'رمز التحقق غير صحيح؛ سجّل الدخول من جديد — Wrong code, sign in again', 'mfa'); }
    return done(env, req, ctx, u);
  }
  if (p === '/api/auth/forgot') {
    const email = normEmail(b.email);
    if (!mailReady(env)) fail(503, 'البريد غير مهيأ في الخادم — E-mail is not configured', 'mail');
    if (!(await limited(env, `forgot:${ctx.ip}`, 5, 3600e3)) && !(await limited(env, `forgot:${email}`, 3, 3600e3))) {
      const u = await env.DB.prepare('SELECT id, name, email, status FROM users WHERE email=?').bind(email).first();
      if (u && u.status === 'active') await sendReset(env, req, u);
      else if (u && u.status === 'pending') await sendVerify(env, req, u);
      await audit(env, { ...ctx, email }, 'reset_request', email, u && u.status === 'active' ? 'sent' : 'not_sent');
    }
    return [200, { ok: true }];
  }
  if (p === '/api/auth/reset') {
    if (await limited(env, `reset:${ctx.ip}`, 10, 3600e3)) fail(429, 'محاولات كثيرة — Too many attempts', 'rate_limited');
    if (b.password !== b.confirm) fail(400, 'تأكيد كلمة المرور لا يطابق — Passwords do not match', 'confirm');
    const peek = await env.DB.prepare('SELECT u.email FROM tokens t JOIN users u ON u.id=t.user_id WHERE t.hash=? AND t.kind=\'reset\'').bind(await sha256(String(b.token || ''))).first();
    const prob = pwProblem(b.password, peek && peek.email); if (prob) fail(400, prob, 'password');
    const uid = await useToken(env, b.token, 'reset');
    if (!uid) fail(400, 'الرابط غير صالح أو منتهي أو مستخدم — Link invalid, expired or already used', 'badlink');
    await env.DB.prepare('UPDATE users SET pw_hash=?, pw_changed=? WHERE id=?').bind(await hashPw(env, b.password), now(), uid).run();
    await env.DB.prepare('UPDATE tokens SET used_at=? WHERE user_id=? AND kind=\'reset\' AND used_at IS NULL').bind(now(), uid).run();
    await revokeUser(env, uid);
    const u = await env.DB.prepare('SELECT id, email FROM users WHERE id=?').bind(uid).first();
    await audit(env, { ...ctx, user: u }, 'password_reset', u.email, 'ok', 'all sessions ended');
    return [200, { ok: true }];
  }
  // ---------- signed-in ----------
  if (!ctx.user) fail(401, 'سجّل الدخول — Sign in', 'auth');
  if (p === '/api/auth/logout') {
    await env.DB.prepare('UPDATE sessions SET revoked=1 WHERE id=?').bind(ctx.sid).run();
    await audit(env, ctx, 'logout', ctx.user.email, 'ok');
    return [200, { ok: true }, sessionCookie(env, '', 0)];
  }
  if (p === '/api/auth/logout-all') {
    await revokeUser(env, ctx.user.id);
    await env.DB.prepare('UPDATE sessions SET revoked=1 WHERE id=?').bind(ctx.sid).run();
    await audit(env, ctx, 'logout_all', ctx.user.email, 'ok');
    return [200, { ok: true }, sessionCookie(env, '', 0)];
  }
  if (p === '/api/auth/password') {
    if (await limited(env, `pwchg:${ctx.user.id}`, 5, 15 * 60e3)) fail(429, 'محاولات كثيرة — Too many attempts', 'rate_limited');
    const u = await env.DB.prepare('SELECT pw_hash FROM users WHERE id=?').bind(ctx.user.id).first();
    if (!(await checkPw(env, u.pw_hash, String(b.current || '')))) { await audit(env, ctx, 'password_change', ctx.user.email, 'denied', 'wrong current password'); fail(400, 'كلمة المرور الحالية غير صحيحة — Current password is wrong', 'current'); }
    const prob = pwProblem(b.password, ctx.user.email); if (prob) fail(400, prob, 'password');
    if (b.password !== b.confirm) fail(400, 'تأكيد كلمة المرور لا يطابق — Passwords do not match', 'confirm');
    await env.DB.prepare('UPDATE users SET pw_hash=?, pw_changed=? WHERE id=?').bind(await hashPw(env, b.password), now(), ctx.user.id).run();
    await revokeUser(env, ctx.user.id, ctx.sid);
    await audit(env, ctx, 'password_change', ctx.user.email, 'ok', 'other sessions ended');
    return [200, { ok: true }];
  }
  if (p === '/api/auth/totp/setup' || p === '/api/auth/totp/enable' || p === '/api/auth/totp/disable') {
    if (!isManager(ctx.user)) fail(403, 'للمالكين والمديرين فقط — Owners and admins only', 'forbidden');
    if (p.endsWith('setup')) {
      if (ctx.user.totp_on) fail(400, 'التحقق بخطوتين مفعّل بالفعل — Already on', 'invalid');
      const secret = b32(crypto.getRandomValues(new Uint8Array(20)));
      await env.DB.prepare('UPDATE users SET totp_secret=? WHERE id=?').bind(secret, ctx.user.id).run();
      return [200, { secret, uri: `otpauth://totp/VLab:${encodeURIComponent(ctx.user.email)}?secret=${secret}&issuer=VLab&digits=6&period=30` }];
    }
    const u = await env.DB.prepare('SELECT totp_secret FROM users WHERE id=?').bind(ctx.user.id).first();
    if (!(await totpCheck(env, ctx.user.id, u.totp_secret, b.code))) fail(400, 'رمز التحقق غير صحيح — Wrong code', 'mfa');
    const on = p.endsWith('enable') ? 1 : 0;
    await env.DB.prepare(`UPDATE users SET totp_on=?${on ? '' : ', totp_secret=NULL'} WHERE id=?`).bind(on, ctx.user.id).run();
    await audit(env, ctx, on ? 'mfa_enable' : 'mfa_disable', ctx.user.email, 'ok');
    return [200, { ok: true }];
  }
  return null;
}
async function done(env, req, ctx, u) {
  const { cookie, sid } = await newSession(env, u, req);                      // a fresh session id at every sign-in
  const cap = +ctx.st.max_active_users || 60;
  if (!isManager(u) && await activeUsers(env) > cap) {                         // second check: many people pressing at the same instant
    await env.DB.prepare('UPDATE sessions SET revoked=1 WHERE id=?').bind(sid).run();
    await logLogin(env, ctx, u.email, u.id, false, 'capacity');
    fail(503, `المعمل ممتلئ حاليًا (${cap} مستخدمًا في الوقت نفسه). حاول بعد دقائق — The lab is full right now, try again in a few minutes`, 'capacity');
  }
  await logLogin(env, ctx, u.email, u.id, true, '');
  await audit(env, { ...ctx, user: u }, 'login', u.email, 'ok');
  return [200, { ok: true, role: u.role }, cookie];
}
const logLogin = (env, ctx, email, uid, ok, reason) => env.DB.prepare('INSERT INTO login_log (t, email, user_id, ok, reason, ip, ua) VALUES (?, ?, ?, ?, ?, ?, ?)')
  .bind(now(), email.slice(0, 120), uid || null, ok ? 1 : 0, reason, ctx.ip, ctx.ua).run();

export async function verifyLink(env, req, ctx, token) {                      // GET /verify?token=…
  const uid = await useToken(env, token, 'verify');
  if (!uid) return '/login?m=badlink';
  const u = await env.DB.prepare('SELECT id, email, status FROM users WHERE id=?').bind(uid).first();
  if (u.status === 'pending') await env.DB.prepare('UPDATE users SET status=\'active\', verified_at=? WHERE id=?').bind(now(), uid).run();
  await audit(env, { ...ctx, user: u }, 'verify_email', u.email, 'ok');
  return '/login?m=verified';
}
