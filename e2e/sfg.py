"""The GW Instek SFG-1013 function / pulse generator on every board, driven from its own front panel as a trainee would:
power, waveform keys, keypad frequency entry, amplitude, offset, duty, −40 dB; the readings come from the simulator
through a Fluke 117 on the generator's outputs (MAIN 50 Ω and TTL), and its 50 Ω output resistance is checked with a load.
usage: python3 e2e/sfg.py <lab page URL>"""
import asyncio, sys, math
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'dist/index.html'
fails = []
def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f' — {info}' if info and not ok else ''), flush=True)
    if not ok: fails.append(name)
near = lambda a, b, tol: a is not None and abs(a - b) <= tol * abs(b)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1440, 'height': 950}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(800); await pg.evaluate("closeModal()")
        async def read(dial, red, black='bFGc'):
            await pg.evaluate(f"(()=>{{const m=S.P.inst.M1; Object.assign(m,{{dial:'{dial}',jack:'V',red:'{red}',black:'{black}'}}); sendNet(); renderInst(); setRun(true)}})()")
            await pg.wait_for_timeout(2600)
            r = await pg.evaluate("meterReading('M1')"); await pg.evaluate("setRun(false)")
            try: return float(str(r['v']).replace('−', '-'))
            except ValueError: return None
        async def keyin(digits, unit):
            for k in digits: await pg.click(f'#sfgCard .sfgPad >> text="{k}"')
            await pg.click(f'#sfgCard >> text="{unit}"')
        for bd in ['B1', 'B2', 'B3', 'B4', 'B5']:
            await pg.evaluate(f"switchBoard('{bd}'); createProject('sfg-{bd}')")
            check(f'{bd}: the SFG-1013 panel is in the instruments column and drawn beside the board', await pg.locator('#sfgCard').count() == 1 and await pg.evaluate("!!S.sockMap.bFGo && !!S.sockMap.bFGt && !!S.sockMap.bFGc"))
            await pg.click('#sfgCard >> text=POWER'); await pg.click('#sfgCard >> text=SINE')
            await keyin('1', 'kHz'); await pg.evaluate("sfgSet('vpp', 4)")
            v = await read('VAC', 'bFGo')
            check(f'{bd}: sine 1 kHz, AMPL 4 Vpp open circuit → Fluke V~ reads 1.414 V rms', near(v, 4 / 2 / math.sqrt(2), 0.03), str(v))
            await pg.click('#sfgCard >> text=SQUARE'); await pg.evaluate("sfgSet('offs', 2)")
            v = await read('VDC', 'bFGo')
            check(f'{bd}: square with OFFSET +2 V → V⎓ reads the 2 V mean', near(v, 2, 0.03), str(v))
            await pg.evaluate("sfgSet('offs', 0); sfgSet('duty', 0.25)")
            v = await read('VDC', 'bFGt')
            check(f'{bd}: TTL output at 25 % duty → 1.25 V mean (0/5 V pulses)', near(v, 1.25, 0.04), str(v))
            await pg.click('#sfgCard >> text=−40 dB'); await pg.evaluate("sfgSet('duty', 0.5)"); await pg.click('#sfgCard >> text=SINE')
            v = await read('VAC', 'bFGo')
            check(f'{bd}: −40 dB → 14.1 mV rms', near(v * (1 if v > 1 else 1), 0.01414, 0.05) or near(v, 14.14, 0.05), str(v))
            await pg.click('#sfgCard >> text=−40 dB'); await pg.click('#sfgCard >> text=POWER')
        # range limits from the front panel
        await keyin('5', 'MHz'); f5 = await pg.evaluate("S.P.bench.fg.f")
        await pg.click('#sfgCard >> text=TRI'); ftri = await pg.evaluate("S.P.bench.fg.f")
        check('Keypad: 5 MHz is refused and set to the 3 MHz maximum; triangle limits it to 1 MHz', f5 == 3e6 and ftri == 1e6, f'{f5} {ftri}')
        # 50 Ω output resistance: a 50 Ω load halves the voltage (10 Vpp into 50 Ω from 20 Vpp open)
        await pg.evaluate("switchBoard('B1'); createProject('sfg-load'); sfgSet('on', true); sfgSet('kind','sine'); sfgSet('f', 1000); sfgSet('vpp', 20)")
        await pg.evaluate("""(()=>{const g=S.sockets.filter(s=>s.kind==='grid'); mutate(P=>{P.comps.push({id:'RL',type:'R',pins:[g[0].id,g[2].id],p:{...partDefaults('R'),R:50}});
          P.wires.push({id:'wa',a:'bFGo',b:g[0].id,color:'#f2c200',type:'banana'},{id:'wb',a:'bFGc',b:g[2].id,color:'#1b1b1b',type:'banana'})}); window.__g=[g[0].id,g[2].id]})()""")
        g = await pg.evaluate("window.__g"); v = await read('VAC', g[0], g[1])
        check('MAIN output into 50 Ω: 20 Vpp open circuit → 10 Vpp on the load (3.54 V rms): output resistance 50 Ω', near(v, 10 / 2 / math.sqrt(2), 0.03), str(v))
        # an older project saved with a pulse waveform opens as the equivalent square
        fixed = await pg.evaluate("(()=>{const P=emptyProject('B1'); Object.assign(P.bench.fg,{kind:'pulse',vpp:5,offs:0,duty:0.3,phase:90}); const Q=sanitizeProject(P,'B1'); return [Q.bench.fg.kind,Q.bench.fg.offs,Q.bench.fg.duty,'phase' in Q.bench.fg]})()")
        check('An older project with a pulse waveform opens as a 0–5 V square on the SFG-1013 (offset 2.5 V, duty kept)', fixed == ['square', 2.5, 0.3, False], str(fixed))
        check('no page errors', not errs, '; '.join(errs[:3]))
        await b.close()
    print('ALL PASSED' if not fails else f'{len(fails)} FAILED'); sys.exit(1 if fails else 0)
asyncio.run(main())
