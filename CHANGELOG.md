# Changelog and bug record — سجل التغييرات والأخطاء

Every defect found by tests or review is recorded here with how it was found and how it was fixed.
New bugs are tracked in GitHub Issues; once fixed they are summarised here.

## 2026-12-05 (3) — owners' requirements document (RAT 2026), first part

### Changed
- Ownership: **Copyright © RAKAN 2026 — All Rights Reserved.** (footer, About, reports, LICENSE); owners راكان بن علي معيدي
  and علي بن خالد حُمدي. The AGPL-3.0 notice is withdrawn for new versions; THIRD_PARTY.md lists every outside component.
- Official TVTC logo as supplied (margins cropped only) in the header, About and reports, with a non-endorsement note.
- Assistant named «المتدرب الآلي – AI Engineering Assistant».
- Two separate board actions, both with confirmation, a saved version first and one-step undo:
  «تفريغ البورد بالكامل – Clear Entire Board» (keeps instrument, power and bench settings) and
  «إعادة ضبط البورد – Reset Board» (everything back to defaults).
- Bug reports go through tickets (build, board and last error attached) instead of public GitHub issues.

## 2026-12-05 (2)

### Changed
- Entry restricted to college accounts: Cloudflare Access (one-time code) in front of the site; the Worker verifies the
  signed Access token on every request and accepts only `<number>@tvtc.edu.sa`. Invitation links removed.
- Supervisors by account (446223482@tvtc.edu.sa, 446248065@tvtc.edu.sa) — no shared password; the audit log names who acted.
- Tickets belong to the verified address; each trainee sees only their own.
- AI assistant renamed «المتدرب الآلي / AI Trainee»; TVTC emblem added from the owner's file; owner shown as «الادمن».
- Public GitHub Pages copy withdrawn (it bypassed the college-only rule).

### Added
- «تنظيف البورد / Clear board» button in the board corner: full clean of the current board only (parts, wires,
  probes, instrument settings, power and bench back to default), with a list of what will be removed and one-step undo.
  Replaces the partial «Reset board» that left power and instrument settings behind.

### Bugs found and fixed
| # | Defect | Found by | Fix |
|---|---|---|---|
| 12 | An English text with an apostrophe inside a single-quoted string broke the whole page | Browser check before release | Text reworded; the page is loaded with an error listener before every release |
| 13 | A rejected (invalid) ticket used up one of the five tickets allowed per hour | Backend test | Request is validated before it is counted |

## 2026-12-05

### Bugs found and fixed — أخطاء اكتُشفت وأُصلحت
| # | Defect | Found by | Fix |
|---|---|---|---|
| 1 | DC operating-point analysis accepted a false solution for LEDs/high-N diodes (junction limiting active at "convergence") — e.g. LED circuit gave V = 9 V instead of 1.861 V | Cross-validation with ngspice | SPICE-style non-convergence flag: no convergence while any junction voltage was limited (`engine.js`) |
| 2 | Multimeter probe connections were lost when a saved project was reopened | Import/round-trip test | Default-filling kept `null` defaults over saved strings; now unset leads accept a value that is then validated |
| 3 | An imported part with an invalid id was accepted as id `"undefined"` | Hostile-import test | Id check accepts strings only |
| 4 | Imported projects could carry pins off the board and out-of-range values (negative R, IS = 0, absurd bench settings) | External review (v0.5.1) | Every pin/wire/probe must be a real socket of that board; engineering limits for every parameter; instrument settings forced to real values |
| 5 | Ammeter showed "fuse blown" when no current sample had arrived yet | External review (v0.5.1) | Shows "waiting for a sample"; OL only when the fuse is recorded as blown |
| 6 | Ohms computed from a missing test-current sample | External review (v0.5.1) | Waits for the sample |
| 7 | Diode test showed 4 decimals (0.6200 V); Fluke 117 resolution is 1 mV | Instrument unit test | Diode test reads in 1 mV steps |
| 8 | Reversed LED above its 5 V reverse rating was reported only as "dark" | Fault-injection test | Separate error for reverse breakdown |
| 9 | Scope ground clips on two nodes were hidden by the chassis link in the net model | Fault-injection test | Doctor uses its own net model without the chassis link |
| 10 | A stray edit swallowed a statement in the bench validation (syntax error) | Browser test suite before release | Fixed before publishing; every release now runs the full suite |
| 11 | Floating bridge rectifier: ngspice reported a singular matrix where the lab solved it | Cross-validation | Test deck references the floating side (ngspice limitation, lab behaviour correct) |

### Added
Circuit doctor (live causes and fixes), import/load validation, instrument unit tests, fault-injection tests,
private invitation-only site with tickets and supervisor log, unified test runner and report, AGPL-3.0 licence.
