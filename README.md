# Virtual Electrical & Electronics Engineering Laboratory — المعمل الهندسي الافتراضي المتكامل

A browser-based electrical and electronics laboratory for the Technical and Vocational Training Corporation (TVTC),
Applied Technology College in Riyadh: trainer boards and a free prototyping station, a real circuit simulator
(MNA, Newton–Raphson, trapezoidal integration), two Fluke 117 and one UNI-T UT139A multimeters, a TDS 2002B-style
oscilloscope, an analysis centre, a circuit doctor that explains mistakes and fixes, and SPICE export.

مختبر كهربائي وإلكتروني يعمل في المتصفح: لوحات تدريب ومحطة تجارب حرة، ومحاكي دوائر حقيقي، وأجهزة قياس،
وأوسيلسكوب، ومركز تحليل، ومرشد أخطاء يشرح الخطأ وحلّه، وتصدير SPICE.

**Copyright © 2026 Khalid (Khaledhoom).** Open source under the **GNU AGPL-3.0** — see `LICENSE` and `NOTICE.md`.

## Quality record — سجل الجودة
- **Test report (latest full run):** [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md) — every suite, every count, the ngspice comparison table.
- **Every commit:** GitHub Actions runs all suites; the report appears in the run summary and as a downloadable artifact.
  A failing scheduled or main-branch run opens an issue automatically with the failing checks.
- **Bugs found and fixed:** [`CHANGELOG.md`](CHANGELOG.md). **Open limitations:** [`docs/KNOWN_ISSUES.md`](docs/KNOWN_ISSUES.md).
- **Report a bug:** [Issues](../../issues/new/choose) — or from inside the lab: Support → GitHub Issues (build, board and last error are attached).

## Run the tests yourself — شغّل الاختبارات بنفسك
```bash
python3 tools/run_tests.py --report docs/TEST_REPORT.md   # all suites; needs Node 18+, Python 3.10+
# optional for the full set: sudo apt-get install ngspice ; pip install playwright && python -m playwright install chromium
```
Suites without their tool are reported as **SKIPPED**, never as passed.

## Build and host
Live page: **https://khaledhoom.github.io/vlab/** (updated automatically after every green run).
`python3 build.py` → `dist/index.html` (one self-contained page). Private invitation-only hosting with tickets,
supervisor panel and e-mail on one free Cloudflare Worker: see [`README_AR.md`](README_AR.md).

## Honest limits
The instruments are educational simulations built from published specifications (display counts, ranges, input
impedance, continuity and diode limits, fuses, scope scale ranges); accuracy tolerances, noise, bandwidth and sampling
rate of the real instruments are not modelled. Brand names identify the instruments represented; they are not
endorsements. See `docs/KNOWN_ISSUES.md`.
