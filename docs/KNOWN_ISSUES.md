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
| Hosting | Private site, e-mail and website AI assistant need the owner's Cloudflare / Resend / Anthropic accounts | Waiting for accounts |
| Accounts | Sign-up, e-mail verification, password login, recovery, sessions, owners' dashboard (RAT 2026 §3–4) not yet built | In progress |
| Domain | A private domain must be bought and registered in the owners' names (RAT 2026 §2.1) | Waiting for owners |
| Tutorials | Engineering Video Tutorials centre (RAT 2026 §6): no videos yet; original or licensed material only | Planned |
