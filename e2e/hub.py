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
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); pg = await b.new_page(viewport={'width': 1440, 'height': 900})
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
        parse = await pg.evaluate("['https://youtu.be/abcdefghijk?t=30','https://vimeo.com/123456','https://x.test/a.mp4','https://example.com/page','http://youtu.be/abcdefghijk','javascript:alert(1)','https://x.test/song.mp3','blob:null/abc'].map(u=>{const m=mediaParse(u);return m?m.kind+':'+m.src:null})")
        check('Media links: YouTube (no-cookie, start time), Vimeo, direct file, other page, and refusal of http/javascript',
              parse[0] == 'yt:https://www.youtube-nocookie.com/embed/abcdefghijk?rel=0&enablejsapi=1&start=30' and parse[1] == 'vimeo:https://player.vimeo.com/video/123456' and parse[2].startswith('file:') and parse[3].startswith('link:') and parse[4] is None and parse[5] is None and parse[6] == 'audio:https://x.test/song.mp3' and parse[7] is None, str(parse))
        # a local audio file: a 20 s WAV made in the page, played from the device (never uploaded), with speed and seeking
        loc = await pg.evaluate("""(async()=>{const sr=8000,n=sr*20,b=new ArrayBuffer(44+n*2),v=new DataView(b),w=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));
          w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
          for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.sin(i/8)*8000,true);
          mediaLocal(new File([b],'tone.wav',{type:'audio/wav'})); const a=$('#mPlayer audio'); await new Promise(r=>a.readyState>=1?r():a.addEventListener('loadedmetadata',r));
          mediaRate(1.5); a.pause(); a.currentTime=2; mediaSeek(10); await new Promise(r=>setTimeout(r,200));
          return [Math.round(a.duration), a.playbackRate, Math.round(a.currentTime), hGet('hist',[]).some(h=>h.url.startsWith('blob:')), $('#mPlayer').classList.contains('maudio')]})()""")
        check('A local audio file plays inside the lab: length read, speed 1.5×, +10 s seek, not kept in history', loc == [20, 1.5, 12, False, True], str(loc))
        await pg.evaluate("mediaFail('https://www.youtube.com/watch?v=abcdefghijk', hTx('صاحب هذا المقطع منع تشغيله داخل المواقع الأخرى. يمكنك فتحه على YouTube.','x'))")
        fl = await pg.evaluate("[$('#mPlayer .mfail p').textContent, !!$('#mPlayer .mfail button')]")
        check('A video that refuses embedding shows a clear message and an «open on its site» button', 'منع' in fl[0] and fl[1], str(fl))
        await pg.evaluate("CONTENT.media=[{url:'https://vimeo.com/1',title:'a'},{url:'https://vimeo.com/2',title:'b'}]; mediaQueue('lib')"); q1 = await pg.evaluate("[MEDIA.qi, $('#mTitle').textContent]")
        await pg.evaluate("mediaNext(1)"); q2 = await pg.evaluate("[MEDIA.qi, $('#mTitle').textContent, $('#mPlayer .mctl').textContent.includes('2/2')]")
        check('Play all: the library plays as a list, next goes to the second item', q1 == [0, 'a'] and q2 == [1, 'b', True], f'{q1} {q2}')
        await pg.evaluate("mediaClose()")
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
        check('About page names both owners and the version', 'م. راكان بن علي معيدي' in ab and 'م. علي بن خالد' in ab and ('الإصدار' in ab or 'Version' in ab), ab[:200])
        idn = await pg.evaluate("[IDENT.ar.brand, IDENT.owners.join('|'), IDENT.copyright, document.body.innerText.includes('الكلية التقنية')]")
        check('Identity: VEL 2026, owners as م., copyright VEL 2026, no college name on the page', idn[0] == 'VEL 2026' and idn[1] == 'م. راكان بن علي معيدي|م. علي بن خالد حُمدي' and idn[2] == 'Copyright © VEL 2026 — All Rights Reserved.' and not idn[3], str(idn))
        check('SCR, TRIAC and the priority encoder are in the parts library', await pg.evaluate("['SCR','TRIAC','ENC83'].every(k=>PARTS[k])"))
        cp = await pg.evaluate("""(()=>{const g=S.sockets.filter(x=>x.kind==='grid'), a=g[40], b=g.find(x=>Math.abs(x.y-a.y)<1 && Math.abs(x.x-a.x-2*BOARDS[S.board].pitch)<1);
          mutate(P=>P.comps.push({id:'cx',type:'R',pins:[a.id,b.id],p:{...partDefaults('R'),R:4700}})); S.sel={t:'c',id:'cx'};
          document.dispatchEvent(new KeyboardEvent('keydown',{key:'c',ctrlKey:true})); document.dispatchEvent(new KeyboardEvent('keydown',{key:'v',ctrlKey:true}));
          const n=S.P.comps.filter(c=>c.type==='R'); return [n.length, n.map(c=>c.p.R).join(','), new Set(n.flatMap(c=>c.pins)).size]})()""")
        check('Ctrl+C / Ctrl+V pastes a copy of the part with its value on free holes', cp == [2, '4700,4700', 4], str(cp))
        fl = await pg.evaluate("""(async()=>{expLoad('vdiv',{},false,'B1'); closeModal(); store.set('flow',true); setRun(true); await new Promise(r=>setTimeout(r,2600));
          const w=S.P.wires.find(w=>w.a==='bP1p'), path=[...document.querySelectorAll('#gFlow path')], first=path.length;
          const d=wirePath(w,false), shown=path.some(p=>p.getAttribute('d')===d);   // drawn from the + terminal into the circuit
          toggleFlow(); const off=document.querySelectorAll('#gFlow path').length; toggleFlow(); setRun(false); const stopped=document.querySelectorAll('#gFlow path').length;
          return [first, shown, off, stopped]})()""")
        check('Current flow: dots on every carrying lead and part, leaving the supply\'s + terminal; the button hides them; none after Stop', fl[0] >= 5 and fl[1] and fl[2] == 0 and fl[3] == 0, str(fl))
        check('no page errors', not errs, '; '.join(errs[:3]))
        await b.close()
    print('ALL PASSED' if not fails else f'{len(fails)} FAILED'); sys.exit(1 if fails else 0)
asyncio.run(main())
