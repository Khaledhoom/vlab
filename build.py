# Builds dist/: index.html (the lab, one self-contained page) and, for the website, login.html, owner.html, terms.html.
# VLAB_API=self builds the lab for the project's own website (accounts + backend on the same origin).
import base64, datetime, glob, json, os, re, shutil, subprocess

logo = 'data:image/png;base64,' + base64.b64encode(open('assets/tvtc_logo.png', 'rb').read()).decode()   # official TVTC logo as supplied (margins cropped only)
sha = os.environ.get('GITHUB_SHA', '')[:7] or subprocess.run(['git', 'rev-parse', '--short', 'HEAD'], capture_output=True, text=True).stdout.strip() or 'local'
day = datetime.date.today().isoformat()
api = os.environ.get('VLAB_API', '').strip()               # the website's backend address
if api and api != 'self':
    assert re.match(r'^(https://[\w.-]+|http://(localhost|127\.0\.0\.1))(:\d+)?(/[\w./-]*)?$', api), 'VLAB_API must be an https address or self'

t = open('template.html').read()
eng = re.sub(r"^if \(typeof module !== 'undefined'\) module\.exports = .*$", '', open('engine.js').read(), flags=re.M)   # node-only export
app = '\n'.join(open(f).read() for f in ['boards.js', 'board5.js', 'bench.js', 'parts.js', 'info.js', 'meters.js', 'draw.js', 'instr.js', 'analysis.js', 'schem.js', 'spice.js', 'scope.js', 'guide.js', 'experiments.js', 'd5exp.js', 'expcheck.js', 'tests.js', 'tutorials.js', 'doctor.js', 'pdf.js', 'app.js', 'view3d.js', 'realism.js', 'services.js'])
app += '\n' + re.sub(r'^export ', '', open('worker/src/kb.js').read(), flags=re.M)        # the maintenance guide, shared with the server
vtt = {os.path.basename(f)[:-4]: open(f, encoding='utf-8').read() for f in sorted(glob.glob('site/videos/*.vtt')) + sorted(glob.glob('site/videos_voice/*.vtt'))}   # a re-voiced lesson (tools/video/revoice.py) wins
app += '\nconst LAB_VTT = ' + json.dumps(vtt, ensure_ascii=False) + ';'   # lesson captions inside the page: they load even from a local file
t = t.replace('/*ENGINE*/', eng).replace('/*WORKER*/', open('worker.js').read()).replace('/*APP*/', app).replace('__LOGO__', logo)
t = t.replace('<head>', '<head>\n<meta name="vlab-build" content="%s %s">' % (sha, day), 1)   # shown in About and in error reports
if api:
    t = t.replace('<head>', '<head>\n<meta name="vlab-api" content="%s">' % api, 1)
os.makedirs('dist', exist_ok=True)
open('dist/index.html', 'w').write(t)

common = open('site/common.css').read()
for page in ['login', 'owner', 'terms']:
    h = open(f'site/{page}.html').read().replace('/*COMMON*/', common).replace('__LOGO__', logo).replace('__BUILD__', sha).replace('__DATE__', day)
    assert '__' not in re.sub(r'data:image[^"]+', '', h).replace('__proto__', ''), f'unfilled placeholder in {page}.html'
    open(f'dist/{page}.html', 'w').write(h)
shutil.rmtree('dist/vendor', ignore_errors=True); shutil.copytree('vendor', 'dist/vendor', ignore=shutil.ignore_patterns('*.LICENSE'))   # three.js for the 3D view, loaded on demand
shutil.rmtree('dist/videos', ignore_errors=True)   # nothing stale left from an earlier build
shutil.copytree('site/videos', 'dist/videos', ignore=shutil.ignore_patterns('*.vtt'))   # the lessons, served next to the lab
for f in glob.glob('site/videos_voice/*.mp4'): shutil.copy(f, 'dist/videos/')   # re-voiced lessons, made on the server and kept out of git
print(len(t))
