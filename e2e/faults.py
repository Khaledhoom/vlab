"""Fault-injection tests of the circuit doctor: each deliberately wrong circuit must raise the expected issue
(with an explanation and at least one fix), and a correct circuit must raise none.
usage: python3 e2e/faults.py <page-url>"""
import asyncio, sys, json
from playwright.async_api import async_playwright
URL = sys.argv[1]
PS = "S.P.wires.push({id:'wp',color:'#d32f2f',a:'bP1p',b:'1TP3',type:'banana'},{id:'wm',color:'#1b1b1b',a:'bP1m',b:'1TN3',type:'banana'});"
ON = lambda v, i=0.5: f"S.P.bench.ps[0]={{...S.P.bench.ps[0],on:true,v:{v},i:{i}}};"
R = lambda a, b, val: f"startPlace('R');['{a}','{b}'].forEach(placePin);S.P.comps.at(-1).p.R={val};"
P = lambda t, *pins: f"startPlace('{t}');{json.dumps(list(pins))}.forEach(placePin);"
J = lambda i, a, b: f"S.P.wires.push({{id:'{i}',color:'#f07c00',a:'{a}',b:'{b}',type:'jumper'}});"
M = lambda dial, jack, red, black: f"Object.assign(S.P.inst.M1,{{dial:'{dial}',jack:'{jack}',red:{json.dumps(red)},black:{json.dumps(black)}}});"
CASES = [
 ('empty board', '', 'tip', 'البورد فارغ', False),
 ('no power source', R('1-c10', '1-c14', 1000), 'err', 'لا يوجد مصدر', False),
 ('supply shorted by a wire', R('1-c10', '1-c14', 1000) + ON(5) + "S.P.wires.push({id:'ws',color:'#d32f2f',a:'bP1p',b:'bP1m',type:'banana'});", 'err', 'قصر مباشر', True),
 ('supply on but not wired', R('1-c10', '1-c14', 1000) + ON(5), 'warn', 'غير موصول بالدائرة', True),
 ('part pins on one node', PS + ON(5) + R('1-a10', '1-c10', 1000), 'warn', 'نفس النقطة', True),
 ('floating pin', PS + ON(5) + R('1-c10', '1-c14', 1000) + J('j1', '1TP5', '1-a10'), 'warn', 'غير موصول', True),
 ('LED without resistor', PS + ON(9) + P('LED', '1-c10', '1-c14') + J('j1', '1TP5', '1-a10') + J('j2', '1-a14', '1TN6'), 'err', 'تيار زائد', True),
 ('LED reversed (3 V: just dark)', PS + ON(3) + R('1-c10', '1-c14', 1000) + P('LED', '1-c18', '1-c14') + J('j1', '1TP5', '1-a10') + J('j2', '1-a18', '1TN6'), 'warn', 'معكوس', True),
 ('LED reversed (9 V: breakdown)', PS + ON(9) + R('1-c10', '1-c14', 1000) + P('LED', '1-c18', '1-c14') + J('j1', '1TP5', '1-a10') + J('j2', '1-a18', '1TN6'), 'err', 'الانهيار العكسي', True),
 ('electrolytic reversed', PS + ON(12) + R('1-c10', '1-c14', 1000) + P('CE', '1-c18', '1-c14') + J('j1', '1TP5', '1-a10') + J('j2', '1-a18', '1TN6'), 'err', 'قطبية معكوسة', True),
 ('resistor over power rating', PS + ON(12, 3) + R('1-c10', '1-c14', 10) + J('j1', '1TP5', '1-a10') + J('j2', '1-a14', '1TN6'), 'err', 'قدرة', True),
 ('transistor base straight to supply', PS + ON(5, 3) + P('BC547', '1-c20', '1-c21', '1-c22') + R('1-h20', '1-h26', 1000) + J('j1', '1TP5', '1-a21') + J('j2', '1-a22', '1TN6') + J('j3', '1-j26', '1BP26') + J('j4', '1TP30', '1BP30') + J('j5', '1-f20', '1-e20'), 'err', 'تيار قاعدة', True),
 ('meter dial OFF', PS + ON(5) + R('1-c10', '1-c14', 1000) + J('j1', '1TP5', '1-a10') + J('j2', '1-a14', '1TN6') + M('OFF', 'V', '1-b10', '1-b14'), 'tip', 'القرص على OFF', True),
 ('red lead in A jack on volts', PS + ON(5) + R('1-c10', '1-c14', 1000) + J('j1', '1TP5', '1-a10') + J('j2', '1-a14', '1TN6') + M('VDC', 'A', '1-b10', '1-b14'), 'err', 'منفذ التيار', True),
 ('ammeter across the source', PS + ON(5) + R('1-c10', '1-c14', 1000) + J('j1', '1TP5', '1-a10') + J('j2', '1-a14', '1TN6') + M('ADC', 'A', '1TP9', '1TN9'), 'err', 'على التوازي', True),
 ('ohms on a powered circuit', PS + ON(5) + R('1-c10', '1-c14', 1000) + J('j1', '1TP5', '1-a10') + J('j2', '1-a14', '1TN6') + M('OHM', 'V', '1-b10', '1-b14'), 'warn', 'مغذّاة', True),
 ('scope clips on two nodes', PS + ON(5) + R('1-c10', '1-c14', 1000) + R('1-c14', '1-c18', 1000) + J('j1', '1TP5', '1-a10') + J('j2', '1-a18', '1TN6') + "const s=S.P.inst.SC;s.ch[0].tip='1-b10';s.ch[0].clip='1-b18';s.ch[1].tip='1-b10';s.ch[1].clip='1-b14';", 'err', 'مشبكا', True),
 ('scope tip without clip', PS + ON(5) + R('1-c10', '1-c14', 1000) + J('j1', '1TP5', '1-a10') + J('j2', '1-a14', '1TN6') + "S.P.inst.SC.ch[0].tip='1-b10';", 'warn', 'مشبك الأرضي غير موصول', True),
 ('supply in current limit', PS + ON(5, 0.1) + R('1-c10', '1-c14', 10) + J('j1', '1TP5', '1-a10') + J('j2', '1-a14', '1TN6'), 'warn', 'حد التيار', True),
]
GOOD = PS + ON(9) + R('1-c10', '1-c14', 1000) + P('LED', '1-c18', '1-c22') + J('j1', '1TP5', '1-a10') + J('j2', '1-e14', '1-e18') + J('j3', '1-a22', '1TN6') + M('VDC', 'V', '1-b18', '1-b22')
async def main():
    fails = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1400, 'height': 900}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(700); await pg.evaluate("closeModal()")
        async def run(js, sim):
            return await pg.evaluate("""async([js,sim])=>{setRun(false);switchBoard('B4');S.P=emptyProject('B4');S.issues=[];renderAll();
              eval(js);renderAll();renderBoard();sendNet();await new Promise(r=>setTimeout(r,250));
              if(sim){setRun(true);await new Promise(r=>setTimeout(r,1600));}
              renderStatus._d=0;doctorRun(true);const out=(S.issues||[]).map(x=>({sev:x.sev,title:x.title,fix:x.fix.length,why:!!x.why}));setRun(false);return out}""", [js, sim])
        for name, js, sev, needle, sim in CASES:
            iss = await run(js, sim)
            hit = [x for x in iss if x['sev'] == sev and needle in x['title']]
            ok = bool(hit) and hit[0]['fix'] >= 1 and hit[0]['why']
            fails += not ok
            print(('PASS ' if ok else 'FAIL ') + f"{name}: {hit[0]['title'] if hit else [x['sev']+':'+x['title'] for x in iss]}")
        iss = await run(GOOD, True)
        bad = [x for x in iss if x['sev'] in ('err', 'warn')]
        print(('PASS ' if not bad else 'FAIL ') + f"correct LED circuit raises nothing: {bad}"); fails += bool(bad)
        await pg.evaluate("doctorPanel()"); await pg.wait_for_timeout(200)
        print(('PASS ' if not errs else 'FAIL ') + f"no page errors {errs[:2]}"); fails += bool(errs)
        await b.close()
    print(f"{len(CASES) + 2 - fails}/{len(CASES) + 2} passed"); sys.exit(1 if fails else 0)
asyncio.run(main())
