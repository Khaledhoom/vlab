# Known limitations — حدود معروفة

| Area | Limitation | Status |
|---|---|---|
| Instruments | Accuracy tolerances, noise, last-digit flicker, bandwidth (60 MHz) and sampling rate (1 GS/s) are not modelled | Planned (optional realism) |
| Behavioural parts | Op-amps, logic, 555, regulators are behavioural models; not exported to SPICE (listed in the netlist header) | By design |
| FETs | The lab smooths the threshold corner; SPICE export maps to level-1 | By design, documented |
| Experiments | 7 guided experiments; full library (~60) in progress | In progress |
| Assessment | Practical tests with grading not yet implemented | Planned |
| Reports | Printable report; direct PDF file export not yet implemented | Planned |
| Projects | Saved in the browser of the device used; no cross-device accounts yet | Planned |
| Hosting | Built and tested; going live needs the owners' domain, Cloudflare (Workers Paid + D1), Resend, optionally Anthropic | Waiting for owners' accounts |
| Domain | A private domain must be bought and registered in the owners' names (RAT 2026 §2.1) | Waiting for owners |
| Tutorials | Engineering Video Tutorials centre (RAT 2026 §6): no videos yet; original or licensed material only | Planned |
| Content management | Owners cannot yet edit experiments, tutorials, parts library or page texts from the dashboard (RAT 2026 §4.2 «إدارة المحتوى») | Next phase |
| AI commands | «أفرغ البورد»-type commands with confirmation (RAT 2026 §5.6) not yet wired | Next phase |
| Security review | No independent penetration test yet; CSP allows inline scripts (single-page lab) | Recommended before wide use |
| Requirements | RAT 2026 document received cut off in §9.4 | Waiting for the rest |
