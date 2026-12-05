"""End-to-end checks of the built pages in a real browser (used by CI and locally).
1) lab mode: place parts on Board 4, power them, read the Fluke 117, check KCL-consistent LED current, clear/reset board;
2) website mode (the real Worker + D1 schema, e2e/local_api.mjs): the lab is unreachable before signing in; sign-up with
   the college e-mail policy, verification link, sign-in errors, lab use, ticket, project kept on the server; an owner sets
   a password by the recovery link, answers the ticket, opens the owners' dashboard, suspends and re-activates the
   trainee; the trainee sees the reply; sign-out.
usage: python3 e2e/smoke.py <page-url>            (lab checks on a plain page)
       python3 e2e/smoke.py <site-root> api       (site served by e2e/local_api.mjs)"""
import asyncio, json, re, sys, urllib.request
from playwright.async_api import async_playwright

URL = sys.argv[1]; WITH_API = 'api' in sys.argv[2:]; ROOT = URL.rstrip('/') + '/'
T1, OWNER, PW, PWO = '441000001@tvtc.edu.sa', '446223482@tvtc.edu.sa', 'Trainee-pass-2026', 'Owner-pass-2026x'
fails = []
def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f' — {info}' if info else ''))
    if not ok: fails.append(name)
def mail_link(to, pattern):
    box = json.loads(urllib.request.urlopen(ROOT + '__test/outbox').read())
    found = [m.group(1) for x in box if to in x['to'] for m in [re.search(pattern, x['text'])] if m]
    return found[-1] if found else None
async def msg(pg): await pg.wait_for_timeout(500); return (await pg.inner_text('#msg')).strip()
async def login(pg, email, pw):
    await pg.goto(ROOT + 'login'); await pg.fill('#email', email); await pg.fill('#password', pw); await pg.click('#f button.pri'); await pg.wait_for_timeout(900)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 1400, 'height': 900}); pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        if WITH_API:
            await pg.goto(ROOT); check('the lab is unreachable before signing in (sent to /login)', pg.url.endswith('/login'), pg.url)
            check('login page: logo, e-mail, password, links, copyright', await pg.locator('.logo img').count() == 1 and await pg.locator('#email').count() == 1 and await pg.locator('[data-mode=register]').count() == 1 and await pg.locator('[data-mode=forgot]').count() == 1 and 'Copyright © RAKAN 2026' in await pg.inner_text('body'))
            await pg.fill('#password', 'abc'); await pg.click('.eye'); check('show/hide password works', await pg.get_attribute('#password', 'type') == 'text')
            await pg.click('#lang'); check('language switches to English', 'Sign in' in await pg.inner_text('#title')); await pg.click('#lang')
            await pg.click('[data-mode=register]')
            check('sign-up page has no sideways overflow (RTL)', await pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), str(await pg.evaluate('document.documentElement.scrollWidth')))
            for n, v in [('name', 'E2E Trainee'), ('email', 'ahmed@gmail.com'), ('password', PW), ('confirm', PW)]: await pg.fill(f'#{n}', v)
            await pg.check('#terms'); await pg.click('#f button.pri'); check('sign-up refuses a non-college e-mail with an explanation', 'tvtc.edu.sa' in await msg(pg), await msg(pg))
            await pg.fill('#email', T1); await pg.fill('#confirm', 'Other-pass-2026'); await pg.click('#f button.pri'); check('sign-up checks the confirmation', 'لا يطابق' in await msg(pg))
            await pg.fill('#confirm', PW); await pg.click('#f button.pri'); check('sign-up sends the activation link', 'أرسلنا رابط التفعيل' in await msg(pg), await msg(pg))
            await login(pg, T1, PW); check('sign-in before activation is refused with the reason', 'غير مفعّل' in await msg(pg), await msg(pg))
            await pg.goto(ROOT + 'verify?token=' + mail_link(T1, r'verify\?token=([0-9a-f]{64})')); check('activation link activates the account', 'تم تفعيل حسابك' in await msg(pg), await msg(pg))
            await login(pg, T1, 'Wrong-pass-2026'); check('wrong password: clear generic error', 'غير صحيحة' in await msg(pg))
            await login(pg, T1, PW); check('correct password opens the lab', pg.url == ROOT and await pg.locator('#runBtn').count() == 1, pg.url)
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
            check('lab knows the signed-in trainee; account button shown; no staff rights', await pg.evaluate("CAP.api && CAP.me.email===%r && !CAP.admin && !CAP.owner" % T1) and await pg.is_visible('#acctBtn'))
            await pg.evaluate("support()"); await pg.wait_for_timeout(200)
            check('support window has no sideways overflow (RTL)', await pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
            check('ticket form: e-mail is the account, read-only; no supervisor button', await pg.input_value('#tkF [name=email]') == T1 and await pg.get_attribute('#tkF [name=email]', 'readonly') is not None and await pg.locator('#modal button[onclick="adminPanel()"]').count() == 0)
            for n, v in [('name', 'E2E Trainee'), ('title', 'E2E ticket'), ('desc', 'created by the smoke test')]: await pg.fill(f'#tkF [name={n}]', v)
            await pg.click('#tkF button[type=submit]'); await pg.wait_for_timeout(800)
            out = await pg.inner_text('#tkOut'); check('ticket submitted with a number', 'VL-' in out, out.strip()[:80])
            n = await pg.evaluate("(async()=>{closeModal();saveNow();await pushProjects();const r=await fetch('/api/projects');return (await r.json()).items.length})()")
            check('the project is kept on the server for the account', n >= 1, str(n))
            r = await pg.goto(ROOT + 'owner'); check('a trainee cannot open the owners\' dashboard', r.status == 404)
            o = await (await b.new_context(viewport={'width': 1400, 'height': 900})).new_page(); o.on('pageerror', lambda e: errs.append('owner: ' + str(e)))
            o.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
            await o.goto(ROOT + 'login'); await o.click('[data-mode=forgot]'); await o.fill('#email', OWNER); await o.click('#f button.pri')
            check('recovery answers without revealing the account', 'إذا كان البريد مسجلًا' in await msg(o))
            await o.goto(ROOT + 'login?reset=' + mail_link(OWNER, r'reset=([0-9a-f]{64})'))
            await o.fill('#password', PWO); await o.fill('#confirm', PWO); await o.click('#f button.pri'); check('owner sets the password from the one-time link', 'تم تعيين كلمة المرور' in await msg(o), await msg(o))
            await login(o, OWNER, PWO); await o.wait_for_timeout(800)
            check('owner signs in; lab grants owner rights', await o.evaluate("CAP.owner && CAP.admin"))
            await o.evaluate("closeModal();adminPanel()"); await o.wait_for_timeout(800)
            check('owner sees the trainee\'s ticket', 'E2E ticket' in await o.inner_text('#modal'))
            await o.select_option('#st_api_0', 'solved'); await o.fill('#rp_api_0', 'Fixed — thanks'); await o.click('#modal .tk button.on'); await o.wait_for_timeout(800)
            await o.goto(ROOT + 'owner'); await o.wait_for_timeout(1200)
            check('owners\' dashboard: overview with accounts and system status', 'الحسابات' in await o.inner_text('#view') and 'قاعدة البيانات' in await o.inner_text('#view'))
            await o.click('[data-tab=users]'); await o.wait_for_timeout(800)
            check('users list shows the trainee; owners are protected', T1 in await o.inner_text('#view') and 'محمي' in await o.inner_text('#view'))
            await o.click('[data-act=status][data-v=suspended]'); await o.wait_for_timeout(900)
            await pg.goto(ROOT); check('suspending ends the trainee\'s session', pg.url.endswith('/login'), pg.url)
            await login(pg, T1, PW); check('a suspended account cannot sign in', 'موقوف' in await msg(pg))
            await o.click('[data-tab=users]'); await o.wait_for_timeout(600); await o.click('[data-act=status][data-v=active]'); await o.wait_for_timeout(900)
            await login(pg, T1, PW); await pg.evaluate("closeModal();pollMyTickets()"); await pg.wait_for_timeout(800)
            mine = await pg.evaluate("myTickets.map(t=>[t.status,(t.replies||[]).map(r=>r.text).join()])")
            check('re-activated trainee sees the status and the reply', bool(mine) and mine[0][0] == 'solved' and 'Fixed' in mine[0][1], str(mine))
            await o.click('[data-tab=audit]'); await o.wait_for_timeout(800)
            av = await o.inner_text('#view'); check('audit log intact and records the actions', 'سلسلة التحقق سليمة' in av and 'user_update' in av and 'ticket_update' in av)
            await o.click('[data-tab=logins]'); await o.wait_for_timeout(600); check('sign-in log lists failures', 'فشل' in await o.inner_text('#view'))
            await o.goto(ROOT); await o.wait_for_timeout(1200); await o.evaluate("closeModal()")
            ok = await o.evaluate("""(async()=>[await contentPut('videos',{'exp:ohm':{url:'https://media.lab.test/ohm.mp4',source:'تسجيل أصلي للمالكين'}}),
              await contentPut('hidden_parts',['IGBT']), await contentPut('announcement',{on:true,text:'اختبار عملي يوم الأحد'})])()""")
            check('owner edits content in the lab (video, hidden part, announcement)', ok == [True, True, True])
            await pg.goto(ROOT); await pg.wait_for_timeout(1500); await pg.evaluate("closeModal()")
            seen = await pg.evaluate("({v:CONTENT.videos['exp:ohm']&&CONTENT.videos['exp:ohm'].url, igbt:tutItems().some(x=>x.key==='part:IGBT'), ann:document.querySelector('#annc').textContent, owner:CAP.owner})")
            check('trainee sees the owner\'s video, the hidden part is gone, the announcement shows; no owner tools', seen['v'] == 'https://media.lab.test/ohm.mp4' and not seen['igbt'] and 'اختبار عملي' in seen['ann'] and not seen['owner'], str(seen))
            await pg.evaluate("expPage('ohm')"); check('the experiment page plays the attached video', await pg.locator('#modalB video').count() == 1 and await pg.locator('#modalB details.owned').count() == 0)
            await pg.evaluate("closeModal()")
            await pg.evaluate("signOut(false)"); await pg.wait_for_timeout(1000); check('sign-out returns to the login page', pg.url.endswith('/login'), pg.url)
            await pg.goto(ROOT); check('after sign-out the lab is closed again', pg.url.endswith('/login'))
        check('no page errors', not errs, '; '.join(errs)[:300])
        await b.close()
    sys.exit(1 if fails else 0)
asyncio.run(main())
