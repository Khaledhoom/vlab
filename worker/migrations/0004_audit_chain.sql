-- A row of the audit log has exactly one successor: two writers at the same moment cannot fork the chain
-- (the loser of the race retries; see audit() in src/core.js).
CREATE UNIQUE INDEX audit_chain ON audit(prev);
