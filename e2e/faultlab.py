"""Fault challenges in a real browser: on every board a fault is hidden in a working circuit, changes what the instruments
show, leaves the board and the saved project unchanged, and is gone after the answer; the marks need real measurements.
usage: python3 e2e/faultlab.py <lab page URL>"""
import asyncio, sys
from playwright.async_api import async_playwright

URL = sys.argv[1]; fails = []
def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f' — {info}' if info else ''))
    if not ok: fails.append(name)
JS = """
window.zz=ms=>new Promise(r=>setTimeout(r,ms));
window.fresh=async()=>{for(let k=0;k<2;k++){const t=S.last;for(let i=0;i<200&&S.last===t;i++)await zz(25)}};
window.probe=async(dial,a,b)=>{mutate(P=>{Object.assign(P.inst.M1,{dial,jack:'V',red:a,black:b,sel:0})});renderInst();sendNet(true);await fresh();return meterReading('M1')};
window.start=async o=>{const ok=await faultStart({seed:5,...o});if(ok)await fresh();return ok};
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1400, 'height': 900}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(URL); await pg.wait_for_timeout(900); await pg.evaluate('closeModal()'); await pg.evaluate(JS)

        for board, exp in [('B1', 'ledBasic'), ('B2', 'ledBasic'), ('B3', 'ledBasic'), ('B4', 'ledBasic'), ('B4', 'halfwave'), ('B4', 'fusedLed'), ('B2', 'fusedLed'), ('B5', 'd5half'), ('B5', 'd5bcd'), ('B5', 'd5jk')]:
            r = await pg.evaluate("""async([board,exp])=>{const ok=await start({exp,board}); if(!ok) return {ok};
              const F=FAULT.cur, n=S.netInfo, e=n.elements.find(x=>x.id===F.target), txt=JSON.stringify(S.P);
              const keep=Object.keys(localStorage).filter(k=>k!=='vlab:faults'&&/"kind":"(open_|blown_|reversed_)/.test(localStorage.getItem(k)));
              const out={ok, board:S.board, kind:F.kind, target:F.target, el:e&&e.p.R, saved:txt.includes('fault')||txt.includes(F.kind), keep:keep.length, fab:getComputedStyle(document.querySelector('#faultFab')).display};
              faultSheet(); document.querySelector('#flTarget').value=F.target; document.querySelector('#flGuess').value=F.kind; await faultSubmit();
              out.score=F.result.score; out.shown=document.querySelector('#modal').innerText.includes('/ 100'); closeModal(); await zz(150);
              const h=S.netInfo.elements.find(x=>x.id===F.target); out.healed=!h||h.p.R!==1e9; out.fab2=getComputedStyle(document.querySelector('#faultFab')).display; return out}""", [board, exp])
            ok = r['ok'] and r['board'] == board and (r['kind'] == 'reversed_diode' or r['el'] == 1e9) and not r['saved'] and r['keep'] == 0 and r['fab'] != 'none' and r['fab2'] == 'none' and r['healed'] and r['shown']
            check(f'{board} {exp}: a fault is hidden, absent from the project and storage, and gone after the answer', ok, str(r))

        kinds = await pg.evaluate("""async()=>{const out={};for(const k of Object.keys(FAULT_TYPES)){expLoad('fusedLed',{},false,'B4');const o={};
          const led=S.P.comps.find(c=>c.type==='LED'),fu=S.P.comps.find(c=>c.type==='FUSE'); setRun(true);await fresh(); o.good=(await probe('VDC',led.pins[0],led.pins[1])).v; setRun(false);
          o.ok=await faultStart({kind:k,seed:3}); if(o.ok){await fresh();o.kind=FAULT.cur.kind;const f=FAULT.cur.target,w=S.P.wires.find(x=>x.id===f),c=S.P.comps.find(x=>x.id===f),e=w?[w.a,w.b]:c.pins;
            o.led=(await probe('VDC',led.pins[0],led.pins[1])).v; o.across=(await probe('VDC',e[0],e[1])).v; mutate(P=>{P.bench.ps[0].on=false}); o.ohm=(await probe('OHM',e[0],e[1])).v; o.fuse=(await probe('OHM',fu.pins[0],fu.pins[1])).v; await faultCancel()} setRun(false); out[k]=o} return out}""")
        for k, o in kinds.items(): check(f'{k}: the LED reading changes', o['ok'] and o['kind'] == k and o['led'] != o['good'], str(o))
        check('a blown fuse reads OL and drops the supply voltage', kinds['blown_fuse']['fuse'] == 'OL' and abs(float(kinds['blown_fuse']['across'])) > 5, str(kinds['blown_fuse']))
        check('a broken lead reads OL between its ends', kinds['open_wire']['ohm'] == 'OL', str(kinds['open_wire']))

        r = await pg.evaluate("""async()=>{await start({exp:'fusedLed',board:'B4',kind:'blown_fuse'}); const F=FAULT.cur, fu=S.P.comps.find(c=>c.type==='FUSE').pins, out={first:F.seen.size};
          for(const d of ['VAC','OHM','VDC','DIODE']){setDial('M2',d);await fresh()} out.dialOnly=F.seen.size;
          mutate(P=>{Object.assign(P.inst.M2,{dial:'VDC',red:fu[0],black:fu[0]})});await fresh(); out.sameHole=F.seen.size;
          setRun(false); mutate(P=>{Object.assign(P.inst.M2,{dial:'VDC',red:fu[0],black:fu[1]})}); await zz(400); out.stopped=F.seen.size;
          setRun(true); await fresh(); out.real=F.seen.size; out.on=F.on; await fresh(); out.again=F.seen.size;
          const t=[]; const o=toast; const n0=document.querySelector('#modal').classList.contains('show');
          doctorPanel(); analysisCenter(); out.modalOpened=document.querySelector('#modal').classList.contains('show')&&!n0; out.issues=S.issues.length;
          const c=S.P.comps[0]; S.sel={t:'c',id:c.id}; renderSide(); await fresh(); out.live=document.querySelector('#inspLive').innerText; S.sel=null;
          const h=AI.hist.length; CAP.sample=async()=>({text:'x'}); await aiAsk('where is the fault?'); out.ai=AI.hist.length-h; CAP.sample=null; flowUpdate(); out.flow=document.querySelector('#gFlow').innerHTML; return out}""")
        check('turning the dial, one hole twice, or a stopped simulation do not count as measuring', r['first'] == r['dialOnly'] == r['sameHole'] == r['stopped'] == 0, str(r))
        check('a real reading across the faulty part counts once', r['real'] == 1 and r['again'] == 1 and r['on'])
        check('the circuit doctor, analysis centre, live values, current flow and assistant do not give the fault away', not r['modalOpened'] and r['issues'] == 0 and r['live'] == '' and r['ai'] == 0 and r['flow'] == '')
        r = await pg.evaluate("""async()=>{const F=FAULT.cur,p=S.names.B4; switchBoard('B1'); await zz(100); const away={a:!!faultActive(),fab:getComputedStyle(document.querySelector('#faultFab')).display,n:S.netInfo.elements.some(e=>e.p.R===1e9)};
          faultPanel(); const m=document.querySelector('#modal').innerText; faultGo(); await zz(100); return {away,m,back:S.board==='B4'&&S.names.B4===p&&faultActive()===F}}""")
        check('on another board the challenge waits, and can be reopened', not r['away']['a'] and r['away']['fab'] == 'none' and not r['away']['n'] and r['back'], str(r))
        r = await pg.evaluate("""async()=>{const F=FAULT.cur; faultSheet(); const n=document.querySelectorAll('#flTarget option').length; document.querySelector('#flTarget').value=F.options.find(o=>o[0]!==F.target)[0]; document.querySelector('#flGuess').value='open_part'; await faultSubmit(); const R=F.result; closeModal(); return {n,score:R.score,hist:store.get('faults',[]).length}}""")
        check('a wrong answer: at most 5 marks, and the attempt is listed', r['score'] <= 5 and r['hist'] == 11 and r['n'] > 5, str(r))
        r = await pg.evaluate("""async()=>{const f=[];for(const s of [11,11,12,13,14,15]){await start({exp:'halfwave',board:'B4',seed:s});f.push(FAULT.cur.kind+':'+FAULT.cur.target);await faultCancel()}
          expLoad('ledBasic',{},false,'B4'); mutate(P=>{P.bench.ps[0].on=false}); const off=await faultStart({seed:1}); switchBoard('B3'); createProject('empty x'); return {f,off,empty:await faultStart({seed:1})}}""")
        check('the same number gives the same fault; other numbers vary', r['f'][0] == r['f'][1] and len(set(r['f'])) > 2, str(r['f']))
        check('no challenge starts on an unpowered or empty circuit', r['off'] is False and r['empty'] is False)
        await pg.evaluate("faultPanel()"); await pg.select_option('#flCircuit', 'ohm' if await pg.locator('#flCircuit option[value=ohm]').count() else 'ledBasic'); await pg.click('#flGo'); await pg.wait_for_timeout(2500)
        check('started from the panel by hand', await pg.evaluate("!!faultActive()") and await pg.locator('#faultFab').is_visible())
        check('no page errors', not errs, str(errs[:3]))
        await b.close()
    print(f'{len(fails)} failed'); sys.exit(1 if fails else 0)
asyncio.run(main())
