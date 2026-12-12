// The server-console tool that gives an owner new sign-in details (tools/oracle/owner_reset.mjs), run on a real database file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openD1 } from '../node/d1.mjs';
import { checkPw } from '../src/core.js';

const TOOL = new URL('../../tools/oracle/owner_reset.mjs', import.meta.url).pathname;
const run = (dir, o) => { try { return { ok: true, out: execFileSync('node', ['--no-warnings', TOOL, dir], { input: JSON.stringify(o), encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }) }; } catch (e) { return { ok: false, out: String(e.stderr) }; } };

test('owner reset: new password and user name, sessions ended, audited; refuses weak passwords, non-owners and taken names', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reset-')), db = openD1(path.join(dir, 'vlab.db'));
  const rakan = await db.prepare("SELECT id FROM users WHERE username='rakan'").first();
  await db.prepare('INSERT INTO sessions (id, user_id, created_at, last_seen, expires_at) VALUES (?, ?, ?, ?, ?)').bind('s1', rakan.id, 1, 1, Date.now() + 1e6).run();
  assert.equal(run(dir, { user: 'rakan', newUser: 'ali', password: 'Strong-pass-2026' }).ok, false, 'a taken user name is refused');
  assert.equal(run(dir, { user: 'ali', newUser: '', password: 'short1' }).ok, false, 'a weak password is refused');
  assert.equal(run(dir, { user: 'nobody', newUser: '', password: 'Strong-pass-2026' }).ok, false, 'only owner accounts');
  assert.equal(run(dir, { user: 'rakan', newUser: 'M.Rakan', password: 'Strong-pass-2026' }).ok, true);
  const u = await db.prepare('SELECT id, username, role, pw_hash FROM users WHERE id=?').bind(rakan.id).first();
  assert.equal(u.username, 'm.rakan'); assert.equal(u.role, 'owner'); assert.ok(await checkPw({}, u.pw_hash, 'Strong-pass-2026'));
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM sessions WHERE user_id=?').bind(rakan.id).first()).n, 0);
  const a = await db.prepare('SELECT actor, action, target FROM audit ORDER BY id DESC LIMIT 1').first();
  assert.deepEqual(a, { actor: 'server-console', action: 'owner_reset', target: 'm.rakan' });
});
