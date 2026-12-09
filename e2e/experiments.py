"""Every experiment of the library, in a real browser: build it on Board 4, run the simulator, and require the simulated
values to match the theoretical ones within each experiment's tolerance. Also checks the build is valid (survives the
project validator unchanged) and draws without page errors.
usage: python3 e2e/experiments.py <page-url>"""
import asyncio, sys
from playwright.async_api import async_playwright
URL = sys.argv[1]; fails = []
def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f' — {info}' if info else ''))
    if not ok: fails.append(name)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1400, 'height': 900}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(800); await pg.evaluate("closeModal()")
        ids = await pg.evaluate("EXP_LIB.map(e=>e.id)")
        for i in ids:
            info = await pg.evaluate("""(id)=>{expLoad(id);const P=S.P,E=expById(id);
              const same=JSON.stringify(sanitizeProject(JSON.parse(JSON.stringify(P)),'B4').comps)===JSON.stringify(P.comps);
              return {n:P.comps.length,want:E.parts.length,w:P.wires.length,same,board:S.board}}""", i)
            ok_build = info['n'] == info['want'] and info['same'] and info['board'] == 'B4'
            await pg.evaluate("setRun(true)"); await pg.wait_for_timeout(2600)
            r = await pg.evaluate("(id)=>expResults(id).map(x=>({l:x.l.en,th:x.th,sim:x.sim,ok:x.ok}))", i)
            await pg.evaluate("setRun(false)")
            detail = '; '.join(f"{x['l']}: theory {x['th']:.4g} sim {x['sim'] if x['sim'] is None else round(x['sim'], 4)}" for x in r)
            check(f'{i}: builds on Board 4 ({info["n"]} parts, {info["w"]} wires) and matches theory', ok_build and all(x['ok'] for x in r), detail)
        # experiment page: video slot, diagram, wiring table, theory, compare after running
        await pg.evaluate("expLoad('vdiv');setRun(true)"); await pg.wait_for_timeout(1500); await pg.evaluate("expPage('vdiv')")
        txt = await pg.inner_text('#modalB')
        check('experiment page: goal, equipment, components, steps, wiring table, theory, laws, mistakes, questions', all(x in txt for x in ['الهدف', 'الأدوات المطلوبة', 'العناصر المطلوبة', 'خطوات التنفيذ', 'جدول التوصيل', 'النتائج المتوقعة', 'القوانين المستخدمة', 'أخطاء شائعة', 'أسئلة تدريبية']))
        check('experiment page: its lesson video and a circuit diagram', await pg.locator('#modalB video').count() == 1 and await pg.locator('#modalB .schwrap svg').count() == 1)
        await pg.evaluate("expPage('series')")
        check('a topic without a lesson says so plainly (no stand-in video)', 'لا يوجد مقطع فيديو' in await pg.inner_text('#modalB') and await pg.locator('#modalB video').count() == 0)
        await pg.evaluate("expPage('vdiv')")
        await pg.click('#modalB button:has-text("قارن النتائج")'); await pg.wait_for_timeout(300)
        cmp = await pg.inner_text('#expCmp'); check('compare shows theory vs simulation, within tolerance', 'النظرية مقابل المحاكاة' in cmp and '✔' in cmp and '✖' not in cmp, cmp[:120])
        await pg.evaluate("setRun(false);closeModal()")
        # tutorials centre
        n = await pg.evaluate("tutItems().reduce((a,x)=>(a[x.kind]=(a[x.kind]||0)+1,a),{})")
        check('tutorials centre lists site usage, every board, every part and every experiment', n.get('board') == await pg.evaluate('Object.keys(BOARDS).length') and n.get('part') == await pg.evaluate('Object.keys(PARTS).length') and n.get('exp') == len(ids) + await pg.evaluate('D5EXP.length') and n.get('use', 0) >= 10, str(n))
        await pg.evaluate("tutorials('part');tutorials.q='LED';tutorials()"); t2 = await pg.inner_text('#modalB')
        check('tutorials search filters by name', 'LED' in t2 and 'مقاومة كربونية' not in t2)
        await pg.evaluate("tutorials.q='';tutPart('NE555')"); t3 = await pg.inner_text('#modalB')
        check('component tutorial: function, pins, connection, laws, uses, mistakes + type note', all(x in t3 for x in ['الوظيفة', 'الأطراف', 'طريقة التوصيل', 'القوانين', 'الاستخدامات', 'أخطاء شائعة', 'RESET']))
        await pg.evaluate("tutBoard('B4')"); t4 = await pg.inner_text('#modalB')
        check('board tutorial: description, components, examples, wiring mistakes', all(x in t4 for x in ['مكوناته', 'أمثلة تطبيقية', 'أخطاء التوصيل الشائعة']), t4[:80])
        await pg.evaluate("tutUse('parts')"); check('site-usage tutorial opens', 'حذف' in await pg.inner_text('#modalB'))
        await pg.evaluate("closeModal()")
        # AI assistant: direct commands answered locally with a button; deleting commands confirm before acting
        loc = await pg.evaluate("aiLocal('أفرغ البورد')"); check('“أفرغ البورد” is understood without the model', loc is not None and '[[ACTION:clear]]' in loc)
        html = await pg.evaluate("aiFmt('خطوة\\n[[ACTION:clear]]\\n[[ACTION:exp:ohm]]\\n[[ACTION:evil:x]]\\n<img src=x onerror=alert(1)>')")
        check('assistant actions render as buttons; unknown actions and HTML are dropped/escaped', 'aiAction(\'clear\')' in html and 'aiAction(\'exp:ohm\')' in html and 'evil' not in html and '<img' not in html)
        await pg.evaluate("expLoad('ohm');aiAction('clear')"); conf = await pg.inner_text('#modalB')
        check('clear command asks for confirmation before deleting', 'هل أنت متأكد من رغبتك في تفريغ البورد بالكامل' in conf and await pg.evaluate("S.P.comps.length") == 1)
        await pg.evaluate("closeModal()")
        kb = await pg.evaluate("({hint:kbHint({type:'مشكلة في البورد',title:'الليد لا يضيء',desc:'وصلته ولا ينور'}),direct:kbHint({type:'اقتراح تطوير',title:'الليد لا يضيء',desc:''}),ai:knowledgeBase().includes('MAINTENANCE GUIDE')&&knowledgeBase().includes('meter-fuse')})")
        check('maintenance guide: offline tickets get the matching fix, suggestions do not; the AI assistant knows the whole guide', 'مقلوب' in kb['hint'] and kb['direct'] == '' and kb['ai'], str(kb)[:120])
        ctx = await pg.evaluate("circuitContext()"); check('assistant sees section, loaded experiment with theory vs simulation, and doctor findings', 'Loaded experiment: ohm' in ctx and 'Circuit doctor findings' in ctx and 'Open section' in ctx)
        # practical tests: every experiment with variable parts, at both extremes of the variation, still matches its theory
        for i in await pg.evaluate("EXP_LIB.filter(e=>Object.keys(testVariant(e,1)).length).map(e=>e.id)"):
            bad = []
            for fac in [0.68, 1.5]:
                await pg.evaluate("""([id,f])=>{const E=expById(id),v={};for(const [pid,t,p] of E.parts){const k=t==='R'?'R':t==='CC'?'C':null;if(!k)continue;const base=p[k]!=null?p[k]:PARTS[t].p[k];v[pid]={[k]:+e12(base*f).toPrecision(3)}}
                  expLoad(id,v,true);S.P.test={exp:id,seed:1,t0:Date.now(),vals:Object.fromEntries(S.P.comps.map(c=>[c.id,{...c.p}])),ans:{},score:null};setRun(true)}""", [i, fac])
                await pg.wait_for_timeout(2600)
                for _ in range(4):                   # a slow machine may still be settling the operating point: look again before failing
                    miss = await pg.evaluate("""([id,f])=>{const E=expById(id),{P,c}=testCtx(S.P.test),el=S.last.el;return E.expect.filter(x=>{const th=x.v(P,c),s=el[x.el],sim=s?(typeof x.f==='function'?x.f(s,c):s[x.f]):NaN;return !(Math.abs(sim-th)<=x.tol*Math.max(Math.abs(th),1e-9))}).map(x=>f+' '+x.l.en)}""", [i, fac])
                    if not miss: break
                    await pg.wait_for_timeout(1500)
                bad += miss
                await pg.evaluate("setRun(false)")
            check(f'{i}: test variants (all parts ×0.68 and ×1.5, E12) still match theory', not bad, '; '.join(bad))
        # an honest trainee who copies what the meters display must pass, at every variation and with realism on or off
        wrong = []
        for i in await pg.evaluate("EXP_LIB.filter(e=>e.meters).map(e=>e.id)"):
            for fac in [0.68, 0.82, 1.2, 1.5]:
                await pg.evaluate("""([id,f])=>{const E=expById(id),v={};for(const [pid,t,p] of E.parts){const k=t==='R'?'R':t==='CC'?'C':null;if(!k||TEST_FIXED.has(id))continue;const base=p[k]!=null?p[k]:PARTS[t].p[k];v[pid]={[k]:+e12(base*f).toPrecision(3)}}
                  expLoad(id,v,true);S.P.test={exp:id,seed:1,t0:Date.now(),vals:Object.fromEntries(S.P.comps.map(c=>[c.id,{...c.p}])),ans:{},score:null};closeModal();setRun(true)}""", [i, fac])
                await pg.wait_for_timeout(2300)
                for real in [False, True]:
                    wrong += await pg.evaluate("""([id,f,real])=>{REAL.on=real;REAL.flick={};const E=expById(id),{c}=testCtx(S.P.test),el=S.last.el,out=[];
                      E.expect.filter(x=>!x.scope&&!x.calc).forEach(x=>{const sim=typeof x.f==='function'?x.f(el[x.el],c):el[x.el][x.f];
                        for(const M of ['M1','M2','M3']){const t=meterReading(M);if(!(t.u||'').endsWith(x.u)||!/^-?\d/.test(t.v))continue;const pre=parseSI('1'+t.u.slice(0,-x.u.length)),v=parseFloat(t.v)*pre;
                          if(Math.abs(v-sim)>0.1*Math.abs(sim)+pre*1e-3)continue;
                          for(let k=0;k<6;k++){window.__hn=(window.__hn||0)+1;REAL.flick={};const shown=realReading(M,t);const ans=parseFloat(shown.v)*pre;if(!(Math.abs(ans-sim)<=testMeasTol(sim,x.u)))out.push(`${id} ×${f}${real?' realism':''}: ${x.l.en} true ${sim.toPrecision(4)} shown ${shown.v} ${t.u}`)}}});
                      REAL.on=false;return out.slice(0,2)}""", [i, fac, real])
                await pg.evaluate("setRun(false)")
        hn = await pg.evaluate('window.__hn')
        check('an honest reading copied from the meter is accepted in every test variant, realism off and on', hn > 200 and not wrong, f'{hn} readings checked; ' + '; '.join(wrong[:4]))
        await pg.evaluate("expLoad('ohm');setRun(true)"); await pg.wait_for_timeout(2300)
        r = await pg.evaluate("[meterReading('M3').v, meterReading('M3').u]"); await pg.evaluate("setRun(false)")
        check('Ohm\'s law: the current is read on the UT139A mA range to 0.01 mA', r[1] == 'mA' and r[0] == '10.00', str(r))
        await pg.evaluate("testStart('ohm')"); await pg.evaluate("closeModal();testSheet()")
        await pg.fill('#modalB input[data-k=c0]', '2.2×10^-3'); v = await pg.input_value('#modalB input[data-k=c0]')
        check('a test answer keeps only characters that survive saving', v == '2.210-3' and await pg.evaluate("S.P.test.ans.c0") == v, v)
        await pg.evaluate("closeModal()")
        await pg.evaluate("delete S.P.test;saveNow()")
        # practical test flow: own values, grading of calculation and reading, locks while open
        await pg.evaluate("testStart('vdiv')"); await pg.wait_for_timeout(300)
        t = await pg.evaluate("({vals:S.P.test.vals, def:expLayout(expById('vdiv')).comps.map(c=>c.p.R), now:S.P.comps.map(c=>c.p.R), open:testOpen(), fab:getComputedStyle(document.querySelector('#testFab')).display})")
        check('a test builds the experiment with its own E12 values and opens the sheet', t['open'] and 'قيم العناصر في هذا الاختبار' in await pg.inner_text('#modalB') and await pg.evaluate("S.P.comps.filter(c=>c.type==='R').every(c=>Math.abs(e12(c.p.R)-c.p.R)<1e-9)"), str(t['now']))
        await pg.evaluate("closeModal();renderStatus()"); check('the yellow “test sheet” button shows while the test is open', await pg.is_visible('#testFab'))
        await pg.evaluate("aiAsk('ما الجواب؟')"); check('the AI assistant is closed during the test', await pg.evaluate("AI.hist.length") == 0)
        await pg.evaluate("setRun(true)"); await pg.wait_for_timeout(2500)
        await pg.evaluate("testSheet();testSubmit()"); await pg.wait_for_timeout(200)
        await pg.evaluate("""()=>{const T=S.P.test,E=expById(T.exp),{P,c}=testCtx(T),el=S.last.el;E.expect.forEach((x,i)=>{const s=el[x.el],sim=typeof x.f==='function'?x.f(s,c):s[x.f];
          T.ans['c'+i]=String(+x.v(P,c).toPrecision(4));T.ans['m'+i]=String(+(sim*1.01).toPrecision(4))})}""")
        await pg.evaluate("testSubmit()"); await pg.wait_for_timeout(300)
        sc = await pg.evaluate("S.P.test.score"); check('right calculations and readings (reading 1 % off) score 100', sc == 100, str(sc))
        check('the result sheet shows the score and is kept in the browser history', '100 / 100' in await pg.inner_text('#modalB') and await pg.evaluate("store.get('tests',[])[0].score") == 100)
        await pg.evaluate("testStart('vdiv')"); await pg.evaluate("closeModal();setRun(true)"); await pg.wait_for_timeout(2500)
        await pg.evaluate("""()=>{const T=S.P.test,E=expById(T.exp),{P,c}=testCtx(T),el=S.last.el;E.expect.forEach((x,i)=>{const s=el[x.el],sim=typeof x.f==='function'?x.f(s,c):s[x.f];
          T.ans['c'+i]=String(x.v(P,c)*1.1);T.ans['m'+i]=String(sim)})}""")
        await pg.evaluate("testSubmit()"); await pg.wait_for_timeout(300)
        check('wrong calculations (10 % off) with right readings score 50', await pg.evaluate("S.P.test.score") == 50)
        await pg.evaluate("testStart('vdiv')"); await pg.evaluate("closeModal();S.P.comps[0].p.R=12345;sendNet();setRun(true)"); await pg.wait_for_timeout(2500)
        await pg.evaluate("""()=>{const T=S.P.test,E=expById(T.exp),{P,c}=testCtx(T),el=S.last.el;E.expect.forEach((x,i)=>{const s=el[x.el],sim=typeof x.f==='function'?x.f(s,c):s[x.f];
          T.ans['c'+i]=String(x.v(P,c));T.ans['m'+i]=String(sim)})}""")
        await pg.evaluate("testSubmit()"); await pg.wait_for_timeout(300)
        check('changing a part after the test began: readings not counted (50) and the sheet says why', await pg.evaluate("S.P.test.score") == 50 and 'لم تُحتسب القراءات' in await pg.inner_text('#modalB'))
        p2 = await pg.evaluate("sanitizeProject(JSON.parse(JSON.stringify(S.P)),'B4').test.score")
        check('a test survives saving and reloading the project', p2 == 50)
        await pg.evaluate("setRun(false);closeModal()")
        # measurement realism: readings stay inside the published accuracy, flicker, and switch back to exact
        await pg.evaluate("expLoad('ohm');setRun(true)"); await pg.wait_for_timeout(2500)
        exact = await pg.evaluate("meterReading('M1').v")
        await pg.evaluate("realToggle(true)")
        vals = []
        for _ in range(8): vals.append(await pg.evaluate("realReading('M1',meterReading('M1')).v")); await pg.wait_for_timeout(260)
        x = float(exact); lim = 0.005 * abs(x) + 2 * 0.001 + 1e-9
        check('realism: Fluke 117 VDC readings stay within ±(0.5 % + 2 counts) of the true value', all(abs(float(v) - x) <= lim for v in vals), f'true {exact}, shown {sorted(set(vals))}')
        moved = await pg.evaluate("(()=>{const k=REAL.seed;let n=0;for(let i=1;i<=20;i++){REAL.seed=i;REAL.flick={};if(realReading('M1',meterReading('M1')).v!==meterReading('M1').v)n++}REAL.seed=k;return n})()")
        check('realism: over 20 sessions most displays differ from the exact value, as on real meters', moved >= 12, f'{moved}/20')
        tr = await pg.evaluate("(()=>{const a=Float64Array.from({length:500},(_,i)=>Math.sin(i/20)*2);const y=realScope(a,0,{vdiv:1});let e=0;for(let i=0;i<a.length;i++)e=Math.max(e,Math.abs(y[i]-a[i]));return {e, q:y.every(v=>Math.abs(v*25-Math.round(v*25))<1e-9)}})()")
        check('realism: scope trace is 8-bit (25 steps/div) and within ±3 % + noise', tr['q'] and tr['e'] < 0.03 * 2 + 0.08, str(tr))
        await pg.evaluate("realToggle(false)"); await pg.wait_for_timeout(2500); check('realism off: readings are exact again', await pg.evaluate("realReading('M1',meterReading('M1')).v") == exact)
        # report as a PDF file
        await pg.evaluate("report()")
        pdf = await pg.evaluate("(async()=>{const P=new PdfPages(true);await pdfLayout(document.getElementById('report'),P);P.footer('x');const b=await pdfBytes(P.pages);const t=new TextDecoder('latin1').decode(new Uint8Array(await b.arrayBuffer()));return {pages:P.pages.length,head:t.slice(0,8),eof:t.trim().endsWith('%%EOF'),count:(t.match(/\/Type \/Page /g)||[]).length,size:b.size}})()")
        check('report downloads as a real PDF (header, one page object per page, end marker)', pdf['head'] == '%PDF-1.4' and pdf['eof'] and pdf['count'] == pdf['pages'] >= 1 and pdf['size'] > 20000, str(pdf))
        await pg.evaluate("document.getElementById('report').classList.remove('show');setRun(false)")
        # instruments against the manufacturers' published behaviour (readings fed directly to the meter logic)
        ins = await pg.evaluate("""(()=>{const keep={run:S.running,last:S.last,inst:JSON.parse(JSON.stringify(S.P.inst))};
          const feed=(M,o)=>{S.running=true;S.last={obs:{[M+'_V']:o.V,[M+'_I']:o.I,[M+'_O']:o.O}};Object.assign(S.P.inst[M],{red:'x',black:'y'},o.set);return meterReading(M)};
          const sine={mean:0,rms:0.0707,acrms:0.0707,freq:1000};
          const out={mvdc:feed('M1',{V:sine,set:{model:'F117',dial:'MVDC',jack:'V',sel:0}}).v, mvac:feed('M1',{V:sine,set:{model:'F117',dial:'MVDC',jack:'V',sel:1}}),
            a15:feed('M1',{I:{mean:15,rms:15,acrms:0},set:{model:'F117',dial:'ADC',jack:'A',sel:0}}), a25:feed('M1',{I:{mean:25,rms:25,acrms:0},set:{model:'F117',dial:'ADC',jack:'A',sel:0}}).v,
            a3:feed('M1',{I:{mean:3.2,rms:3.2,acrms:0},set:{model:'F117',dial:'ADC',jack:'A',sel:0}}).v,
            ut12mv:feed('M3',{V:{mean:0.01234,rms:0.01234,acrms:0},set:{model:'UT139A',dial:'MV',jack:'V',sel:0}}),
            c9:feed('M3',{V:{mean:9,rms:9,acrms:0},O:{mean:1},set:{model:'UT139A',dial:'OHM',jack:'V',sel:1}}).beep, c30:feed('M3',{V:{mean:30,rms:30,acrms:0},O:{mean:1},set:{model:'UT139A',dial:'OHM',jack:'V',sel:1}}).beep,
            f15:feed('M1',{V:{mean:15,rms:15,acrms:0},O:{mean:1},set:{model:'F117',dial:'CONT',jack:'V',sel:0}}).beep};
          S.running=keep.run;S.last=keep.last;S.P.inst=keep.inst;return out})()""")
        check('Fluke 117: mV position reads DC (≈0 for a sine), the yellow button gives true-rms AC mV', abs(float(ins['mvdc'])) < 0.5 and ins['mvac']['v'] == '70.7' and ins['mvac']['mode'] == 'AC mV', str(ins['mvdc']) + ' / ' + str(ins['mvac']))
        check('Fluke 117 current: 6.000 A range, 10.00 A range shown to 20 A with the 30-second warning, OL above 20 A', ins['a3'] == '3.200' and ins['a15']['v'] == '15.00' and '30' in ins['a15']['mode'] and ins['a25'] == 'OL', str(ins['a3']) + ' ' + str(ins['a15']) + ' ' + str(ins['a25']))
        check('UT139A: 20.00 mV range; buzzer at 10 Ω or less (not at 30 Ω); Fluke buzzer under 20 Ω', ins['ut12mv']['v'] == '12.34' and ins['ut12mv']['u'] == 'mV' and ins['c9'] and not ins['c30'] and ins['f15'], str(ins))
        await pg.evaluate("renderInst()")
        check('Fluke 117 card: yellow mV button, VoltAlert shown as not simulated', await pg.evaluate("(()=>{S.P.inst.M1.model='F117';S.P.inst.M1.dial='MVDC';renderInst();const c=document.querySelector('#cardM1').innerHTML;S.P.inst.M1.dial='OFF';renderInst();return c.includes('ylw')&&c.includes('VoltAlert')})()"))
        await pg.evaluate("expPage('ohm')")
        check('without the lab server, “Explain it to me” is disabled and says why', await pg.locator('#modalB button[disabled]:has-text("غير متاح هنا")').count() == 1)
        await pg.evaluate("closeModal();aiAsk('الليد لا يضيء ولا ينور')")
        check('the assistant panel answers without a server: says it is unavailable and gives the guide\'s fix', 'غير متاح' in await pg.evaluate("AI.hist.at(-1).content") and 'مقلوب' in await pg.evaluate("AI.hist.at(-1).content"))
        check('no “Contributor” text left from the old hosting', 'Contributor' not in await pg.content())
        b2 = await pg.evaluate("(()=>{const B=BOARDS.B2,s=B.sources.filter(x=>['p15','m15','ac2'].includes(x.id));return {tags:s.map(x=>x.tag),name:B.name.en}})()")
        check('Board 2: unreadable ±DC and second AC values are marked unverified; no model number that the photos do not show', b2['tags'] == ['U', 'U', 'U'] and '32100' not in b2['name'], str(b2))
        # found in the trainee's screen recording: the bench showed the old 5 V after building Ohm's law (10 V)
        await pg.evaluate("closeModal();S.P.bench.ps[0].v=5;renderBoard();expLoad('ohm')"); await pg.wait_for_timeout(300)
        shown = await pg.evaluate("document.getElementById('bps0V').textContent")
        lay = await pg.evaluate("(()=>{const cols=S.P.comps.flatMap(c=>c.pins).map(h=>+((/^1-[a-j](\\d+)$/.exec(h)||[])[1]||0)).filter(Boolean);const pr=['M1','M3'].flatMap(M=>[S.P.inst[M].red,S.P.inst[M].black]);return {min:Math.min(...cols),probes:pr}})()")
        check('after “Build on Board 4” the bench shows the experiment\'s own settings at once (10.00 V)', shown.strip() == '10.00 V', shown)
        check('the circuit is placed mid-board and the probes sit next to it, below the part leads', lay['min'] >= 20 and all(not p.startswith('1-a') for p in lay['probes']), str(lay))
        await pg.evaluate("setRun(true)"); await pg.wait_for_timeout(1500); await pg.evaluate("setRun(false)")
        check('stopping the simulation leaves no live current on the bench display', (await pg.evaluate("document.getElementById('bps0A').textContent")).strip() == '0.000 A')
        await pg.evaluate("closeModal();switchBoard('B2');expPage('ohm')")
        sel = await pg.input_value('#expBoard')
        await pg.click('#modalB button:has-text("تركيب على البورد المختار")'); await pg.wait_for_timeout(600)
        st = await pg.evaluate("({b:S.board,exp:S.P.exp,v:S.P.bench.ps[0].v,n:S.P.comps.length})")
        check('an experiment is built on the board the trainee chose (Board 2: bench and meters set, circuit built by hand)', sel == 'B2' and st == {'b': 'B2', 'exp': 'ohm', 'v': 10, 'n': 0}, str(st))
        await pg.evaluate("switchBoard('B4');expLoad('ohm');setRun(true)"); await pg.wait_for_timeout(2500)
        r = await pg.evaluate("[meterReading('M1').v, meterReading('M3').v]"); await pg.evaluate("setRun(false)")
        check('Ohm\'s law in learning mode: the meters read the theory, 10.00 V and 10.00 mA', r == ['10.00', '10.00'], str(r))
        # Board 5 (digital trainer): wire real circuits with patch cords and check the logic
        await pg.evaluate("setRun(false);closeModal();switchBoard('B5')")
        await pg.evaluate("""(pairs)=>{const sid=k=>S.sockets.find(s=>s.key===k).id;let n=0;mutate(P=>{P.mains=true;P.wires=[];pairs.forEach(([a,b])=>P.wires.push({id:'w'+(n++),color:'#f2c200',a:sid(a),b:sid(b),type:'banana',len:'m'}))});}""",
            [['SW0','A20I0'],['SW1','A20I1'],['A20Q','LED0'],['A20N','LED1'],['SW2','X0I0'],['SW3','X0I1'],['X0Q','LED2'],['P5','JR0J'],['P5','JR0K'],['KEY0','JR0C'],['JR0Q','LED3'],
             ['SW4','ADX1'],['SW5','ADY1'],['ADS1','LED4'],['ADS2','LED5'],['CLK0','BCC'],['BCQ0','SG0A'],['BCQ1','SG0B'],['BCQ2','SG0C'],['BCQ3','SG0D'],['KEY1','MOA'],['MOQ','LED6']])
        await pg.evaluate("d5Set('clk',20);d5Set('mono',2);setRun(true)")
        async def leds(): await pg.wait_for_timeout(700); return await pg.evaluate("[0,1,2,3,4,5,6].map(i=>{const o=S.last&&S.last.obs['D5L'+i];return o?+(o.mean>2.5):'-'}).join('')")
        seq = [await leds()]
        for act in ["d5Toggle(0)", "d5Toggle(1)", "d5Toggle(2)"]: await pg.evaluate(act); seq.append(await leds())
        for _ in range(2):
            await pg.evaluate("d5Key(0,1)"); await pg.wait_for_timeout(300); await pg.evaluate("d5Key(0,0)"); seq.append(await leds())
        await pg.evaluate("d5Toggle(4);d5Toggle(5)"); seq.append(await leds())
        await pg.evaluate("d5Key(1,1)"); await pg.wait_for_timeout(250); await pg.evaluate("d5Key(1,0)"); seq.append(await leds()); await pg.wait_for_timeout(2600); seq.append(await leds())
        check('Board 5: AND/NAND and XOR follow their truth tables', seq[0][:3] == '010' and seq[1][:3] == '010' and seq[2][:3] == '100' and seq[3][:3] == '101', ' '.join(seq))
        check('Board 5: the JK flip-flop (J=K=1) toggles on each pulse-key press', seq[4][3] == '1' and seq[5][3] == '0', ' '.join(seq))
        check('Board 5: the adder gives 2+2 = 4 (S1 = 0, S2 = 1)', seq[6][4:6] == '01', seq[6])
        check('Board 5: the monoflop output lasts its set time, then drops', seq[7][6] == '1' and seq[8][6] == '0', ' '.join(seq))
        ds = []
        for _ in range(6): ds.append(await pg.evaluate("document.getElementById('d5seg0').textContent")); await pg.wait_for_timeout(130)   # 20 Hz: 130 ms is not a whole decade
        check('Board 5: the BCD counter, clocked by the generator, counts on the 7-segment display', len(set(ds)) >= 3 and all(len(d) == 1 and d in '0123456789' for d in ds), '→'.join(ds))
        await pg.evaluate("setRun(false);switchBoard('B4')")
        await pg.evaluate("expPage('ohm')"); await pg.wait_for_timeout(1500)
        vid = await pg.evaluate("[...document.querySelectorAll('#modalB video')].map(v=>{const t=v.querySelector('track');return [v.readyState>0, v.duration>40, !!t&&t.getAttribute('src').startsWith('data:text/vtt'), t&&t.track.cues?t.track.cues.length:0]})")
        check('Ohm\'s law page plays its two lessons with Arabic captions, even from a local file', len(vid) == 2 and all(v[0] and v[1] and v[2] and v[3] > 0 for v in vid), str(vid))
        await pg.evaluate("closeModal()")
        check('no page errors', not errs, '; '.join(errs)[:300])
        await b.close()
    sys.exit(1 if fails else 0)
asyncio.run(main())
