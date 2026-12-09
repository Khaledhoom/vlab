"""Wiring on every board: each wire end fits its hole (a pin inside a breadboard hole, a plug no wider than its jack), and
connecting lights the board — green on the hole and every hole already joined to it, red where a lead cannot go
(a breadboard hole that is taken, a jumper on a terminal), with a green flash when the wire is made.
usage: python3 e2e/wiring.py <lab page URL>"""
import asyncio, sys
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'dist/index.html'
fails = []
def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f' — {info}' if info and not ok else ''))
    if not ok: fails.append(name)
SCR = "(id=>{const s=S.sockMap[id], p=svg.createSVGPoint(); p.x=s.x; p.y=s.y; const q=p.matrixTransform(svg.getScreenCTM()); return [q.x,q.y]})"
FRAME = "(id=>{const s=S.sockMap[id], R=svg.getBoundingClientRect(), W=BOARDS[S.board].pitch*14; S.view={x:s.x-W/2,y:s.y-W*R.height/R.width/2,w:W,h:W*R.height/R.width}; applyView();})"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1400, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(800); await pg.evaluate('closeModal()')
        for B in ['B1', 'B2', 'B3', 'B4', 'B5']:
            fit = await pg.evaluate(f"""(()=>{{switchBoard('{B}'); const ss=S.sockets.filter(s=>s.kind!=='bench'&&s.kind!=='post'), a=ss[Math.floor(ss.length/2)];
              const b=ss.filter(s=>s.kind===a.kind&&s.key!==a.key).sort((p,q)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(q.x-a.x,q.y-a.y))[0];
              S.P.wires.push({{id:'wf',a:a.id,b:b.id,color:'#d32f2f',type:'banana'}}); renderDyn();
              const g=gDyn.querySelector('.wire[data-id="wf"]'), end=[...g.children].filter(e=>e.tagName==='g'||e.tagName==='rect')[0];
              const plug=end.tagName==='rect' ? +end.getAttribute('width')/2 : +end.querySelector('circle[fill="#d32f2f"]').getAttribute('r');
              const ring=a.kind==='bb' ? 5 : 11*holeR(a)/9.5;   // the drawn jack ring (the socket symbol is 11 units at hole radius 9.5)
              S.P.wires=[]; renderDyn(); return [a.kind, plug, ring];}})()""")
            check(f'{B}: a wire end fits its hole ({fit[0]}: plug radius {fit[1]:.1f}, ring {fit[2]:.1f})', fit[1] <= fit[2] + 1, str(fit))
            seat = await pg.evaluate(f"""(()=>{{const ss=S.sockets.filter(s=>s.kind!=='bench'&&s.kind!=='post'), a=ss[Math.floor(ss.length/2)];
              const b=ss.filter(s=>s.kind===a.kind&&s.key!==a.key).sort((p,q)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(q.x-a.x,q.y-a.y))[0];
              S.P.comps.push({{id:'Rf',type:'R',pins:[a.id,b.id],p:{{R:1000,P:.25}}}}); renderDyn();
              const cs=[...gDyn.querySelectorAll('.comp[data-id="Rf"] circle')].filter(c=>+c.getAttribute('cx')===a.x&&+c.getAttribute('cy')===a.y).map(c=>+c.getAttribute('r'));
              S.P.comps=[]; renderDyn(); return [Math.max(...cs), a.kind==='bb' ? 5 : 11*holeR(a)/9.5, cs.length];}})()""")
            check(f'{B}: a part\'s pin is drawn seated inside its hole (radius {seat[0]:.1f}, ring {seat[1]:.1f})', seat[2] >= 2 and seat[0] < seat[1], str(seat))
        await pg.evaluate("switchBoard('B4')")
        ids = await pg.evaluate("(()=>{const bb=S.sockets.filter(s=>s.kind==='bb'), a=bb[40], b=bb.find(s=>s.key===a.key&&s.id!==a.id), c=bb.find(s=>s.key!==a.key&&Math.abs(s.x-a.x)<40&&Math.abs(s.y-a.y)<40); return [a.id,b.id,c.id]})()")
        await pg.evaluate(f"{FRAME}('{ids[0]}'); startWire('#d32f2f')")
        await pg.mouse.click(*await pg.evaluate(f"{SCR}('{ids[0]}')")); await pg.wait_for_timeout(100)
        joined = await pg.evaluate(f"S.sockets.filter(s=>s.key===S.sockMap['{ids[0]}'].key).length")
        lit = await pg.evaluate("document.querySelectorAll('#gHL circle[stroke=\"#22c55e\"]').length")
        check(f'after the first click the hole and its whole strip light green ({lit} ≥ {joined})', lit >= joined)
        await pg.mouse.move(*await pg.evaluate(f"{SCR}('{ids[2]}')")); await pg.wait_for_timeout(100)
        check('hovering a free hole on another strip lights it green', await pg.evaluate("document.querySelectorAll('#gHL circle[stroke=\"#22c55e\"][stroke-width=\"3\"]').length") == 1)
        await pg.mouse.click(*await pg.evaluate(f"{SCR}('{ids[2]}')")); await pg.wait_for_timeout(100)
        check('the wire is made and both ends flash green', await pg.evaluate("S.P.wires.length") == 1 and await pg.evaluate("document.querySelectorAll('#gHL circle[stroke=\"#22c55e\"][stroke-width=\"4\"]').length") == 2)
        await pg.mouse.move(*await pg.evaluate(f"{SCR}('{ids[0]}')")); await pg.wait_for_timeout(100)
        check('a taken breadboard hole lights red', await pg.evaluate("document.querySelectorAll('#gHL circle[stroke=\"#ef4444\"]').length") == 1)
        await pg.mouse.click(*await pg.evaluate(f"{SCR}('{ids[0]}')")); await pg.wait_for_timeout(100)
        check('…and refuses a second lead, saying to use another hole in the row', await pg.evaluate("S.P.wires.length") == 1 and 'طرف واحد' in await pg.evaluate("$('#toast').textContent"))
        await pg.evaluate("cancelMode(); switchBoard('B1'); WT.type='jumper'"); term = await pg.evaluate("S.sockets.find(s=>s.kind==='term').id")
        await pg.evaluate(f"{FRAME}('{term}'); startWire('#d32f2f')")
        await pg.mouse.move(*await pg.evaluate(f"{SCR}('{term}')")); await pg.wait_for_timeout(100)
        red = await pg.evaluate("document.querySelectorAll('#gHL circle[stroke=\"#ef4444\"]').length")
        await pg.mouse.click(*await pg.evaluate(f"{SCR}('{term}')")); await pg.wait_for_timeout(100)
        check('a jumper on a terminal lights red and is refused', red == 1 and await pg.evaluate("!S.mode.a"))
        check('no page errors', not errs, '; '.join(errs))
        await b.close()

asyncio.run(main())
print('all passed' if not fails else f'{len(fails)} failed'); sys.exit(1 if fails else 0)
