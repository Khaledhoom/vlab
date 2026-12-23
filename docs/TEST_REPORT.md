# Test report — Virtual Engineering Lab

- Date: 2026-12-23 04:54 UTC
- Commit: `e24c8e6`
- Result: **ALL PASSED** — 732/732 checks passed
- Environment: Node v22.24.0, Python 3.13.18, ngspice present

| Suite | Result | Checks | Time | What it proves |
|---|---|---|---|---|
| Engine vs theory | PASS | 34/34 | 1.1 s | Ohm/KVL/KCL, RC/RL/RLC, diodes, rectifiers, BJT, power — against closed-form results |
| Devices vs theory | PASS | 43/43 | 0.2 s | op-amps, logic, 555, regulators, relay, motor, lamp, sensors |
| Instrument read-outs | PASS | 35/35 | 0.0 s | multimeter display logic and oscilloscope automatic measurements |
| Cross-validation with ngspice | PASS | 30/30 | 2.1 s | same circuits solved by the independent ngspice simulator |
| Website backend | PASS | 38/38 | 6.1 s | accounts on the real D1 schema: user names, generated passwords, optional e-mail, sign-in, lockout, sessions, recovery, 2-step, CSRF, owners only, protected owners, audit chain, tickets, projects, practical-test results, backup, content |
| Load: 60 simultaneous users | PASS | 10/10 | 9.3 s | 60 sign-ins at once with production password hashing, 60 users working together, a 70-person rush never exceeds 60, owners still enter |
| Browser: lab | PASS | 10/10 | 4.2 s | circuit on Board 4, Fluke 117 reading, no page errors |
| Browser: circuit doctor | PASS | 21/21 | 45.1 s | 20 deliberate wiring/measurement faults + one correct circuit |
| Browser: experiments & tutorials | PASS | 129/129 | 703.6 s | every library experiment built on Board 4 and matched to theory by simulation, also at both extremes of the test variants; practical-test grading; measurement realism within published accuracy; PDF report; tutorials centre, experiment pages, assistant commands; Board 5 logic (gates, JK, adder, monoflop, BCD counter); lesson videos |
| Browser: experiments on Boards 1–3 | PASS | 146/146 | 407.1 s | every library experiment built automatically on each 4 mm trainer (Boards 1, 2, 3) from the experiment page, run, and matched to theory |
| Browser: experiments on the boards | PASS | 20/20 | 31.2 s | Board 5 logic experiments checked through the simulated switches and lamps; check-my-circuit on all auto-built experiments, faults, and a hand build on Board 1 |
| Browser: 3D view | PASS | 10/10 | 4.0 s | the 3D bench shows the same project: a wire tapped in 3D is the project wire and drawn in 2D, a part added in 2D appears in 3D, a Board 5 switch tapped in 3D works and its lamp follows the simulation |
| Browser: fault challenges | PASS | 25/25 | 20.5 s | a hidden fault on every board changes the readings but not the board, project or storage; every kind of fault found with a meter; only real measurements count; nothing else in the lab gives it away |
| Browser: learning hub | PASS | 24/24 | 4.8 s | calculators against hand-worked values, glossary and laws, notification bell, media links parsed safely and played sandboxed in floating/split view, mute, about page, new parts |
| Browser: SFG-1013 generator | PASS | 29/29 | 67.5 s | the GW Instek SFG-1013 on all five boards from its own panel: sine/square/TTL readings through a Fluke 117, offset, duty, −40 dB, keypad limits, 50 Ω output resistance |
| Browser: wiring | PASS | 20/20 | 5.6 s | on all five boards each wire end fits its hole; connecting lights the hole and its joined strip green, a taken breadboard hole or a jumper on a terminal red |
| Browser: phone | PASS | 8/8 | 6.2 s | touch screen 390×844: the library drawer opens and every slider takes an exact typed value (2k, 25 %, 250m, Arabic digits); out-of-range values refused |
| Browser: import validation | PASS | 17/17 | 1.9 s | hostile/broken project files, engineering limits, round-trip |
| Browser: private site | PASS | 55/55 | 55.4 s | login page → sign-up → activation link → lab → ticket → server project → owner recovery link → dashboard → suspend/re-activate → reply → owner content (video, hidden part, announcement) → sign-out |
| Self-hosted server | PASS | 28/28 | 41.2 s | the site on its own server behind HTTPS (as on Oracle Cloud): closed before sign-in, owner sign-in, seekable lesson videos, caller address from the proxy only, path tricks refused, backup, restart keeps data, migrations once |

## Engine vs ngspice (independent reference)

| Test | Lab engine | ngspice-42 | Δ | Result |
|---|---|---|---|---|
| Voltage divider V(2) | 6.87500 | 6.87500 | 0.000% | PASS |
| Wheatstone Vab | 0.587755 | 0.587755 | 0.000% | PASS |
| 1N4007 Vf @ ~4.3 mA | 0.623763 | 0.623763 | 0.000% | PASS |
| Red LED Vf (OP analysis) | 1.86101 | 1.86104 | 0.001% | PASS |
| Zener 5.1 V regulation | 5.10830 | 5.10840 | 0.002% | PASS |
| NPN active VBE | 0.695399 | 0.695399 | 0.000% | PASS |
| NPN active VCE | 7.18953 | 7.18953 | 0.000% | PASS |
| NPN saturated VCE(sat) | 0.00947851 | 0.00947851 | 0.000% | PASS |
| NPN Early effect IC @ VCE 2 V | 0.00573616 | 0.00573616 | 0.000% | PASS |
| NPN Early effect IC @ VCE 20 V | 0.00663119 | 0.00663119 | 0.000% | PASS |
| RC charge v(τ) | 3.16060 | 3.16060 | 0.000% | PASS |
| RC charge v(5τ) | 4.96631 | 4.96631 | 0.000% | PASS |
| Series RLC Ipk at f0 | 0.100000 | 0.0999980 | 0.002% | PASS |
| Half-wave Vpeak | 9.34063 | 9.34063 | 0.000% | PASS |
| Half-wave Vdc (mean) | 2.87558 | 2.87584 | 0.009% | PASS |
| Bridge+C Vmax | 10.4816 | 10.4816 | 0.000% | PASS |
| Bridge+C ripple Vpp | 0.155941 | 0.155940 | 0.001% | PASS |
| RC low-pass |H| @1 kHz | 0.846733 | 0.846733 | 0.000% | PASS |
| RC low-pass phase @1 kHz (deg) | -32.1419 | -32.1419 | 0.000% | PASS |
| RC low-pass |H| @10 kHz | 0.157177 | 0.157177 | 0.000% | PASS |
| Single resistor I | 0.00255319 | 0.00255319 | 0.000% | PASS |
| Series R: V across R2 | 3.38462 | 3.38462 | 0.000% | PASS |
| Series R: current | 0.00153846 | 0.00153846 | 0.000% | PASS |
| Parallel R: total current | 0.0166731 | 0.0166731 | 0.000% | PASS |
| RL step i(τ) | 0.0632121 | 0.0632121 | 0.000% | PASS |
| Full-wave Vpeak | 11.3315 | 11.3315 | 0.000% | PASS |
| Full-wave Vdc (mean) | 7.01389 | 7.01399 | 0.001% | PASS |
| Voltage doubler Vout (mean) | 18.1873 | 18.1874 | 0.000% | PASS |
| DC sweep diode I @ 1 V | 0.00382543 | 0.00382393 | 0.039% | PASS |
| DC sweep diode I @ 2 V | 0.0132418 | 0.0132412 | 0.005% | PASS |
