# Test report — Virtual Engineering Lab

- Date: 2026-12-05 12:15 UTC
- Commit: `b13fd22`
- Result: **ALL PASSED** — 254/254 checks passed
- Environment: Node v22.23.5, Python 3.13.18, ngspice present

| Suite | Result | Checks | Time | What it proves |
|---|---|---|---|---|
| Engine vs theory | PASS | 25/25 | 1.6 s | Ohm/KVL/KCL, RC/RL/RLC, diodes, rectifiers, BJT, power — against closed-form results |
| Devices vs theory | PASS | 33/33 | 0.2 s | op-amps, logic, 555, regulators, relay, motor, lamp, sensors |
| Instrument read-outs | PASS | 27/27 | 0.0 s | multimeter display logic and oscilloscope automatic measurements |
| Cross-validation with ngspice | PASS | 18/18 | 1.5 s | same circuits solved by the independent ngspice simulator |
| Website backend | PASS | 20/20 | 0.5 s | accounts on the real D1 schema: sign-up policy, verification, sign-in, lockout, sessions, recovery, 2-step, CSRF, owners only, protected owners, audit chain, tickets, projects, backup, content |
| Browser: lab | PASS | 10/10 | 4.8 s | circuit on Board 4, Fluke 117 reading, no page errors |
| Browser: circuit doctor | PASS | 21/21 | 46.4 s | 20 deliberate wiring/measurement faults + one correct circuit |
| Browser: experiments & tutorials | PASS | 39/39 | 81.1 s | all 26 library experiments built on Board 4 and matched to theory by simulation; tutorials centre, experiment pages, assistant commands |
| Browser: import validation | PASS | 17/17 | 2.7 s | hostile/broken project files, engineering limits, round-trip |
| Browser: private site | PASS | 44/44 | 35.9 s | login page → sign-up → activation link → lab → ticket → server project → owner recovery link → dashboard → suspend/re-activate → reply → owner content (video, hidden part, announcement) → sign-out |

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
