"""Runs every test suite of the Virtual Engineering Lab and writes one dated report (Markdown).
usage: python3 tools/run_tests.py [--report docs/TEST_REPORT.md]
Suites needing a tool that is missing (ngspice, Playwright) are reported as SKIPPED, never as passed."""
import os, re, shutil, subprocess, sys, time, datetime, socket

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
report_path = sys.argv[sys.argv.index('--report') + 1] if '--report' in sys.argv else None
def has_playwright():
    try: import playwright  # noqa: F401
    except ImportError: return False
    return True
PAGE = 'file://' + os.path.join(ROOT, 'dist', 'index.html')
SUITES = [  # name, command, needs, what it proves
    ('Engine vs theory', ['node', 'test_engine.js'], None, 'Ohm/KVL/KCL, RC/RL/RLC, diodes, rectifiers, BJT, power — against closed-form results'),
    ('Devices vs theory', ['node', 'test_dev.js'], None, 'op-amps, logic, 555, regulators, relay, motor, lamp, sensors'),
    ('Instrument read-outs', ['node', 'test_instruments.js'], None, 'multimeter display logic and oscilloscope automatic measurements'),
    ('Cross-validation with ngspice', ['node', 'test_ngspice_xval.js', '--md'], 'ngspice', 'same circuits solved by the independent ngspice simulator'),
    ('Website backend', ['node', '--test', *sorted('worker/test/' + f for f in os.listdir('worker/test') if f.endswith('.test.js'))], None, 'accounts on the real D1 schema: user names, generated passwords, optional e-mail, sign-in, lockout, sessions, recovery, 2-step, CSRF, owners only, protected owners, audit chain, tickets, projects, practical-test results, backup, content'),
    ('Load: 60 simultaneous users', ['node', 'e2e/load60.mjs'], None, '60 sign-ins at once with production password hashing, 60 users working together, a 70-person rush never exceeds 60, owners still enter'),
    ('Browser: lab', ['python3', 'e2e/smoke.py', PAGE], 'playwright', 'circuit on Board 4, Fluke 117 reading, no page errors'),
    ('Browser: circuit doctor', ['python3', 'e2e/faults.py', PAGE], 'playwright', '20 deliberate wiring/measurement faults + one correct circuit'),
    ('Browser: experiments & tutorials', ['python3', 'e2e/experiments.py', PAGE], 'playwright', 'every library experiment built on Board 4 and matched to theory by simulation, also at both extremes of the test variants; practical-test grading; measurement realism within published accuracy; PDF report; tutorials centre, experiment pages, assistant commands; Board 5 logic (gates, JK, adder, monoflop, BCD counter); lesson videos'),
    ('Browser: experiments on Boards 1–3', ['python3', 'e2e/boards13.py', PAGE], 'playwright', 'every library experiment built automatically on each 4 mm trainer (Boards 1, 2, 3) from the experiment page, run, and matched to theory'),
    ('Browser: experiments on the boards', ['python3', 'e2e/labexp.py', PAGE], 'playwright', 'Board 5 logic experiments checked through the simulated switches and lamps; check-my-circuit on all auto-built experiments, faults, and a hand build on Board 1'),
    ('Browser: 3D view', ['python3', 'e2e/view3d.py', PAGE], 'playwright', 'the 3D bench shows the same project: a wire tapped in 3D is the project wire and drawn in 2D, a part added in 2D appears in 3D, a Board 5 switch tapped in 3D works and its lamp follows the simulation'),
    ('Browser: fault challenges', ['python3', 'e2e/faultlab.py', PAGE], 'playwright', 'a hidden fault on every board changes the readings but not the board, project or storage; every kind of fault found with a meter; only real measurements count; nothing else in the lab gives it away'),
    ('Browser: learning hub', ['python3', 'e2e/hub.py', PAGE], 'playwright', 'calculators against hand-worked values, glossary and laws, notification bell, media links parsed safely and played sandboxed in floating/split view, mute, about page, new parts'),
    ('Browser: SFG-1013 generator', ['python3', 'e2e/sfg.py', PAGE], 'playwright', 'the GW Instek SFG-1013 on all five boards from its own panel: sine/square/TTL readings through a Fluke 117, offset, duty, −40 dB, keypad limits, 50 Ω output resistance'),
    ('Browser: wiring', ['python3', 'e2e/wiring.py', PAGE], 'playwright', 'on all five boards each wire end fits its hole; connecting lights the hole and its joined strip green, a taken breadboard hole or a jumper on a terminal red'),
    ('Browser: phone', ['python3', 'e2e/mobile.py', PAGE], 'playwright', 'touch screen 390×844: the library drawer opens and every slider takes an exact typed value (2k, 25 %, 250m, Arabic digits); out-of-range values refused'),
    ('Browser: import validation', ['python3', 'e2e/import_guard.py', PAGE], 'playwright', 'hostile/broken project files, engineering limits, round-trip'),
    ('Browser: private site', 'API', 'playwright', 'login page → sign-up → activation link → lab → ticket → server project → owner recovery link → dashboard → suspend/re-activate → reply → owner content (video, hidden part, announcement) → sign-out'),
    ('Self-hosted server', ['bash', '-c', 'VLAB_API=self python3 build.py >/dev/null && python3 e2e/selfhost.py; r=$?; python3 build.py >/dev/null; exit $r'], 'playwright', 'the site on its own server behind HTTPS (as on Oracle Cloud): closed before sign-in, owner sign-in, seekable lesson videos, caller address from the proxy only, path tricks refused, backup, restart keeps data, migrations once'),
]
def count(out):
    p = len(re.findall(r'^(?:PASS|ok \d+)', out, re.M)); f = len(re.findall(r'^(?:FAIL|not ok \d+)', out, re.M))
    m = re.search(r'(\d+) passed, (\d+) failed', out)
    if m: return int(m.group(1)), int(m.group(2))
    mp, mf = re.search(r'^ℹ pass (\d+)', out, re.M), re.search(r'^ℹ fail (\d+)', out, re.M)
    if mp and mf: return int(mp.group(1)), int(mf.group(1))
    return p, f
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
SUITE_TIMEOUT = 300
LONG_SUITES = {'Browser: experiments & tutorials': 2400, 'Browser: experiments on Boards 1–3': 1500, 'Browser: private site': 600}   # about three times what a 2-core machine needs
def _text(v):
    if v is None: return ''
    return v.decode('utf-8', 'replace') if isinstance(v, (bytes, bytearray)) else str(v)
def run_api_suite(timeout=600):
    env = dict(os.environ, VLAB_API='self'); subprocess.run(['python3', 'build.py'], env=env, check=True, capture_output=True)
    port = free_port(); srv = subprocess.Popen(['node', 'e2e/local_api.mjs', str(port)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    try:
        time.sleep(1.5)
        try:
            r = subprocess.run(['python3', 'e2e/smoke.py', f'http://127.0.0.1:{port}/', 'api'], capture_output=True, text=True, timeout=timeout)
            return r.returncode, r.stdout + r.stderr
        except subprocess.TimeoutExpired as e:
            return 124, _text(e.stdout) + _text(e.stderr) + f'\nFAIL suite timed out after {timeout} s\n'
    finally:
        srv.terminate()
        try: srv.wait(timeout=5)
        except subprocess.TimeoutExpired: srv.kill()
        subprocess.run(['python3', 'build.py'], check=True, capture_output=True)
def write_report(rows, logs, failed):
    commit = subprocess.run(['git', 'rev-parse', '--short', 'HEAD'], capture_output=True, text=True).stdout.strip() or 'unknown'
    now = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')
    total_p = sum(int(r[2].split('/')[0]) for r in rows if '/' in r[2]); total = sum(int(r[2].split('/')[1]) for r in rows if '/' in r[2])
    md = [f'# Test report — Virtual Engineering Lab', '', f'- Date: {now}', f'- Commit: `{commit}`',
          f'- Result: **{"ALL PASSED" if not failed else f"{failed} SUITE(S) FAILED"}** — {total_p}/{total} checks passed',
          f'- Environment: Node {subprocess.run(["node", "--version"], capture_output=True, text=True).stdout.strip()}, Python {sys.version.split()[0]}, ngspice {"present" if shutil.which("ngspice") else "absent"}', '',
          '| Suite | Result | Checks | Time | What it proves |', '|---|---|---|---|---|'] + [f'| {a} | {b} | {c} | {d} | {e} |' for a, b, c, d, e in rows]
    if os.path.exists('xval_report.md'): md += ['', '## Engine vs ngspice (independent reference)', '', open('xval_report.md').read().strip()]
    if logs: md += ['', '## Failures', ''] + [f'### {n}\n```\n' + '\n'.join(l) + '\n```' for n, l in logs]
    text = '\n'.join(md) + '\n'
    print(text)
    if report_path:
        os.makedirs(os.path.dirname(report_path) or '.', exist_ok=True); open(report_path, 'w').write(text)
subprocess.run(['python3', 'build.py'], check=True, capture_output=True)
rows, logs, failed = [], [], 0
try:
    for name, cmd, needs, what in SUITES:
        if (needs == 'ngspice' and not shutil.which('ngspice')) or (needs == 'playwright' and not has_playwright()):
            rows.append((name, 'SKIPPED', '—', f'{needs} not installed', what)); continue
        t0 = time.time(); timeout = LONG_SUITES.get(name, SUITE_TIMEOUT)
        if cmd == 'API': code, out = run_api_suite(timeout)
        else:
            try:
                r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout); code, out = r.returncode, r.stdout + r.stderr
            except subprocess.TimeoutExpired as e:
                code, out = 124, _text(e.stdout) + _text(e.stderr) + f'\nFAIL suite timed out after {timeout} s\n'
        p, f = count(out); ok = code == 0 and f == 0 and p > 0; failed += not ok
        rows.append((name, 'PASS' if ok else 'FAIL', f'{p}/{p + f}', f'{time.time() - t0:.1f} s', what))
        bad = [l for l in out.splitlines() if l.startswith(('FAIL', 'not ok')) or 'Error' in l or 'timed out' in l][:20]
        if not ok: logs.append((name, bad or out.splitlines()[-20:]))
finally:
    write_report(rows, logs, failed)
sys.exit(1 if failed else 0)
