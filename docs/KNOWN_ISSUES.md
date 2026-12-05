# Known limitations — حدود معروفة

| Area | Limitation | Status |
|---|---|---|
| Instruments | Accuracy tolerances, noise, last-digit flicker, bandwidth (60 MHz) and sampling rate (1 GS/s) are not modelled | Planned (optional realism) |
| Behavioural parts | Op-amps, logic, 555, regulators are behavioural models; not exported to SPICE (listed in the netlist header) | By design |
| FETs | The lab smooths the threshold corner; SPICE export maps to level-1 | By design, documented |
| Assessment | Practical tests with grading not yet implemented (not in RAT 2026 as received) | Planned |
| Reports | Printable report; direct PDF file export not yet implemented | Planned |
| Projects | Saved in the browser of the device used; no cross-device accounts yet | Planned |
| Hosting | Built and tested; going live needs the owners' domain, Cloudflare (Workers Paid + D1), Resend, optionally Anthropic | Waiting for owners' accounts |
| Domain | A private domain must be bought and registered in the owners' names (RAT 2026 §2.1) | Waiting for owners |
| Tutorials | Engineering Video Tutorials centre (RAT 2026 §6): no videos yet; original or licensed material only | Planned |
| Content management | Done in place inside the lab (videos, hidden parts/experiments, announcement, own tutorials). Not editable: built-in experiment texts and circuits, part models, board layouts, instrument models (code changes) | By design |
| Security review | No independent penetration test yet; CSP allows inline scripts (single-page lab) | Recommended before wide use |
| Requirements | RAT 2026 document received cut off in §9.4 | Waiting for the rest |
| Videos | No videos exist yet; the owners must record original ones or attach licensed ones | Waiting for owners |
| Capacity | Load measured on the application code locally (60 users); not yet measured on Cloudflare's network | Measure after deployment |
