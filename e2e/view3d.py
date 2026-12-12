"""The 3D view shows the same project as the 2D board and acts through the same functions: a wire made by tapping two
holes in 3D is the project's wire (and is in the 2D drawing), a part placed in 2D appears in 3D, a Board 5 switch tapped
in 3D changes the board and its lamp is lit from the simulation, and closing 3D restores the 2D board.
usage: python3 e2e/view3d.py <lab page URL>"""
import asyncio, sys
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'dist/index.html'
fails = []
def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f' — {info}' if info and not ok else ''))
    if not ok: fails.append(name)
PROJ = "(([x,y])=>{const v=v3P(x,y,0).project(V3.cam), R=V3.canvas.getBoundingClientRect(); return [R.left+(v.x+1)/2*R.width, R.top+(1-v.y)/2*R.height]})"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(800); await pg.evaluate('closeModal()')
        await pg.evaluate("expLoad('vdiv', {}, false, 'B1'); closeModal()")
        await pg.click('#b3d'); await pg.wait_for_timeout(3000)
        check('3D opens with WebGL and hides the flat board', await pg.evaluate("V3.on && svg.style.visibility==='hidden' && !!V3.board"))
        dark = await pg.evaluate("(()=>{const c=V3.canvas, g=V3.r.getContext(), px=new Uint8Array(4); g.readPixels(c.width>>1, c.height>>1, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); return px[0]+px[1]+px[2]})()")
        check('the board is drawn (the centre of the view is not the empty background)', dark > 60, str(dark))
        ids = await pg.evaluate("(()=>{const g=S.sockets.filter(s=>s.kind==='grid'); startWire('#d32f2f'); return [g[20], g[64]].map(s=>[s.id,[s.x,s.y]])})()")
        for _, xy in ids:
            x, y = await pg.evaluate(PROJ, xy); await pg.mouse.click(x, y); await pg.wait_for_timeout(300)
        made = await pg.evaluate(f"S.P.wires.some(w=>[w.a,w.b].sort().join()==={sorted([ids[0][0], ids[1][0]])!r}.join())")
        check('two holes tapped in 3D make the project’s wire', made)
        await pg.wait_for_timeout(500)
        check('the wire is drawn in 3D and in the 2D drawing', await pg.evaluate("V3.parts.children.some(o=>o.userData.wire) && !!gDyn.querySelector('.wire')"))
        await pg.evaluate("(()=>{const g=S.sockets.filter(s=>s.kind==='grid'); mutate(P=>{P.comps.push({id:'R9',type:'R',pins:[g[90].id,g[92].id],p:{R:4700,P:.25}})}); renderDyn()})()"); await pg.wait_for_timeout(500)
        check('a part added in 2D appears in 3D', await pg.evaluate("V3.parts.children.some(o=>o.userData.comp==='R9')"))
        await pg.evaluate("d5ExpBuild('d5not', true)"); await pg.wait_for_timeout(2500)
        xy = await pg.evaluate("(()=>{const e=$('#d5sw0'), b=e.getBBox(); return [b.x+b.width/2, b.y+b.height/2]})()")
        sw0 = await pg.evaluate("S.P.src.d5.sw[0]")
        on = await pg.evaluate("(()=>{const it=V3.live2D.find(i=>i.e.id==='d5led0'); return it&&it.mesh?it.mesh.material.emissiveIntensity:null})()")
        check('the 3D lamp is lit while the simulated NOT output is 1', sw0 == 0 and on and on > 0, str([sw0, on]))
        x, y = await pg.evaluate(PROJ, xy); await pg.mouse.click(x, y); await pg.wait_for_timeout(1500)
        check('a Board 5 switch tapped in 3D flips the board’s switch', await pg.evaluate("S.P.src.d5.sw[0]") == 1 - sw0)
        lamp = await pg.evaluate("(()=>{const it=V3.live2D.find(i=>i.e.id==='d5led0'); return it&&it.mesh? [it.mesh.material.emissiveIntensity, $('#d5led0').getAttribute('fill')] : null})()")
        check('the 3D lamp follows the simulated lamp (NOT of 1 is off)', lamp and lamp[0] == 0, str(lamp))
        await pg.click('#b3d'); await pg.wait_for_timeout(300)
        check('closing 3D restores the flat board', await pg.evaluate("!V3.on && svg.style.visibility==='' && !document.getElementById('v3d')"))
        check('no page errors', not errs, str(errs[:3]))
        await b.close()
    print(f"{'ALL PASSED' if not fails else str(len(fails)) + ' FAILED'}")
    sys.exit(1 if fails else 0)

asyncio.run(main())
