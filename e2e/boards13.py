"""Every library experiment built automatically on Boards 1, 2 and 3 (the 4 mm trainers), as a trainee would:
choose the board on the experiment page, build, run the simulator, and require each simulated value to match the
theory within the experiment's tolerance — the same requirement as on Board 4.
usage: python3 e2e/boards13.py <lab page URL>"""
import asyncio, sys
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'dist/index.html'
fails = []
def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f' — {info}' if info and not ok else ''), flush=True)
    if not ok: fails.append(name)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1400, 'height': 900}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(800); await pg.evaluate("closeModal()")
        # the page's own controls: choose Board 2 on the experiment page and press «build on the chosen board»
        await pg.evaluate("expPage('ohm')"); await pg.select_option('#expBoard', 'B2'); await pg.click('#modalB button.on'); await pg.wait_for_timeout(800)
        await pg.evaluate("setRun(true)"); await pg.wait_for_timeout(2500)
        ui = await pg.evaluate("[S.board, S.P.comps.length, S.P.wires.length, expResults('ohm').every(x=>x.ok)]")
        await pg.evaluate("setRun(false)")
        check('From the experiment page, «build on the chosen board» builds Ohm\'s law on Board 2 and it matches theory', ui == ['B2', 1, 2, True], str(ui))
        ids = await pg.evaluate("EXP_LIB.map(e=>e.id)")
        for bd in ['B1', 'B2', 'B3']:
            for i in ids:
                info = await pg.evaluate("""([id,bd])=>{expLoad(id,{},false,bd);const P=S.P,E=expById(id);
                  const same=JSON.stringify(sanitizeProject(JSON.parse(JSON.stringify(P)),bd).comps)===JSON.stringify(P.comps);
                  return {n:P.comps.length,want:E.parts.length,w:P.wires.length,same,board:S.board}}""", [i, bd])
                await pg.evaluate("setRun(true)"); await pg.wait_for_timeout(2600)
                r = await pg.evaluate("(id)=>expResults(id).map(x=>({l:x.l.en,th:x.th,sim:x.sim,ok:x.ok}))", i)
                await pg.evaluate("setRun(false)")
                ok = info['n'] == info['want'] and info['same'] and info['board'] == bd and len(r) > 0 and all(x['ok'] for x in r)
                detail = '; '.join(f"{x['l']}: theory {x['th']:.4g} sim {x['sim'] if x['sim'] is None else round(x['sim'], 4)}" for x in r if not x['ok'])
                check(f'{bd} {i}: builds ({info["n"]} parts, {info["w"]} leads) and matches theory ({len(r)} values)', ok, detail or str(info))
        check('no page errors', not errs, '; '.join(errs[:3]))
        await b.close()
    print('ALL PASSED' if not fails else f'{len(fails)} FAILED'); sys.exit(1 if fails else 0)
asyncio.run(main())
