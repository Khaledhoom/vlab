"""End-to-end checks of the built pages in a real browser (used by CI and locally).
1) lab mode: place parts on Board 4, power them, read the Fluke 117, check KCL-consistent LED current, clear/reset board;
2) website mode (the real Worker + D1 schema, e2e/local_api.mjs): the lab is unreachable before signing in; an owner
   signs in and creates a trainee account (user name + generated password shown once); the trainee signs in with the
   user name, must choose an own password and accept the terms, uses the lab, sends a ticket, keeps a project on the
   server, adds an e-mail later and confirms it; the owner answers, suspends/re-activates, issues a temporary password,
   edits content; recovery by the confirmed e-mail; sign-out.
usage: python3 e2e/smoke.py <page-url>            (lab checks on a plain page)
       python3 e2e/smoke.py <site-root> api       (site served by e2e/local_api.mjs)"""
import asyncio, json, re, sys, urllib.request
from playwright.async_api import async_playwright

URL = sys.argv[1]; WITH_API = 'api' in sys.argv[2:]; ROOT = URL.rstrip('/') + '/'
PW, PW2, PWO, MAIL = 'Trainee-pass-2026', 'Trainee-new-2027', 'Owner-pass-2026x', '441000001@tvtc.edu.sa'
fails = []
def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f' — {info}' if info else ''))
    if not ok: fails.append(name)
def mail_link(to, pattern):
    box = json.loads(urllib.request.urlopen(ROOT + '__test/outbox').read())
    found = [m.group(1) for x in box if to in x['to'] for m in [re.search(pattern, x['text'])] if m]
    return found[-1] if found else None
async def msg(pg): await pg.wait_for_timeout(500); return (await pg.inner_text('#msg')).strip()
async def login(pg, user, pw):
    await pg.goto(ROOT + 'login'); await pg.fill('#username', user); await pg.fill('#password', pw); await pg.click('#f button.pri'); await pg.wait_for_timeout(900)
async def new_password(pg, pw, terms=True, current=None):   # the forced change at first sign-in
    if current and await pg.locator('#current').count(): await pg.fill('#current', current)
    await pg.fill('#password', pw); await pg.fill('#confirm', pw)
    if terms and await pg.locator('#terms').count(): await pg.check('#terms')
    await pg.click('#f button.pri'); await pg.wait_for_timeout(1000)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 1400, 'height': 900}); pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        if WITH_API:
            await pg.goto(ROOT); check('the lab is unreachable before signing in (sent to /login)', pg.url.endswith('/login'), pg.url)
            body = await pg.inner_text('body')
            check('login page: logo, user name, password, recovery link, sign-up request link (open by default), copyright', await pg.locator('img.vel').count() == 1 and await pg.locator('img[alt=TVTC]').count() == 0 and await pg.locator('#username').count() == 1 and await pg.locator('[data-mode=forgot]').count() == 1 and await pg.locator('[data-mode=register]').count() == 0 and await pg.locator('[data-mode=signup]').count() == 1 and 'Copyright © VEL 2026' in body)
            await pg.fill('#password', 'abc'); await pg.click('.eye'); check('show/hide password works', await pg.get_attribute('#password', 'type') == 'text')
            await pg.click('#lang'); check('language switches to English', 'Sign in' in await pg.inner_text('#title')); await pg.click('#lang')
            o = await (await b.new_context(viewport={'width': 1400, 'height': 900})).new_page(); o.on('pageerror', lambda e: errs.append('owner: ' + str(e)))
            o.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
            await login(o, 'rakan', PWO); check('owner signs in with the user name', o.url == ROOT, o.url)
            await o.goto(ROOT + 'owner'); await o.wait_for_timeout(1000); await o.click('[data-tab=users]'); await o.wait_for_timeout(700)
            await o.fill('#an', 'E2E Trainee'); await o.fill('#au', 'student1'); await o.click('[data-act=uadd]'); await o.wait_for_timeout(1200)
            temp = (await o.inner_text('#newpw code')).strip()
            check('owner creates an account; the generated password is shown once', re.fullmatch(r'[A-Za-z2-9]{4}-[A-Za-z2-9]{4}-[A-Za-z2-9]{4}', temp) is not None and 'student1' in await o.inner_text('#view'), temp)
            await login(pg, 'student1', 'Wrong-pass-2026'); check('wrong password: clear generic error', 'غير صحيحة' in await msg(pg))
            await login(pg, 'student1', temp); check('first sign-in asks for an own password', 'اختر كلمة مرورك' in await pg.inner_text('#title'))
            await pg.goto(ROOT); check('the lab stays closed until the password is changed', '/login?change=1' in pg.url, pg.url)
            await new_password(pg, PW, terms=False, current=temp); check('the terms must be accepted', 'الموافقة' in await msg(pg), await msg(pg))
            await new_password(pg, PW, current=temp); check('after choosing a password the lab opens', pg.url == ROOT and await pg.locator('#runBtn').count() == 1, pg.url)
        else:
            await pg.goto(URL)
        await pg.wait_for_timeout(800); await pg.evaluate("closeModal()")
        r = await pg.evaluate("""(async()=>{switchBoard('B4');S.P=emptyProject('B4');
          startPlace('R');['1-c10','1-c14'].forEach(placePin);S.P.comps.at(-1).p.R=1000;
          startPlace('LED');['1-c18','1-c22'].forEach(placePin);
          S.P.wires.push({id:'w1',color:'#d32f2f',a:'bP1p',b:'pV1',type:'banana'},{id:'w2',color:'#1b1b1b',a:'bP1m',b:'pGNDP',type:'banana'},
            {id:'w3',color:'#d32f2f',a:'pV1',b:'1TP3',type:'banana'},{id:'w4',color:'#1b1b1b',a:'pGNDP',b:'1TN3',type:'banana'},
            {id:'w5',color:'#d32f2f',a:'1TP9',b:'1-a10',type:'jumper'},{id:'w6',color:'#f07c00',a:'1-e14',b:'1-e18',type:'jumper'},{id:'w7',color:'#1b1b1b',a:'1-a22',b:'1TN20',type:'jumper'});
          S.P.bench.ps[0]={...S.P.bench.ps[0],on:true,v:9,i:0.1};
          const m=S.P.inst.M1;m.dial='VDC';m.jack='V';m.red='1-b18';m.black='1-b22';
          renderAll();renderBoard();renderInst();setRun(true);await new Promise(r=>setTimeout(r,1800));
          return {led:S.last.el[S.P.comps[1].id].Imean,r:S.last.el[S.P.comps[0].id].Imean,meter:document.querySelector('#M1val').textContent}})()""")
        check('LED current ≈ (9 − Vf)/1k', 6.5e-3 < r['led'] < 7.6e-3, f"{r['led']*1e3:.3f} mA")
        check('KCL: resistor current = LED current', abs(r['led'] - r['r']) < 1e-6)
        check('Fluke 117 shows the LED voltage', r['meter'].strip().startswith('1.8') or r['meter'].strip().startswith('1.9'), r['meter'])
        await pg.evaluate("setRun(false)")
        c = await pg.evaluate("""(()=>{const other=JSON.stringify(loadProject('B1',S.names.B1||'Project 1')),M=S.P.inst.M1,dial=M.dial,psv=S.P.bench.ps[0].v,nh=store.get(`B4:h:${S.names.B4}`,[]).length;
          clearBoard();const shown=document.querySelector('#modal').innerText;closeModal();doBoardAction('clear');
          const P=S.P,cl={comps:P.comps.length,wires:P.wires.length,probe:P.inst.M1.red,dialKept:P.inst.M1.dial===dial,psKept:P.bench.ps[0].v===psv,
            other:JSON.stringify(loadProject('B1',S.names.B1||'Project 1'))===other,version:store.get(`B4:h:${S.names.B4}`,[]).length>nh};
          undo();const back=S.P.comps.length;doBoardAction('reset');const rs={comps:S.P.comps.length,ps:S.P.bench.ps[0].on,dialDefault:S.P.inst.M1.dial===defaultInst().M1.dial};undo();
          return {...cl,shown,back,rs,back2:S.P.comps.length}})()""")
        check('clear: confirmation uses the required wording and lists counts', 'هل أنت متأكد من رغبتك في تفريغ البورد بالكامل' in c['shown'] and 'تأكيد تفريغ البورد' in c['shown'] and 'إلغاء' in c['shown'], c['shown'][:80])
        check('clear removes parts, wires and probe leads', c['comps'] == 0 and c['wires'] == 0 and c['probe'] is None, str({k: c[k] for k in ('comps', 'wires', 'probe')}))
        check('clear keeps meter and bench settings', c['dialKept'] and c['psKept'])
        check('clear leaves other boards untouched and saves a version first', c['other'] and c['version'])
        check('clear can be undone in one step', c['back'] == 2)
        check('reset returns parts, power and instruments to defaults; undoable', c['rs']['comps'] == 0 and not c['rs']['ps'] and c['rs']['dialDefault'] and c['back2'] == 2, str(c['rs']))
        if WITH_API:
            await pg.wait_for_timeout(500)
            check('lab knows the signed-in trainee; account button shown; no staff rights', await pg.evaluate("CAP.api && CAP.me.username==='student1' && !CAP.admin && !CAP.owner") and await pg.is_visible('#acctBtn'))
            await pg.evaluate("support()"); await pg.wait_for_timeout(200)
            check('support window has no sideways overflow (RTL)', await pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
            check('ticket form shows the account, read-only; no supervisor button', 'student1' in await pg.input_value('#tkF [name=email]') and await pg.get_attribute('#tkF [name=email]', 'readonly') is not None and await pg.locator('#modal button[onclick="adminPanel()"]').count() == 0)
            for n, v in [('name', 'E2E Trainee'), ('title', 'E2E ticket'), ('desc', 'created by the smoke test')]: await pg.fill(f'#tkF [name={n}]', v)
            await pg.click('#tkF button[type=submit]'); await pg.wait_for_timeout(800)
            out = await pg.inner_text('#tkOut'); check('ticket submitted with a number', 'VL-' in out, out.strip()[:80])
            await pg.evaluate("lastTicketAt=0")
            for n, v in [('name', 'E2E Trainee'), ('title', 'الملتيميتر لا يقرأ'), ('desc', 'الجهاز يعطي صفر دائمًا')]: await pg.fill(f'#tkF [name={n}]', v)
            await pg.click('#tkF button[type=submit]'); await pg.wait_for_timeout(900)
            out = await pg.inner_text('#tkOut')
            check('a common problem gets the maintenance guide\'s answer at once', 'رد آلي' in out and 'أدر القرص' in out and await pg.locator('#tkOut .tkask button').count() >= 2, out[:120])
            await pg.click('#tkOut .tkask button:has-text("لم تُحل")'); await pg.fill('#tkOut .tkask textarea', 'جرّبت كل الخطوات'); await pg.click('#tkOut .tkask button:has-text("إرسال للإدارة")'); await pg.wait_for_timeout(800)
            check('“not solved” sends it to the admins with the trainee\'s note', 'حُوّلت التذكرة إلى الإدارة' in await pg.inner_text('#tkOut'))
            n = await pg.evaluate("(async()=>{closeModal();saveNow();await pushProjects();const r=await fetch('/api/projects');return (await r.json()).items.length})()")
            check('the project is kept on the server for the account', n >= 1, str(n))
            await pg.evaluate("testStart('vdiv');closeModal();setRun(true)"); await pg.wait_for_timeout(2500)
            await pg.evaluate("""()=>{const T=S.P.test,E=expById(T.exp),{P,c}=testCtx(T),el=S.last.el;E.expect.forEach((x,i)=>{const s=el[x.el];T.ans['c'+i]=String(x.v(P,c));T.ans['m'+i]=String(typeof x.f==='function'?x.f(s,c):s[x.f])})}""")
            await pg.evaluate("testSubmit()"); await pg.wait_for_timeout(1000)
            check('a practical test is graded and saved to the account', await pg.evaluate("S.P.test.score===100&&S.P.test.saved===true") and 'حُفظت في حسابك' in await pg.inner_text('#modalB'))
            await pg.evaluate("setRun(false);closeModal()")
            await pg.evaluate("faultStart({exp:'fusedLed',board:'B4',kind:'blown_fuse',seed:4})"); await pg.reload(); await pg.wait_for_timeout(1500); await pg.evaluate("closeModal()")
            r = await pg.evaluate("[!!faultActive(), JSON.stringify(localStorage).includes('blown_fuse'), JSON.stringify(S.P).includes('blown_fuse')]")
            check('fault challenge: kept by the server over a reload, never in the project or this browser', r == [True, False, False], str(r))
            await pg.evaluate("faultSheet()"); await pg.select_option('#flTarget', 'F1'); await pg.select_option('#flGuess', 'blown_fuse'); await pg.click('#modal button.on'); await pg.wait_for_timeout(900)
            check('fault challenge: graded by the server', await pg.evaluate("FAULT.cur.result && FAULT.cur.result.score===70") and '70 / 100' in await pg.inner_text('#modal'), await pg.inner_text('#modal'))
            await pg.evaluate("setRun(false);closeModal()")
            await pg.evaluate("account()"); await pg.fill('#modal input[name=email]', MAIL); await pg.click('#modal form.row button'); await pg.wait_for_timeout(800)
            await pg.goto(ROOT + 'verify?token=' + mail_link(MAIL, r'verify\?token=([0-9a-f]{64})')); await pg.wait_for_timeout(800)
            check('an e-mail added later is confirmed by its link (message shown in the lab)', pg.url == ROOT and 'تم تأكيد بريدك' in await pg.inner_text('body'), pg.url)
            r = await pg.goto(ROOT + 'owner'); check('a trainee cannot open the owners\' dashboard', r.status == 404)
            await o.goto(ROOT); await o.wait_for_timeout(1200); await o.evaluate("closeModal();adminPanel()"); await o.wait_for_timeout(800)
            check('owner sees the trainee\'s ticket', 'E2E ticket' in await o.inner_text('#modal'))
            check('the escalated ticket is waiting for the staff with the note', 'جرّبت كل الخطوات' in await o.inner_text('#modal'))
            await o.evaluate("testResults()"); await o.wait_for_timeout(800)
            check('staff see the trainee\'s practical-test result', 'student1' in await o.inner_text('#modal') and '100' in await o.inner_text('#modal'))
            await o.evaluate("faultResults()"); await o.wait_for_timeout(800); m = await o.inner_text('#modal')
            check('staff see the trainee\'s fault-challenge result', 'student1' in m and '70' in m, m[:200])
            await o.evaluate("closeModal();adminPanel()"); await o.wait_for_timeout(800)
            await o.select_option('#st_api_0', 'solved'); await o.fill('#rp_api_0', 'Fixed — thanks'); await o.click('#modal .tk button.on'); await o.wait_for_timeout(800)
            await o.goto(ROOT + 'owner'); await o.wait_for_timeout(1200)
            check('dashboard overview: connected now / limit, accounts, system status', 'متصلون الآن' in await o.inner_text('#view') and 'قاعدة البيانات' in await o.inner_text('#view'))
            await o.click('[data-tab=users]'); await o.wait_for_timeout(800); v = await o.inner_text('#view')
            check('users list: user name, confirmed e-mail; owners protected', 'student1' in v and MAIL in v and 'مؤكَّد' in v and 'محمي' in v)
            await o.click('[data-act=status][data-v=suspended]'); await o.wait_for_timeout(900)
            await pg.goto(ROOT); check('suspending ends the trainee\'s session', pg.url.endswith('/login'), pg.url)
            await login(pg, 'student1', PW); check('a suspended account cannot sign in', 'موقوف' in await msg(pg))
            await o.click('[data-tab=users]'); await o.wait_for_timeout(600); await o.click('[data-act=status][data-v=active]'); await o.wait_for_timeout(900)
            await login(pg, MAIL, PW); check('sign-in with the confirmed e-mail works too', pg.url == ROOT, pg.url)
            await pg.evaluate("closeModal();pollMyTickets()"); await pg.wait_for_timeout(800)
            mine = await pg.evaluate("myTickets.map(t=>[t.status,(t.replies||[]).map(r=>r.text).join()])")
            check('the trainee sees the status and the reply', any(x[0] == 'solved' and 'Fixed' in x[1] for x in mine), str(mine)[:200])
            await o.click('[data-tab=users]'); await o.wait_for_timeout(600); await o.click('[data-act=upw]'); await o.wait_for_timeout(1000)
            temp2 = (await o.inner_text('#newpw code')).strip()
            await pg.goto(ROOT); check('a temporary password from the admins ends the trainee\'s session', pg.url.endswith('/login'), pg.url)
            await login(pg, 'student1', temp2); await new_password(pg, PW2); check('the trainee replaces the temporary password and is back in', pg.url == ROOT, pg.url)
            await o.goto(ROOT); await o.wait_for_timeout(1200); await o.evaluate("closeModal()")
            ok = await o.evaluate("""(async()=>[await contentPut('videos',{'exp:ohm':{url:'https://media.lab.test/ohm.mp4',source:'تسجيل أصلي للمالكين'}}),
              await contentPut('hidden_parts',['IGBT']), await contentPut('announcement',{on:true,text:'اختبار عملي يوم الأحد'})])()""")
            check('owner edits content in the lab (video, hidden part, announcement)', ok == [True, True, True])
            await pg.goto(ROOT); await pg.wait_for_timeout(1500); await pg.evaluate("closeModal()")
            seen = await pg.evaluate("({v:CONTENT.videos['exp:ohm']&&CONTENT.videos['exp:ohm'].url, igbt:tutItems().some(x=>x.key==='part:IGBT'), ann:document.querySelector('#annc').textContent, owner:CAP.owner})")
            check('trainee sees the owner\'s video, the hidden part is gone, the announcement shows; no owner tools', seen['v'] == 'https://media.lab.test/ohm.mp4' and not seen['igbt'] and 'اختبار عملي' in seen['ann'] and not seen['owner'], str(seen))
            await pg.evaluate("expPage('ohm')"); check('the experiment page plays the attached video', await pg.locator('#modalB video').count() == 1 and await pg.locator('#modalB details.owned').count() == 0)
            await pg.evaluate("signOut(false)"); await pg.wait_for_timeout(1000); check('sign-out returns to the login page', pg.url.endswith('/login'), pg.url)
            await pg.click('[data-mode=forgot]'); await pg.fill('#username', 'student1'); await pg.click('#f button.pri')
            check('recovery answers without revealing the account', 'إذا كان للحساب بريد مؤكَّد' in await msg(pg))
            await pg.goto(ROOT + 'login?reset=' + mail_link(MAIL, r'reset=([0-9a-f]{64})')); await pg.fill('#password', PW); await pg.fill('#confirm', PW); await pg.click('#f button.pri')
            check('recovery by the confirmed e-mail sets a new password', 'تم تعيين كلمة المرور' in await msg(pg), await msg(pg))
            await login(pg, 'student1', PW); check('signing in with the recovered password works', pg.url == ROOT, pg.url)
            await o.goto(ROOT + 'owner#audit'); await o.wait_for_timeout(1000)
            av = await o.inner_text('#view'); check('audit log intact and records the actions by user name', 'سلسلة التحقق سليمة' in av and 'user_add' in av and 'password_reset_admin' in av and 'rakan' in av)
            await o.click('[data-tab=logins]'); await o.wait_for_timeout(600); check('sign-in log lists failures', 'فشل' in await o.inner_text('#view'))
            await pg.evaluate("signOut(false)"); await pg.wait_for_timeout(900); await pg.goto(ROOT); check('after sign-out the lab is closed again', pg.url.endswith('/login'))
        check('no page errors', not errs, '; '.join(errs)[:300])
        await b.close()
    sys.exit(1 if fails else 0)
asyncio.run(main())
