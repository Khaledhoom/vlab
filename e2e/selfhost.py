"""The site on its own server (worker/node/server.mjs behind an HTTPS proxy, as on Oracle Cloud with Caddy):
closed before sign-in, owner sign-in with the seeded password, the lab and its lesson videos (byte ranges), the
caller's address taken from the proxy and never from a client header, path tricks refused, the on-demand backup,
and data kept across a restart with each migration applied once.
usage: python3 e2e/selfhost.py"""
import asyncio, base64, json, os, signal, subprocess, sys, tempfile, time, urllib.request, ssl
from playwright.async_api import async_playwright

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP, PROXY, BASE = 8791, 8443, 'https://localhost:8443/'
PW = 'Owner-trial-2026x'
fails = []
def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f' — {info}' if info and not ok else ''))
    if not ok: fails.append(name)

tmp = tempfile.mkdtemp(prefix='vlab-selfhost-')
subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=localhost',
                '-keyout', f'{tmp}/key.pem', '-out', f'{tmp}/cert.pem'], check=True, capture_output=True)
env = {**os.environ, 'VLAB_PORT': str(APP), 'VLAB_DATA': f'{tmp}/data', 'VLAB_DIST': f'{ROOT_DIR}/dist',
       'LLM_BASE_URL': 'http://127.0.0.1:8792/v1', 'LLM_API_KEY': 'test-key', 'LLM_TIMEOUT_MS': '3000',
       'ADMIN_SEED_B64': base64.b64encode(json.dumps([{'username': 'rakan', 'password': PW}]).encode()).decode()}   # as tools/oracle/install.sh writes it

def start_app():
    p = subprocess.Popen(['node', f'{ROOT_DIR}/worker/node/server.mjs'], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    for line in p.stdout:                                       # Node's notice that node:sqlite is experimental comes first
        if 'listening' in line: return p
    raise RuntimeError('the server did not start')
def db(sql):
    return json.loads(subprocess.run(['node', '--input-type=module', '-e',
        f"import {{DatabaseSync}} from 'node:sqlite';const d=new DatabaseSync('{tmp}/data/vlab.db');console.log(JSON.stringify(d.prepare({json.dumps(sql)}).all()))"],
        capture_output=True, text=True).stdout)
def raw(path, headers={}):
    req = urllib.request.Request(BASE + path, headers=headers)
    try: return urllib.request.urlopen(req, context=ssl._create_unverified_context()).status
    except urllib.error.HTTPError as e: return e.code

app = start_app()
proxy = subprocess.Popen(['node', f'{ROOT_DIR}/e2e/tls_proxy.mjs', str(PROXY), str(APP), f'{tmp}/cert.pem', f'{tmp}/key.pem'], stdout=subprocess.PIPE, text=True)
proxy.stdout.readline()
model = subprocess.Popen(['node', f'{ROOT_DIR}/e2e/slow_model.mjs', '8792', '2', '4', '20'], stdout=subprocess.PIPE, text=True); model.stdout.readline()

async def main():
    global app
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--ignore-certificate-errors']); c = await b.new_context(ignore_https_errors=True); pg = await c.new_page()   # the flag also lets a service worker register over the test's own certificate
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(BASE); check('the lab is closed before signing in (sent to /login)', pg.url.endswith('/login'), pg.url)
        check('a lesson video is closed before signing in', raw('videos/ohmlaw.mp4') == 404)
        await pg.fill('#username', 'rakan'); await pg.fill('#password', PW); await pg.click('#f button.pri'); await pg.wait_for_timeout(1500)
        if await pg.locator('#terms').count(): await pg.check('#terms'); await pg.click('#f button.pri'); await pg.wait_for_timeout(1200)
        await pg.goto(BASE); await pg.wait_for_timeout(1500)
        check('the owner signs in with the seeded password and reaches the lab', not pg.url.endswith('/login') and await pg.locator('#board').count() == 1, pg.url)
        man = await pg.request.get(BASE + 'manifest.webmanifest'); mj = await man.json() if man.ok else {}
        ic = await pg.request.get(BASE + 'icon-512.png')
        check('Installable app: manifest (name, standalone, 512 px icon) served', man.ok and 'manifest' in man.headers.get('content-type', '') and mj.get('display') == 'standalone' and mj.get('short_name') == 'VEL 2026' and ic.ok and ic.headers.get('content-type') == 'image/png', f'{man.status} {mj}')
        sw = await pg.evaluate("Promise.race([navigator.serviceWorker.ready.then(r=>!!r.active), new Promise(r=>setTimeout(()=>r('timeout'),8000))]).catch(e=>String(e))")
        check('Installable app: the service worker is registered and active', sw is True, str(sw))
        await pg.reload(); await pg.wait_for_timeout(1000); await c.set_offline(True); await pg.reload(); await pg.wait_for_timeout(800)
        off = await pg.inner_text('body'); await c.set_offline(False); await pg.goto(BASE); await pg.wait_for_timeout(1500)
        check('Installed app offline: a clear «no connection» page instead of a browser error', 'لا يوجد اتصال' in off, off[:80])
        cookie = next((x for x in await c.cookies() if x['name'].startswith('__Host-')), None)
        check('the session cookie is __Host-, Secure, HttpOnly', bool(cookie) and cookie['secure'] and cookie['httpOnly'], str(cookie))
        r = await pg.request.get(BASE + 'videos/ohmlaw.mp4', headers={'range': 'bytes=0-99'})
        check('a signed-in user gets the video by byte range (seekable)', r.status == 206 and r.headers.get('content-range', '').startswith('bytes 0-99/') and len(await r.body()) == 100, f'{r.status} {r.headers}')
        await pg.evaluate("closeModal();expPage('ohm')"); await pg.wait_for_timeout(2500)
        vids = await pg.evaluate("[...document.querySelectorAll('#modalB video')].map(v=>v.readyState>0&&v.duration>40)")
        check('Ohm\'s law page plays both lesson videos', vids == [True, True], str(vids))
        mc = await pg.evaluate("""(async()=>{closeModal(); const t0=performance.now(); mediaPlay(location.origin+'/videos/ohmlaw.mp4','درس'); const v=$('#mPlayer video');
          await new Promise(r=>v.readyState>=1?r():v.addEventListener('loadedmetadata',r)); v.pause(); v.currentTime=5; mediaSeek(10); mediaRate(1.25); await new Promise(r=>setTimeout(r,400));
          const res=[v.duration>40, Math.round(v.currentTime), v.playbackRate, !!$('#mPlayer')]; setRun(true); await new Promise(r=>setTimeout(r,1500)); res.push(!!(S.last&&S.last.el)); mediaClose(); setRun(false); return res})()""")
        check('Media centre plays a direct https video link inside the lab (length, +10 s, 1.25×) while the simulation keeps running', mc == [True, 15, 1.25, True, True], str(mc))
        ai = await pg.evaluate("""(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)), last=()=>AI.hist.at(-1).content; const job=aiAsk('اشرح مقسم الجهد'); await w(1000); const reading=last(); await w(2500); const part=last(); await job; const full=last();
          const j2=aiAsk('سؤال آخر'); await w(3000); aiStop(); await j2; return [reading, part, full, last(), AI.busy]})()""")
        n = lambda t: t.count('كلمة')
        check('assistant on a slow local model: says it is reading, writes word by word, finishes after 7 s with a 3 s limit on silence', 'يقرأ' in ai[0] and 0 < n(ai[1]) < 20 and n(ai[2]) == 20, str(ai))
        check('assistant: Stop ends the answer, keeps what arrived, and frees the model', 0 < n(ai[3]) < 20 and ai[4] is False, str(ai[3:]))
        check('no page errors in the lab', not errs, '; '.join(errs))
        for path in ['..%2f..%2fetc%2fpasswd', 'videos/..%2f..%2fworker%2fnode%2fserver.mjs', '%2e%2e/%2e%2e/etc/passwd']:
            check(f'path trick refused: /{path}', (await pg.request.get(BASE + path)).status == 404)
        await pg.request.post(BASE + 'api/auth/login', data={'username': 'rakan', 'password': 'Wrong-pass-123'}, headers={'cf-connecting-ip': '9.9.9.9', 'x-vlab': '1'})
        ips = {x['ip'] for x in db("SELECT ip FROM login_log")}
        check('the caller\'s address comes from the proxy, not a client header', ips == {'127.0.0.1'}, str(ips))
        app.send_signal(signal.SIGUSR2); time.sleep(1.5)
        bk = os.listdir(f'{tmp}/data/backups')
        check('the on-demand backup writes a dated copy of the database', len(bk) == 1 and bk[0].startswith('vlab-'), str(bk))
        # learning flow through the real server: sign-up → owner approval → notice and exam → the trainee takes the exam in the lab
        c2 = await b.new_context(ignore_https_errors=True); v = await c2.new_page(); verrs = []; v.on('pageerror', lambda e: verrs.append(str(e)))
        await v.goto(BASE + 'login'); await v.wait_for_timeout(800); await v.click('[data-mode="signup"]')
        for k, val in [('#name', 'Saad Fahad Alharbi'), ('#username', 'saad.h'), ('#password', 'Trainee-pass-2026'), ('#confirm', 'Trainee-pass-2026')]: await v.fill(k, val)
        await v.check('#terms'); await v.click('#f button.pri'); await v.wait_for_timeout(1000)
        check('a visitor sends a sign-up request from the login page', len(db("SELECT id FROM signups WHERE username='saad.h' AND status='pending'")) == 1, await v.inner_text('#msg'))
        await pg.goto(BASE + 'owner#signups'); await pg.wait_for_timeout(1500); await pg.click('[data-act="sgdo"][data-ok="1"]'); await pg.wait_for_timeout(1200)
        check('the owner approves it from the dashboard; a trainee account exists', [x['role'] for x in db("SELECT role FROM users WHERE username='saad.h'")] == ['trainee'])
        H = {'x-vlab': '1', 'origin': BASE.rstrip('/')}
        qs = [{'type': 'mc', 'q': 'وحدة المقاومة', 'options': ['فولت', 'أوم'], 'answer': 1, 'points': 1}, {'type': 'num', 'q': 'I = 10 V / 1 kΩ', 'answer': 0.01, 'tol': 2, 'unit': 'A', 'points': 1}]
        r = await pg.request.post(BASE + 'api/owner/exams/save', data={'title': 'اختبار قصير', 'minutes': 5, 'pass': 50, 'attempts': 1, 'status': 'open', 'questions': qs}, headers=H)
        r2 = await pg.request.post(BASE + 'api/owner/content', data={'key': 'notices', 'value': [{'id': 'n1', 'title': 'تنبيه', 'text': 'اختبار اليوم', 'to': ['trainee'], 'at': 0, 'archived': False}]}, headers=H)
        check('the owner creates an exam and a notice', r.status == 200 and r2.status == 200, f'{r.status} {r2.status}')
        await v.fill('#username', 'saad.h'); await v.fill('#password', 'Trainee-pass-2026'); await v.click('#f button.pri'); await v.wait_for_timeout(2500)
        check('the approved trainee signs in with the password chosen at sign-up', await v.locator('#board').count() == 1, v.url)
        check('the notification bell shows the new notice', (await v.inner_text('#bellN')).strip() == '1', await v.inner_text('#bellN'))
        await v.evaluate("window.SAID=[]; speechSynthesis.speak=u=>SAID.push(u.text); clearInterval(NOTICE_POLL); NOTICE_POLL=null; NOTICE_EVERY=1000; watchNotices(); expLoad('ohm'); closeModal(); setRun(true)")
        r3 = await pg.request.post(BASE + 'api/owner/content', data={'key': 'notices', 'value': [{'id': 'n1', 'title': 'تنبيه', 'text': 'اختبار اليوم', 'to': ['trainee'], 'at': 0, 'archived': False}, {'id': 'n2', 'title': 'تغيير موعد المعمل', 'text': 'الساعة العاشرة', 'to': ['trainee'], 'at': 0, 'archived': False}]}, headers=H)
        await v.wait_for_timeout(3500)
        live = await v.evaluate("[$('#bellN').textContent, SAID.slice(), !!(S.last&&S.last.el)]")
        check('A notice published while the trainee runs an experiment arrives by itself: bell 2, spoken once, simulation still running', r3.status == 200 and live[0] == '2' and len(live[1]) == 1 and 'تغيير موعد المعمل' in live[1][0] and live[2], str(live))
        await v.evaluate("setRun(false)")
        await v.evaluate("examsPanel()"); await v.wait_for_timeout(1200); await v.click('#modalB button.primary'); await v.wait_for_timeout(1500)
        await v.check('input[name="q0"][value="1"]'); await v.fill('input[name="q1"]', '0.0101'); await v.click('#exForm button[type=submit]'); await v.wait_for_timeout(1000)
        check('the trainee takes the exam in the lab and is graded 100% by the server', '100%' in await v.inner_text('#modalB'), await v.inner_text('#modalB'))
        check('no page errors for the trainee', not verrs, '; '.join(verrs)); await c2.close()
        app.terminate(); app.wait(); app = start_app()
        await pg.goto(BASE); await pg.wait_for_timeout(1500)
        check('data and the session survive a restart', not pg.url.endswith('/login'), pg.url)
        check('each migration is applied once', [x['n'] for x in db('SELECT COUNT(*) n FROM d1_migrations')] == [len([f for f in os.listdir(f'{ROOT_DIR}/worker/migrations') if f.endswith('.sql')])])
        await b.close()

try: asyncio.run(main())
finally:
    app.terminate(); proxy.terminate(); model.terminate()
print('all passed' if not fails else f'{len(fails)} failed'); sys.exit(1 if fails else 0)
