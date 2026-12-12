// Sets a new password (and, if asked, a new user name) for one of the two owner accounts, from the server's console:
// for an owner who forgot the password or wants new credentials without signing in. Reads one JSON line on stdin
// ({ user, newUser, password }) so nothing secret appears in the process list. Ends the account's open sessions and
// writes the change to the audit log. Called by owner_reset.sh; usage: node owner_reset.mjs <data folder>
import path from 'node:path';
import { openD1 } from '../../worker/node/d1.mjs';
import { hashPw, pwProblem, USER_RE, normUser, audit, now } from '../../worker/src/core.js';

const input = await new Promise(r => { let s = ''; process.stdin.on('data', d => s += d).on('end', () => r(s)); });
const { user, newUser, password } = JSON.parse(input);
const env = { DB: openD1(path.join(process.argv[2] || '/var/lib/vlab', 'vlab.db')) };
const fail = m => { console.error(m); process.exit(1); };
const u = await env.DB.prepare('SELECT id, username, role FROM users WHERE username=?').bind(normUser(user)).first();
if (!u || u.role !== 'owner') fail('لا يوجد حساب مالك بهذا الاسم — no owner account with that user name');
const name = newUser ? normUser(newUser) : u.username;
if (!USER_RE.test(name)) fail('اسم المستخدم: 3–32 من a–z و0–9 و. _ - — user name: 3–32 of a–z 0–9 . _ -');
if (name !== u.username && await env.DB.prepare('SELECT id FROM users WHERE username=?').bind(name).first()) fail('اسم المستخدم مستخدم — user name already taken');
const why = pwProblem(password, name); if (why) fail(why);
await env.DB.prepare('UPDATE users SET username=?, pw_hash=?, pw_changed=?, must_change=0 WHERE id=?').bind(name, await hashPw(env, password), now(), u.id).run();
await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(u.id).run();
await audit(env, { actor: 'server-console', ip: 'server' }, 'owner_reset', name, 'ok', name === u.username ? 'new password' : `new password; user name ${u.username} → ${name}`);
console.log(`تم: ${name} — done; open sessions of this account were ended`);
