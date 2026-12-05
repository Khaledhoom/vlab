-- Accounts, sessions, audit and content of the Virtual Engineering Lab (Cloudflare D1 / SQLite).
-- Passwords are never stored: only PBKDF2-SHA256 hashes. Session and one-time tokens are stored as SHA-256 hashes.

CREATE TABLE users (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  email       TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  role        TEXT NOT NULL DEFAULT 'trainee' CHECK (role IN ('owner', 'admin', 'supervisor', 'trainee')),
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'suspended', 'deleted')),
  pw_hash     TEXT,                       -- "pbkdf2-sha256$<stages>x<iter>$<salt hex>$<hash hex>"
  totp_secret TEXT,                       -- base32, owners' two-step verification
  totp_on     INTEGER NOT NULL DEFAULT 0,
  terms_at    INTEGER,
  created_at  INTEGER NOT NULL,
  verified_at INTEGER,
  last_login  INTEGER,
  pw_changed  INTEGER
);

CREATE TABLE sessions (
  id         TEXT PRIMARY KEY,            -- SHA-256 of the cookie value
  user_id    INTEGER NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  last_seen  INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  ip         TEXT,
  ua         TEXT,
  revoked    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX sessions_user ON sessions(user_id);

CREATE TABLE tokens (                     -- one-time links: e-mail verification, password reset/set, MFA step
  hash       TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id),
  kind       TEXT NOT NULL CHECK (kind IN ('verify', 'reset', 'mfa')),
  expires_at INTEGER NOT NULL,
  used_at    INTEGER
);

CREATE TABLE login_log (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  t       INTEGER NOT NULL,
  email   TEXT NOT NULL,
  user_id INTEGER,
  ok      INTEGER NOT NULL,
  reason  TEXT,
  ip      TEXT,
  ua      TEXT
);
CREATE INDEX login_log_t ON login_log(t);

CREATE TABLE audit (                      -- append-only; each row carries the SHA-256 of the previous one
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  t       INTEGER NOT NULL,
  user_id INTEGER,
  email   TEXT,
  action  TEXT NOT NULL,
  target  TEXT,
  result  TEXT NOT NULL,
  detail  TEXT,
  ip      TEXT,
  session TEXT,
  prev    TEXT NOT NULL,
  hash    TEXT NOT NULL
);
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;

CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO settings (key, value) VALUES
  ('allowed_domains', 'tvtc.edu.sa'),     -- comma separated
  ('allowed_emails', ''),                 -- extra single addresses, comma separated
  ('digits_only', '1'),                   -- local part must be digits: <number>@tvtc.edu.sa
  ('registration_open', '1'),
  ('idle_minutes', '60'),
  ('maintenance', '0'),
  ('max_active_users', '60'),              -- users signed in at the same time (owners and admins not counted or limited)
  ('seed_hash', ''),                      -- fingerprint of the last applied ADMIN_SEED secret
  ('maintenance_msg', 'الموقع تحت الصيانة مؤقتًا. حاول لاحقًا.');

CREATE TABLE tickets (
  no      TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  name    TEXT NOT NULL,
  email   TEXT NOT NULL,
  type    TEXT, section TEXT, title TEXT NOT NULL, descr TEXT NOT NULL, board TEXT,
  t       INTEGER NOT NULL,
  status  TEXT NOT NULL DEFAULT 'new',
  replies TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX tickets_user ON tickets(user_id);

CREATE TABLE projects (
  user_id    INTEGER NOT NULL REFERENCES users(id),
  board      TEXT NOT NULL,
  name       TEXT NOT NULL,
  data       TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, board, name)
);

CREATE TABLE errors (                     -- program errors reported by browsers
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  t       INTEGER NOT NULL,
  user_id INTEGER,
  build   TEXT,
  board   TEXT,
  msg     TEXT NOT NULL
);

CREATE TABLE rl (k TEXT PRIMARY KEY, n INTEGER NOT NULL, reset_at INTEGER NOT NULL);   -- rate-limit counters

-- The two owners exist from the first deployment. They have no password: each sets one through
-- "Forgot password?", which sends a one-time link to the owner's own college mailbox.
INSERT INTO users (email, name, role, status, created_at, verified_at) VALUES
  ('446248065@tvtc.edu.sa', 'راكان بن علي معيدي', 'owner', 'active', 0, 0),
  ('446223482@tvtc.edu.sa', 'علي بن خالد حُمدي', 'owner', 'active', 0, 0);
