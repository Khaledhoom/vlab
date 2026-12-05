-- Practical tests: one row per submitted attempt. The lab grades in the browser (it holds the simulator); the server keeps
-- the attempt with every answer so supervisors can review it.
CREATE TABLE tests (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id),
  username   TEXT NOT NULL,
  exp        TEXT NOT NULL,
  score      INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100),
  items      TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  t          INTEGER NOT NULL
);
CREATE INDEX tests_user ON tests(user_id, t);
