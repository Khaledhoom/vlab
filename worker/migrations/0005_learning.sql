-- Self sign-up requests that the owners approve, exams built by the owners and graded by the server, and room in the
-- content store for courses, the media library and notices.

CREATE TABLE signups (                    -- a request becomes a trainee account only when an owner or admin approves it
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  username   TEXT NOT NULL COLLATE NOCASE,
  name       TEXT NOT NULL,
  email      TEXT COLLATE NOCASE,
  pw_hash    TEXT NOT NULL,              -- the password the person chose, hashed as for accounts
  status     TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at INTEGER NOT NULL,
  ip         TEXT,
  decided_by TEXT,
  decided_at INTEGER
);
CREATE UNIQUE INDEX signups_pending ON signups(username) WHERE status = 'pending';

CREATE TABLE exams (                      -- questions and their answers stay here: trainees receive them without answers
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  title      TEXT NOT NULL,
  course     TEXT,
  data       TEXT NOT NULL,              -- JSON list of questions
  minutes    INTEGER NOT NULL,
  pass       INTEGER NOT NULL,           -- passing score, percent
  attempts   INTEGER NOT NULL,
  opens_at   INTEGER,
  closes_at  INTEGER,
  show_result INTEGER NOT NULL DEFAULT 1,
  status     TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'archived')),
  created_by TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE exam_attempts (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_id      INTEGER NOT NULL REFERENCES exams(id),
  user_id      INTEGER NOT NULL REFERENCES users(id),
  username     TEXT NOT NULL,
  started_at   INTEGER NOT NULL,
  submitted_at INTEGER,
  answers      TEXT,
  marks        TEXT,                     -- per question: points earned
  score        INTEGER,
  passed       INTEGER
);
CREATE INDEX exam_attempts_user ON exam_attempts(exam_id, user_id);

CREATE TABLE content_new (
  key        TEXT PRIMARY KEY CHECK (key IN ('videos', 'hidden_parts', 'hidden_exps', 'custom', 'announcement', 'courses', 'media', 'notices')),
  value      TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  updated_by TEXT
);
INSERT INTO content_new (key, value, updated_at, updated_by) SELECT key, value, updated_at, updated_by FROM content;
DROP TABLE content;
ALTER TABLE content_new RENAME TO content;

INSERT INTO settings (key, value) VALUES ('signup_open', '1');

-- "remember me on this device": a trainee's remembered session survives closing the browser and long idle periods
ALTER TABLE sessions ADD COLUMN remember INTEGER NOT NULL DEFAULT 0;
