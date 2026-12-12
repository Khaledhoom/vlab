"""Experiments on the real boards: every Board 5 logic experiment is wired, powered and checked by driving the board's
switches and pulse key and reading its lamps from the simulation; a missing lead is caught. "Check my circuit" accepts
every auto-built experiment, finds a removed wire and a changed value, and accepts the same circuit built by hand on Board 1.
usage: python3 e2e/labexp.py <lab page URL>"""
import asyncio, sys
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'dist/index.html'
fails = []
def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f' — {info}' if info and not ok else ''))
    if not ok: fails.append(name)

async def d5run(pg, i):
    await pg.evaluate(f"d5ExpPage('{i}')"); await pg.evaluate(f"d5ExpCheck('{i}')")
    for _ in range(160):
        await pg.wait_for_timeout(250)
        t = (await pg.inner_text('#d5msg')).strip()
        if t and 'جار' not in t and 'Checking' not in t: break
    cells = await pg.evaluate("[...document.querySelectorAll('#d5tab .d5r')].map(c=>c.textContent)")
    await pg.evaluate("closeModal()")
    return cells

HAND = """(id)=>{const E=expById(id); expLoad(id,{},false,'B1'); const g=S.sockets.filter(s=>s.kind==='grid'); let k=0; const netS={}, wires=[];
 const comps=E.parts.map(([cid,type,p,nets])=>({id:cid,type,pins:nets.map(net=>{const s=g[k]; k+=2; (netS[net]=netS[net]||[]).push(s.id); return s.id}),p:{...JSON.parse(JSON.stringify(PARTS[type].p)),...p}}));
 for(const [net,ss] of Object.entries(netS)){ for(let i=1;i<ss.length;i++) wires.push([ss[0],ss[i]]); const a={VCC:'bP1p',GND:E.ps?'bP1m':E.fg?'bFGc':null,FG:'bFGo'}[net]; if(a) wires.push([ss[0],a]); }
 mutate(P=>{P.comps=comps; P.wires=wires.map(([a,b],i)=>({id:'w'+i,a,b,color:'#2e7d32',type:'banana',len:'m'}))}); sendNet(); return expCheckCircuit(E).ok}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1400, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(800); await pg.evaluate('closeModal()')
        ids = await pg.evaluate("D5EXP.map(e=>e.id)")
        for i in ids:
            await pg.evaluate(f"d5ExpBuild('{i}', true)"); await pg.wait_for_timeout(300)
            cells = await d5run(pg, i)
            check(f'Board 5 experiment {i}: every row read from the simulated lamps matches ({len(cells)} rows)', cells and all('✓' in c for c in cells), ' | '.join(cells))
        await pg.evaluate("d5ExpBuild('d5and', true)"); await pg.evaluate("mutate(P=>{P.wires=P.wires.filter(w=>S.sockMap[w.b].key!=='LED1')}); sendNet()")
        cells = await d5run(pg, 'd5and')
        check('Board 5: a missing lead (NAND to its lamp) is caught by the check', any('✗' in c for c in cells), ' | '.join(cells))
        check('Board 5 experiments are listed in the experiments panel', await pg.evaluate("expPanel.cat='d5'; expPanel().includes(\"d5ExpPage('d5jk')\")"))
        await pg.evaluate("expPanel.cat=''")

        bad = await pg.evaluate("EXP_LIB.map(e=>e.id).filter(id=>{expLoad(id); const r=expCheckCircuit(expById(id)); return !r||!r.ok})")
        check('Check my circuit: all automatically built experiments are recognised', not bad, str(bad))
        r = await pg.evaluate("""(()=>{expLoad('vdiv'); mutate(P=>{P.wires=P.wires.filter(w=>w.a!=='bP1p'&&w.b!=='bP1p')}); sendNet(); return expCheckCircuit(expById('vdiv'))})()""")
        check('Check my circuit: a removed supply wire is named', not r['ok'] and r['problems'], str(r['problems']))
        r = await pg.evaluate("(()=>{expLoad('vdiv'); mutate(P=>{P.comps[0].p.R*=2.2}); sendNet(); return expCheckCircuit(expById('vdiv'))})()")
        check('Check my circuit: a changed resistor value is reported', r['values'] and r['values'][0][0] == 'R1', str(r['values']))
        r = await pg.evaluate("(()=>{expLoad('vdiv'); mutate(P=>{P.comps.pop()}); sendNet(); return expCheckCircuit(expById('vdiv'))})()")
        check('Check my circuit: a missing part is reported', not r['ok'] and r['missing'], str(r))
        for i in ['vdiv', 'ohm', 'rc']:
            check(f'Check my circuit: {i} built by hand on Board 1 sockets is recognised', await pg.evaluate(HAND, i))
        check('no page errors', not errs, str(errs[:3]))
        await b.close()
    print(f"{'ALL PASSED' if not fails else str(len(fails)) + ' FAILED'}")
    sys.exit(1 if fails else 0)

asyncio.run(main())
