"""Import/load validation: every saved or imported project is rebuilt; parts and wires must sit on real sockets of
that board, values must be inside engineering limits, instrument leads must be on the board; valid projects survive
unchanged. usage: python3 e2e/import_guard.py <page-url>"""
import asyncio, sys, json
from playwright.async_api import async_playwright
fails = 0
def check(name, ok, info=''):
    global fails; fails += not ok; print(('PASS ' if ok else 'FAIL ') + name + (f' — {info}' if info else ''))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(sys.argv[1]); await pg.wait_for_timeout(600); await pg.evaluate("closeModal()")
        # 1) a rich valid project on every board survives sanitising byte for byte
        rt = await pg.evaluate("""(()=>{const out={};for(const b of Object.keys(BOARDS)){switchBoard(b);S.P=emptyProject(b);const sk=S.sockets.filter(s=>s.kind!=='bench');
          startPlace('R');placePin(sk[5].id);placePin(sk[9].id);S.P.comps.at(-1).p.R=4700;startPlace('LED');placePin(sk[12].id);placePin(sk[15].id);
          S.P.wires.push({id:'w9',color:'#d32f2f',a:sk[1].id,b:sk[2].id,type:'banana',len:'l',bend:30});Object.assign(S.P.inst.M1,{dial:'VDC',red:sk[5].id,black:sk[9].id});
          S.P.inst.SC.ch[0].tip=sk[12].id;S.P.inst.SC.ch[0].clip=sk[15].id;S.P.bench.fg.kind='square';S.P.bench.ps[0].v=12;
          const canon=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(x=>[x,v[x]])):v);const a=JSON.stringify(S.P);out[b]=canon(JSON.parse(a))===canon(sanitizeProject(JSON.parse(a),b))}return out})()""")
        check('valid projects survive unchanged on all boards', all(rt.values()), json.dumps(rt))
        # 2) a hostile / broken file on Board 4
        await pg.evaluate("switchBoard('B4');S.P=emptyProject('B4');renderAll()")
        bad = {"board": "B4", "seq": 9, "comps": [
            {"id": "ok1", "type": "R", "pins": ["1-c10", "1-c14"], "p": {"R": 2200}},
            {"id": "off", "type": "R", "pins": ["1-c10", "9-z99"], "p": {"R": 100}},
            {"id": "dup", "type": "R", "pins": ["1-c10", "1-c10"], "p": {}},
            {"id": "cnt", "type": "BC547", "pins": ["1-c20", "1-c21"], "p": {}},
            {"id": "neg", "type": "R", "pins": ["1-c30", "1-c34"], "p": {"R": -50, "P": 1e300}},
            {"id": "str", "type": "R", "pins": ["1-c40", "1-c44"], "p": {"R": "1e3", "evil": 5, "__proto__": {"x": 1}}},
            {"id": "ok1", "type": "R", "pins": ["2-c10", "2-c14"], "p": {}},
            {"id": "led", "type": "LED", "pins": ["1-h10", "1-h14"], "p": {"IS": 0, "N": 99, "Imax": 0.02}},
            {"id": "x\" onload=\"alert(1)", "type": "R", "pins": ["1-c50", "1-c54"], "p": {}}],
          "wires": [{"id": "w1", "color": "#d32f2f", "a": "bP1p", "b": "pV1", "type": "banana"},
                    {"id": "w2", "color": "#d32f2f", "a": "pV1", "b": "pV1"},
                    {"id": "w3", "color": "red;x:expression(1)", "a": "pV1", "b": "1TP3"},
                    {"id": "w4", "color": "#000", "a": "pV1", "b": "nowhere"},
                    {"id": "w5", "color": "#000", "a": "1TP3", "b": "1-a10", "type": "laser"},
                    {"id": "w6", "color": "#000", "a": "1TP3", "b": "1-a10", "bend": 9999}],
          "inst": {"M1": {"model": "F117", "dial": "NUKE", "jack": "Z", "red": "ghost", "black": "1-b10"},
                   "SC": {"tdiv": 7, "hpos": 1e9, "ch": [{"tip": "nowhere", "clip": "1-b14", "vdiv": 123, "probe": 3, "cpl": "XX", "pos": 99}, {}], "trig": {"level": 1e99}}},
          "bench": {"ps": [{"v": 1e9, "i": -4, "on": True}, {"v": 5}], "fg": {"f": 0, "vpp": 500, "kind": "plasma"}, "ac": {"v": 9999}}}
        r = await pg.evaluate("(t)=>{let msg=null;const o=toast;window.toast=m=>{msg=m};importText(t);window.toast=o;if(msg&&/Invalid/.test(msg))return {err:msg};return JSON.parse(JSON.stringify({comps:S.P.comps,wires:S.P.wires,M1:S.P.inst.M1,SC:S.P.inst.SC,bench:S.P.bench}))}", json.dumps(bad))
        if 'err' in r: print('import failed:', r); sys.exit(1)
        ids = [c['id'] for c in r['comps']]
        check('valid part kept', 'ok1' in ids and r['comps'][ids.index('ok1')]['p']['R'] == 2200)
        check('pin off the board → part dropped', 'off' not in ids)
        check('two pins in one socket → part dropped', 'dup' not in ids)
        check('wrong pin count → part dropped', 'cnt' not in ids)
        check('duplicate id → second copy dropped', ids.count('ok1') == 1)
        check('markup in id → part dropped', not any('onload' in i for i in ids))
        neg = next(c for c in r['comps'] if c['id'] == 'neg')['p']
        check('negative R and absurd P replaced by defaults', neg == {'R': 1000, 'P': 0.25}, str(neg))
        st = next(c for c in r['comps'] if c['id'] == 'str')['p']
        check('string number and unknown keys rejected', st == {'R': 1000, 'P': 0.25}, str(st))
        led = next(c for c in r['comps'] if c['id'] == 'led')['p']
        check('model constants outside physical range rejected (IS=0, N=99)', led['IS'] > 0 and led['N'] < 10, f"IS={led['IS']} N={led['N']}")
        wid = [w['id'] for w in r['wires']]
        check('wires: valid kept; self-loop, bad colour, off-board end, unknown type dropped', wid == ['w1', 'w6'], str(wid))
        check('out-of-range wire bend reset', r['wires'][-1].get('bend') == 120 or r['wires'][-1].get('bend') == 0, str(r['wires'][-1]))
        m = r['M1']; check('meter: unknown dial/jack reset, off-board lead removed', m['dial'] == 'OFF' and m['jack'] == 'V' and m['red'] is None and m['black'] == '1-b10', str({k: m[k] for k in ('dial', 'jack', 'red', 'black')}))
        sc = r['SC']; c0 = sc['ch'][0]
        check('scope: tdiv/vdiv/probe/coupling/position/levels forced to real settings', sc['tdiv'] in (1e-3,) and abs(sc['hpos']) <= 5 * sc['tdiv'] and c0['tip'] is None and c0['clip'] == '1-b14' and c0['probe'] == 10 and c0['cpl'] == 'DC' and c0['pos'] == 0 and abs(sc['trig']['level']) <= 1e4, json.dumps({'tdiv': sc['tdiv'], 'hpos': sc['hpos'], 'ch0': c0, 'lvl': sc['trig']['level']}))
        bn = r['bench']; check('bench: voltages, currents and frequencies kept in instrument range', bn['ps'][0]['v'] <= 60 and bn['ps'][0]['i'] > 0 and 0.01 <= bn['fg']['f'] and bn['fg']['vpp'] <= 40 and bn['fg']['kind'] == 'sine' and bn['ac']['v'] <= 300, json.dumps({'ps0': bn['ps'][0], 'fg': bn['fg'], 'ac': bn['ac']}))
        # 3) inspector refuses values outside the range with a message
        await pg.evaluate("S.sel={t:'c',id:'ok1'};renderSide();setParam('ok1','R','1e15')")
        check('inspector: R = 1e15 refused', await pg.evaluate("S.P.comps.find(c=>c.id==='ok1').p.R") == 2200)
        check('no page errors', not errs, str(errs[:2]))
        await b.close()
    print(f"{'all' if not fails else fails} {'passed' if not fails else 'failed'}"); sys.exit(1 if fails else 0)
asyncio.run(main())
