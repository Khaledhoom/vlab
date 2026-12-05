import re
t=open('template.html').read()
eng=open('engine.js').read().replace("if (typeof module !== 'undefined') module.exports = { Sim, waveVal, sigStats, sigFreq, VT };","")
app='\n'.join(open(f).read() for f in ['boards.js','bench.js','parts.js','info.js','meters.js','draw.js','instr.js','analysis.js','schem.js','spice.js','scope.js','guide.js','doctor.js','app.js','services.js'])
t=t.replace('/*ENGINE*/',eng).replace('/*WORKER*/',open('worker.js').read()).replace('/*APP*/',app)
import os, base64
t=t.replace('__LOGO__','data:image/png;base64,'+base64.b64encode(open('assets/tvtc_logo.png','rb').read()).decode())   # official TVTC logo as supplied (margins cropped only)
api=os.environ.get('VLAB_API','').strip()          # the website's backend address (GitHub repository variable in CI)
if api and api!='self':
    assert re.match(r'^(https://[\w.-]+|http://(localhost|127\.0\.0\.1))(:\d+)?(/[\w./-]*)?$', api), 'VLAB_API must be an https address or self'
import subprocess, datetime
sha=(os.environ.get('GITHUB_SHA','')[:7] or subprocess.run(['git','rev-parse','--short','HEAD'],capture_output=True,text=True).stdout.strip() or 'local')
t=t.replace('<head>','<head>\n<meta name="vlab-build" content="%s %s">' % (sha, datetime.date.today().isoformat()),1)   # shown in About and in bug reports
if api:
    t=t.replace('<head>','<head>\n<meta name="vlab-api" content="%s">' % api,1)
os.makedirs('dist',exist_ok=True);open('dist/index.html','w').write(t);print(len(t))
