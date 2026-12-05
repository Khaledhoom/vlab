"""End-to-end checks of the built page in a real browser (used by CI and locally).
1) lab mode: place parts on Board 4, power them, read the Fluke 117, check KCL-consistent LED current;
2) private-site mode (the Worker serving page + backend): no invitation → 404; invitation link → lab opens; trainee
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
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1400, 'height': 900}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        if WITH_API:
            r0 = await pg.goto(URL); check('without an invitation the site answers 404', r0.status == 404)
            await pg.goto(URL + '?k=e2e-invite-key-0123456789'); check('invitation link opens the lab and drops the key', pg.url.rstrip('/') == URL.rstrip('/'), pg.url)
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
        if WITH_API:
            await pg.wait_for_timeout(500)
            check('website mode detected the backend', await pg.evaluate("CAP.api"))
            await pg.evaluate("support()"); await pg.wait_for_timeout(200)
            for n, v in [('name', 'E2E Trainee'), ('email', 'trainee@example.com'), ('title', 'E2E ticket'), ('desc', 'created by the smoke test')]:
                await pg.fill(f'#tkF [name={n}]', v)
            await pg.click('#tkF button[type=submit]'); await pg.wait_for_timeout(800)
            out = await pg.inner_text('#tkOut'); check('ticket submitted with a number', 'VL-' in out, out.strip()[:80])
            await pg.evaluate("closeModal();adminPanel()"); await pg.wait_for_timeout(300)
            await pg.fill('#modal input[name=pw]', 'e2e-admin-pass'); await pg.click('#modal button[type=submit]'); await pg.wait_for_timeout(800)
            check('supervisor sees the ticket', 'E2E ticket' in await pg.inner_text('#modal'))
            await pg.select_option('#st_api_0', 'solved'); await pg.fill('#rp_api_0', 'Fixed — thanks'); await pg.click('#modal .tk button.on'); await pg.wait_for_timeout(800)
            await pg.evaluate("closeModal();pollMyTickets()"); await pg.wait_for_timeout(800)
            mine = await pg.evaluate("myTickets.map(t=>[t.status,(t.replies||[]).map(r=>r.text).join()])")
            check('trainee sees status and reply', mine and mine[0][0] == 'solved' and 'Fixed' in mine[0][1], str(mine))
        check('no page errors', not errs, '; '.join(errs)[:300])
        await b.close()
    sys.exit(1 if fails else 0)
asyncio.run(main())
