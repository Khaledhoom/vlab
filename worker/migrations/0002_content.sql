-- Content the owners manage from inside the lab: video links, hidden parts/experiments, an announcement, own tutorials.
CREATE TABLE content (
  key        TEXT PRIMARY KEY CHECK (key IN ('videos', 'hidden_parts', 'hidden_exps', 'custom', 'announcement')),
  value      TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  updated_by TEXT
);
