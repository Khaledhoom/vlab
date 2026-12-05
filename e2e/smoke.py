"""End-to-end checks of the built page in a real browser (used by CI and locally).
1) lab mode: place parts on Board 4, power them, read the Fluke 117, check KCL-consistent LED current;
2) private-site mode (the Worker behind a stand-in for Cloudflare Access): no sign-in or a non-college address → 403;
   <number>@tvtc.edu.sa → lab opens; trainee
   ticket → supervisor reply → trainee sees it.
usage: python3 e2e/smoke.py <page-url>            (lab checks on a plain page)
       python3 e2e/smoke.py <site-root> api       (site served by e2e/local_api.mjs)"""
import asyncio, sys
from playwright.async_api import async_playwright

URL = sys.argv[1]; WITH_API = 'api' in sys.argv[2:]
fails = []
def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f' — {info}' if info else ''))
    if not ok: fails.append(name)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 1400, 'height': 900}); pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        host = URL.split('//')[1].split('/')[0].split(':')[0]
        async def sign_in(email): await ctx.clear_cookies(); await ctx.add_cookies([{'name': 'e2e_user', 'value': email, 'domain': host, 'path': '/'}])
        if WITH_API:
            r0 = await pg.goto(URL); check('without signing in the site answers 403', r0.status == 403)
            await sign_in('ahmed@gmail.com'); r1 = await pg.goto(URL); check('a non-college address is refused', r1.status == 403 and 'tvtc.edu.sa' in await pg.inner_text('body'))
            await sign_in('441000001@tvtc.edu.sa'); r2 = await pg.goto(URL); check('a <number>@tvtc.edu.sa account opens the lab', r2.status == 200)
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
            check('website mode detected the backend and the account', await pg.evaluate("CAP.api && CAP.email==='441000001@tvtc.edu.sa' && !CAP.admin"))
            await pg.evaluate("support()"); await pg.wait_for_timeout(200)
            check('trainee sees no supervisor panel; e-mail is the signed-in account', await pg.locator('#modal button[onclick="adminPanel()"]').count() == 0 and await pg.input_value('#tkF [name=email]') == '441000001@tvtc.edu.sa')
            for n, v in [('name', 'E2E Trainee'), ('title', 'E2E ticket'), ('desc', 'created by the smoke test')]:
                await pg.fill(f'#tkF [name={n}]', v)
            await pg.click('#tkF button[type=submit]'); await pg.wait_for_timeout(800)
            out = await pg.inner_text('#tkOut'); check('ticket submitted with a number', 'VL-' in out, out.strip()[:80])
            await sign_in('441000002@tvtc.edu.sa'); await pg.goto(URL); await pg.wait_for_timeout(1200)
            check('another trainee does not see the ticket', await pg.evaluate("myTickets.length") == 0)
            await sign_in('446223482@tvtc.edu.sa'); await pg.goto(URL); await pg.wait_for_timeout(1200); await pg.evaluate("closeModal();adminPanel()"); await pg.wait_for_timeout(800)
            check('supervisor account sees the ticket without a password', 'E2E ticket' in await pg.inner_text('#modal'))
            await pg.select_option('#st_api_0', 'solved'); await pg.fill('#rp_api_0', 'Fixed — thanks'); await pg.click('#modal .tk button.on'); await pg.wait_for_timeout(800)
            await sign_in('441000001@tvtc.edu.sa'); await pg.goto(URL); await pg.wait_for_timeout(1200); await pg.evaluate("closeModal();pollMyTickets()"); await pg.wait_for_timeout(800)
            mine = await pg.evaluate("myTickets.map(t=>[t.status,(t.replies||[]).map(r=>r.text).join()])")
            check('trainee sees status and reply', mine and mine[0][0] == 'solved' and 'Fixed' in mine[0][1], str(mine))
        check('no page errors', not errs, '; '.join(errs)[:300])
        await b.close()
    sys.exit(1 if fails else 0)
asyncio.run(main())
