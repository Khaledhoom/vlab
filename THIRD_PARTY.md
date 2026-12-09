# Third-party components and material — المكونات الخارجية

The pages delivered to users (`dist/index.html`, `login.html`, `owner.html`, `terms.html`) contain **no third-party code, fonts, images or videos**, except the
TVTC logo. Everything else in it (simulation engine, boards, instruments, parts, guide texts) was written for this project.

| Component | Where | Source / version | Licence | Use |
|---|---|---|---|---|
| TVTC logo | `assets/tvtc_logo.png`, shown in the page | Supplied by the owners; margins cropped only, colours and proportions unchanged | Mark of the Technical and Vocational Training Corporation | Identification only; does not imply that TVTC hosts, owns or endorses the project. Permission is the owners' responsibility |
| Diode/BJT/FET model parameters (e.g. 1N4148, 2N3904) | `parts.js` | Widely published SPICE model parameters; marked as such in the part pages | Numeric parameters (not copyrightable code) | Simulation values |
| ngspice | Test machines only (not shipped) | ngspice-42, https://ngspice.sourceforge.io | BSD-3-Clause (core) | Independent cross-check of the engine in tests |
| Playwright + Chromium | Test machines only (not shipped) | https://playwright.dev | Apache-2.0 (Chromium: BSD-3-Clause) | Browser tests |
| Node.js, Python | Build/test machines only | — | MIT / PSF | Build and tests |
| Cloudflare Workers (Paid), D1, Registrar; Resend; Anthropic API | Hosting services (accounts of the owners) | — | Service terms of each provider | Hosting, storage, e-mail, AI Engineering Assistant — optional, enabled only with the owners' accounts |

Instrument names (Fluke 117, UNI-T UT139A, Tektronix TDS 2002B) identify the real instruments the simulation refers
to; they are trademarks of their owners and no logo or artwork of theirs is used.

## three.js r159 (vendor/three.min.js)
- Use: the 3D view of the board (view3d.js), loaded only when the trainee opens 3D.
- Licence: MIT — Copyright © 2010-2023 three.js authors; full text in vendor/three.LICENSE.
- Change: the first line (a deprecation console warning for the UMD build) was removed and the file starts with `!function` so it stays a valid statement.
