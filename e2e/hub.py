"""The learning hub works offline: calculators give the right numbers, glossary and laws search, the notification bell
counts unread notices, media links are parsed safely and play in the floating / split player, sounds can be muted,
the about page names the owners, and the new parts (SCR, TRIAC, priority encoder) are in the library.
usage: python3 e2e/hub.py <lab page URL>"""
import asyncio, sys
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'dist/index.html'
fails = []
def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f' — {info}' if info and not ok else ''))
    if not ok: fails.append(name)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/*', lambda r: r.abort() if r.request.url.startswith('https://') else r.continue_())   # offline: nothing external loads
        await pg.goto(URL); await pg.wait_for_timeout(800); await pg.evaluate('closeModal()')
        out = await pg.evaluate("""(()=>{calcPanel(); const set=(o)=>{Object.entries(o).forEach(([i,v])=>document.getElementById(i).value=v); calcRun()}, t=k=>$('#o_'+k).textContent;
          set({cV:'12',cR:'4.7k'}); const a=t('ohm'); set({cV:'',cR:'',cI:'2m',cP:'10m'}); const b=t('ohm'); set({xf:'50',xC:'10u',xL:'1'}); const x=t('x');
          set({aR:'100',aL:'0.1',aC:'10u',af:'50',aV:'230'}); const ac=t('ac'); set({tR:'10k',tC:'100n'}); const tau=t('tau'); set({dV:'12',d1:'1k',d2:'2k'}); const dv=t('div'); set({lV:'5',lF:'2',lI:'10m'}); const led=t('led'); set({rv:'470'}); const rc=t('code');
          return {a,b,x,ac,tau,dv,led,rc}})()""")
        check('Ohm calculator: 12 V on 4.7 kΩ → 2.55 mA, 30.6 mW', '2.55 mA' in out['a'] and '30.6 mW' in out['a'], out['a'])
        check('Ohm calculator from I and P: 2 mA, 10 mW → 5 V, 2.5 kΩ', 'V = 5 V' in out['b'] and '2.5 kΩ' in out['b'], out['b'])
        check('Reactance at 50 Hz: XC(10 µF) = 318 Ω, XL(1 H) = 314 Ω', '318' in out['x'] and '314' in out['x'], out['x'])
        check('Series RLC at 50 Hz (100 Ω, 0.1 H, 10 µF): |Z| = 304 Ω, φ = −70.8°, capacitive', 'Z = 304 Ω' in out['ac'] and '-70.8°' in out['ac'] and ('سعوي' in out['ac'] or 'capacitive' in out['ac']), out['ac'])
        check('RC: τ = 1 ms, fc = 159 Hz', '1 ms' in out['tau'] and '159' in out['tau'], out['tau'])
        check('Voltage divider 12 V, 1k/2k → 8 V', 'Vout = Vin·R2/(R1+R2) = 8 V' in out['dv'], out['dv'])
        check('LED resistor (5−2)/10 mA = 300 Ω', '300 Ω' in out['led'], out['led'])
        check('Colour code 470 Ω: yellow violet brown', out['rc'].startswith('أصفر · بنفسجي · بني') or out['rc'].startswith('yellow · violet · brown'), out['rc'])
        g = await pg.evaluate("glossPanel(); const n=document.querySelectorAll('#modalB tr').length; HUB.gq='MOSFET'; glossPanel(); const m=document.querySelectorAll('#modalB tr').length; HUB.gq=''; glossPanel('laws'); [n, m, document.querySelectorAll('#modalB tr').length]")
        check('Glossary lists 60+ terms and search narrows it; laws library lists 25', g[0] > 60 and g[1] == 2 and g[2] == 26, str(g))
        await pg.evaluate("CONTENT.notices=[{id:'x1',title:'a',text:'b',to:['trainee'],at:1,by:'o',archived:false},{id:'x2',title:'c',text:'d',to:['trainee'],at:2,by:'o',archived:false}]; renderHubBtn()")
        before = await pg.inner_text('#bellN'); await pg.evaluate("noticesPanel()"); after = await pg.evaluate("$('#bellN').style.display")
        check('Bell counts unread notices and clears once read', before == '2' and after == 'none', f'{before} {after}')
        parse = await pg.evaluate("['https://youtu.be/abcdefghijk?t=30','https://vimeo.com/123456','https://x.test/a.mp4','https://example.com/page','http://youtu.be/abcdefghijk','javascript:alert(1)'].map(u=>{const m=mediaParse(u);return m?m.kind+':'+m.src:null})")
        check('Media links: YouTube (no-cookie, start time), Vimeo, direct file, other page, and refusal of http/javascript',
              parse[0] == 'yt:https://www.youtube-nocookie.com/embed/abcdefghijk?rel=0&start=30' and parse[1] == 'vimeo:https://player.vimeo.com/video/123456' and parse[2].startswith('file:') and parse[3].startswith('link:') and parse[4] is None and parse[5] is None, str(parse))
        await pg.evaluate("mediaPlay('https://vimeo.com/123456','v')"); await pg.wait_for_timeout(300)
        fr = await pg.evaluate("(()=>{const f=$('#mPlayer iframe'); return [f.getAttribute('sandbox'), f.getAttribute('referrerpolicy')]})()")
        check('The player is sandboxed and sends no full referrer', 'allow-scripts' in fr[0] and 'allow-top-navigation' not in fr[0] and fr[1] == 'strict-origin-when-cross-origin', str(fr))
        await pg.evaluate("mediaDock('split')"); sp = await pg.evaluate("[document.body.classList.contains('msplitOn'), $('#mPlayer').classList.contains('msplit')]")
        await pg.evaluate("mediaDock('min')"); mn = await pg.evaluate("$('#mPlayer').classList.contains('mmin')")
        await pg.evaluate("mediaClose()"); gone = await pg.evaluate("!$('#mPlayer') && !document.body.classList.contains('msplitOn')")
        check('Split view, minimise and close work; the lab stays usable', all(sp) and mn and gone, f'{sp} {mn} {gone}')
        hist = await pg.evaluate("hGet('hist',[]).map(x=>x.url)"); check('Watch history keeps the played link', hist[:1] == ['https://vimeo.com/123456'], str(hist))
        await pg.evaluate("store.set('mute',false); toggleMute()"); check('Sounds can be muted', await pg.evaluate("store.get('mute',false)") is True)
        await pg.evaluate("aboutProject()"); ab = await pg.inner_text('#modalB')
        check('About page names both owners and the version', 'راكان بن علي معيدي' in ab and 'علي بن خالد' in ab and ('الإصدار' in ab or 'Version' in ab), ab[:200])
        check('No «التطبيقية» left in the college name', await pg.evaluate("IDENT.ar.college") == 'الكلية التقنية بالرياض')
        check('SCR, TRIAC and the priority encoder are in the parts library', await pg.evaluate("['SCR','TRIAC','ENC83'].every(k=>PARTS[k])"))
        cp = await pg.evaluate("""(()=>{const g=S.sockets.filter(x=>x.kind==='grid'), a=g[40], b=g.find(x=>Math.abs(x.y-a.y)<1 && Math.abs(x.x-a.x-2*BOARDS[S.board].pitch)<1);
          mutate(P=>P.comps.push({id:'cx',type:'R',pins:[a.id,b.id],p:{...partDefaults('R'),R:4700}})); S.sel={t:'c',id:'cx'};
          document.dispatchEvent(new KeyboardEvent('keydown',{key:'c',ctrlKey:true})); document.dispatchEvent(new KeyboardEvent('keydown',{key:'v',ctrlKey:true}));
          const n=S.P.comps.filter(c=>c.type==='R'); return [n.length, n.map(c=>c.p.R).join(','), new Set(n.flatMap(c=>c.pins)).size]})()""")
        check('Ctrl+C / Ctrl+V pastes a copy of the part with its value on free holes', cp == [2, '4700,4700', 4], str(cp))
        check('no page errors', not errs, '; '.join(errs[:3]))
        await b.close()
    print('ALL PASSED' if not fails else f'{len(fails)} FAILED'); sys.exit(1 if fails else 0)
asyncio.run(main())
