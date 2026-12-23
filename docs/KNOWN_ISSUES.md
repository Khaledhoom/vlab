# Known limitations — حدود معروفة

| Area | Limitation | Status |
|---|---|---|
| Instruments | Optional realism models published accuracy, last-digit flicker, scope gain, 8-bit resolution and noise; not modelled: the instruments' own frequency response, 60 MHz bandwidth, 1 GS/s sampling | By design |
| Multimeters | Not changed because the published sources disagree or give no figure: UT139A accuracy per voltage range (2–600 V), its 2 A/10 A current accuracy, the µA-jack burden voltage, and buzzer behaviour between 10 Ω and 150 Ω (silent here). Fluke 10–20 A is shown but the 30-second limit is not timed; diode-test source is the same for both meters | Needs the printed manuals or a bench check |
| Behavioural parts | Op-amps, logic, 555, regulators are behavioural models; not exported to SPICE (listed in the netlist header) | By design |
| FETs | The lab smooths the threshold corner; SPICE export maps to level-1 | By design, documented |
| Practical tests | Graded in the trainee's browser (it holds the simulator), so a determined trainee could alter a score sent to the server; every answer is stored for review. Formal exams: run under supervision | By design, documented |
| Reports | The PDF holds the pages as images (Arabic shaped by the browser): text in it cannot be selected or searched; the HTML download keeps real text | By design |
| Hosting | Built and tested; going live needs the owners' domain, Cloudflare (Workers Paid + D1), Resend, optionally Anthropic | Waiting for owners' accounts |
| Domain | A private domain must be bought and registered in the owners' names (RAT 2026 §2.1) | Waiting for owners |
| Content management | Done in place inside the lab (videos, hidden parts/experiments, announcement, own tutorials). Not editable: built-in experiment texts and circuits, part models, board layouts, instrument models (code changes) | By design |
| Security review | Internal review done (docs/SECURITY_REVIEW.md); no independent penetration test yet. The lab page still needs inline scripts (its controls use inline handlers); login, dashboard and terms pages run only their own scripts by hash | Independent test recommended before wide use |
| Requirements | RAT 2026 document received cut off in §9.4 | Waiting for the rest |
| Videos | 38 lesson videos with Arabic captions (site/videos), shown to signed-in users. 11 recordings were left out because the narration was wrong or outdated (ai, ameter, powerl, serpar, kirch, phase, intro, ripple, sfg, expert, xgen); the "boards" video still says "four boards" | Re-record the 11 |
| Board 5 | Digital Trainer 33 000 drawn from the supplied photo. Pin-level details not visible in the photo (S̅/R̅ polarity of JK-SR, counter load polarity, switch pull-ups) are assumptions listed on the board's info card | Check on the real board |
| Course experiments | The 15 course experiments follow the supplied sheets; component values must be confirmed against the printed lab manual | Owners to confirm |
| Capacity | Load measured on the application code locally (60 users); not yet measured on Cloudflare's network | Measure after deployment |
| 3D view | Rotate, zoom, pan, touch and placing via the same sockets work; dragging parts and moving meter probes are done in the 2D view | Partial, documented |
| Media centre | The watch position is remembered for direct video files only; YouTube/Vimeo do not expose it without their player libraries | By design |
| Local assistant | The Oracle server has 1 CPU core (2.4 tokens/s): the first words can take a minute or more. Answers now stream and are cut only after 5 minutes of silence. Tested with a stand-in at that speed, not yet with the real model on the server | More cores make it faster |
| Fault challenge | The simulation runs in the browser, so someone using developer tools could learn the hidden fault; the record, clock and marks are on the server | By design; run formal assessment under supervision |
| Exams | Theory and numeric questions are graded on the server; a "lab" question takes the trainee's own experiment check, which runs in their browser | By design, documented |
| Board 4 rails | The printed rail line on the real board breaks in the middle; the photo does not show whether the halves are joined. The simulation joins them; the board page tells trainees to check with a meter | Documented |
| Media centre | Real YouTube playback cannot be tried in the build environment (no access to YouTube); embedding, error messages and controls are tested with the official message channel's logic and with real direct video/audio | Try on the server |
| Spoken notices | Use the browser's own voices; with no Arabic voice installed the chime and the banner still appear | By design |
| Intro video (4–6 min) | Not produced: needs the narrator's voice, as with the lessons | Waiting for owners |

