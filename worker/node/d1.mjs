// Cloudflare D1 on SQLite (node:sqlite), with the same call shapes the site uses: prepare → bind → first / all / run.
// The self-hosted server keeps it in a file; the tests use ':memory:'. Each migration in ../migrations runs once, in
// order, inside a transaction, and is recorded in d1_migrations (the table Cloudflare's own tool uses).
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';

const MIGRATIONS = new URL('../migrations/', import.meta.url);
const plain = r => r && Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'bigint' ? Number(v) : v]));

export function openD1(file = ':memory:') {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON;');
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA synchronous = NORMAL;');
  db.exec('CREATE TABLE IF NOT EXISTS d1_migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)');
  const done = new Set(db.prepare('SELECT name FROM d1_migrations').all().map(r => r.name));
  for (const f of fs.readdirSync(MIGRATIONS).filter(f => f.endsWith('.sql')).sort()) {
    if (done.has(f)) continue;
    db.exec('BEGIN');
    try {
      db.exec(fs.readFileSync(new URL(f, MIGRATIONS), 'utf8'));
      db.prepare('INSERT INTO d1_migrations (name, applied_at) VALUES (?, ?)').run(f, Date.now());
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  const prepare = sql => {
    let args = [];
    const st = {
      bind(...a) { if (a.some(v => v === undefined)) throw new Error('D1_TYPE_ERROR: undefined bound in ' + sql); args = a; return st; },
      async first(col) { const r = plain(db.prepare(sql).get(...args)); return r ? (col ? r[col] : r) : null; },
      async all() { return { results: db.prepare(sql).all(...args).map(plain) }; },
      async run() { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; }
    };
    return st;
  };
  return { prepare, _db: db };
}
