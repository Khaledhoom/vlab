// A stand-in for Cloudflare D1 in tests: the real migration SQL on an in-memory SQLite (node:sqlite), same call shapes.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
export function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (const f of fs.readdirSync(new URL('../migrations/', import.meta.url)).sort()) db.exec(fs.readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8'));
  const plain = r => r && Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'bigint' ? Number(v) : v]));
  const prepare = sql => { let args = []; const st = {
    bind(...a) { if (a.some(v => v === undefined)) throw new Error('D1_TYPE_ERROR: undefined bound in ' + sql); args = a; return st; },
    async first(col) { const r = plain(db.prepare(sql).get(...args)); return r ? (col ? r[col] : r) : null; },
    async all() { return { results: db.prepare(sql).all(...args).map(plain) }; },
    async run() { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; } }; return st; };
  return { prepare, _db: db };
}
