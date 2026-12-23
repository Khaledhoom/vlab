-- Fault-finding challenges: the hidden fault is recorded when the challenge starts and graded here when the trainee answers.
CREATE TABLE faults (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id),
  username     TEXT NOT NULL,
  board        TEXT NOT NULL,
  project      TEXT NOT NULL,
  seed         INTEGER NOT NULL,
  kind         TEXT NOT NULL,
  target       TEXT NOT NULL,             -- the faulty part's or wire's id in the project
  label        TEXT NOT NULL,             -- the same, in words, for the supervisors' list
  options      TEXT NOT NULL,             -- JSON: the elements offered as answers, as they were at the start
  started_at   INTEGER NOT NULL,
  submitted_at INTEGER,
  guess_kind   TEXT,
  guess_target TEXT,
  result       TEXT,                      -- JSON: the marks, as faultgrade.js returned them
  score        INTEGER CHECK (score BETWEEN 0 AND 100)
);
CREATE INDEX faults_user ON faults(user_id, submitted_at);
CREATE UNIQUE INDEX faults_open ON faults(user_id) WHERE submitted_at IS NULL;   -- one open challenge per person
