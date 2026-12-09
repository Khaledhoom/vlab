# Security review — مراجعة أمنية داخلية (2026-12-05)

An internal review of the code, not an independent penetration test. Every item below is enforced by code and checked
by the automated tests named in brackets.

| Area | What is in place | Tests |
|---|---|---|
| Passwords | PBKDF2-SHA256 600,000 iterations, random salt, constant-time compare; same work for unknown accounts; length, letters+digits, common-password and user-name checks | worker.test.js |
| Accounts | No self sign-up; admins create accounts; generated temporary password shown once; first sign-in forces an own password and the terms; owners protected | worker.test.js, smoke.py |
| Sign-in | Generic errors; 5 attempts per account and address → 15-minute lock (and 50 per account from all addresses), so a stranger cannot lock an owner out; counted in one statement before the password check so simultaneous guesses cannot exceed it; per-IP limits; every attempt logged | worker.test.js |
| Sessions | `__Host-` cookie, HttpOnly, Secure, SameSite=Strict; stored as a hash; new id per sign-in; idle timeout; sign-out everywhere; suspension and password changes end sessions | worker.test.js, smoke.py |
| Tokens | Recovery and e-mail links: 256-bit random, stored as a hash, single use, expire (30 min / 24 h) | worker.test.js |
| Two-step | TOTP for owners and admins, codes not replayable | worker.test.js |
| CSRF | Custom header plus origin check on every state-changing request | worker.test.js |
| Authorisation | Role checks on every route; refused attempts audited; trainees see only their own tickets, projects and test results | worker.test.js |
| Injection | Prepared statements only; all user text escaped before display; CSV exports neutralise spreadsheet formulas (server and lab) | worker.test.js, experiments.py |
| Content | Owner content validated by strict rules (https links only, sizes, fields) | worker.test.js |
| Headers | CSP (frame-ancestors none, connect-src self, object-src none, base-uri none); login, dashboard and terms pages: scripts allowed by SHA-256 hash only; HSTS, nosniff, DENY framing, no-referrer, permissions policy, noindex | worker.test.js, smoke.py |
| Audit | Append-only (database triggers), hash-chained; each row can have only one successor (unique index) so simultaneous writers cannot fork the chain; the check requires one unbroken chain; no secrets recorded | worker.test.js, load60.mjs |
| Backups | JSON backup and exports never include password hashes, 2-step secrets, sessions or tokens | worker.test.js |
| Capacity | Hard limit of simultaneous users checked before and after the session is created | load60.mjs |
| Projects | Imported and saved projects pass a validator: known parts and sockets only, engineering limits on every number, safe identifiers and strings; import files over 2 MB refused; at most 60 saved projects per account | import_guard.py, worker.test.js |
| Lesson videos | No video files are served by the site; owners attach https links only (validated: https URL, source text, optional https captions) | worker.test.js |
| Deleted accounts | Identity removed; name and e-mail removed from tickets and the sign-in log; the audit log holds no e-mail addresses | worker.test.js |
| Staff limits | Admins cannot change, suspend, delete or sign out owners or other admins (single session, user sessions, "end all") | worker.test.js |

## Remaining risks
- The lab page (`/`) needs `'unsafe-inline'` scripts because its controls use inline handlers. All text that reaches it
  is escaped, but a strict CSP there would need the handlers moved into code.
- Practical-test scores are computed in the browser; the server stores them with every answer. Formal exams should be
  supervised.
- No independent penetration test yet. Recommended before wide use.
- The owners' passwords written in the RAT 2026 document are exposed: they are not in the code, and must not be used.
