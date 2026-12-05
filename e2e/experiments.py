"""Every experiment of the library, in a real browser: build it on Board 4, run the simulator, and require the simulated
values to match the theoretical ones within each experiment's tolerance. Also checks the build is valid (survives the
project validator unchanged) and draws without page errors.
usage: python3 e2e/experiments.py <page-url>"""
import asyncio, sys
from playwright.async_api import async_playwright
URL = sys.argv[1]; fails = []
def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f' — {info}' if info else ''))
    if not ok: fails.append(name)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1400, 'height': 900}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(800); await pg.evaluate("closeModal()")
        ids = await pg.evaluate("EXP_LIB.map(e=>e.id)")
        for i in ids:
            info = await pg.evaluate("""(id)=>{expLoad(id);const P=S.P,E=expById(id);
              const same=JSON.stringify(sanitizeProject(JSON.parse(JSON.stringify(P)),'B4').comps)===JSON.stringify(P.comps);
              return {n:P.comps.length,want:E.parts.length,w:P.wires.length,same,board:S.board}}""", i)
            ok_build = info['n'] == info['want'] and info['same'] and info['board'] == 'B4'
            await pg.evaluate("setRun(true)"); await pg.wait_for_timeout(2600)
            r = await pg.evaluate("(id)=>expResults(id).map(x=>({l:x.l.en,th:x.th,sim:x.sim,ok:x.ok}))", i)
            await pg.evaluate("setRun(false)")
            detail = '; '.join(f"{x['l']}: theory {x['th']:.4g} sim {x['sim'] if x['sim'] is None else round(x['sim'], 4)}" for x in r)
            check(f'{i}: builds on Board 4 ({info["n"]} parts, {info["w"]} wires) and matches theory', ok_build and all(x['ok'] for x in r), detail)
        # experiment page: video slot, diagram, wiring table, theory, compare after running
        await pg.evaluate("expLoad('vdiv');setRun(true)"); await pg.wait_for_timeout(1500); await pg.evaluate("expPage('vdiv')")
        txt = await pg.inner_text('#modalB')
        check('experiment page: goal, equipment, components, steps, wiring table, theory, laws, mistakes, questions', all(x in txt for x in ['الهدف', 'الأدوات المطلوبة', 'العناصر المطلوبة', 'خطوات التنفيذ', 'جدول التوصيل', 'النتائج المتوقعة', 'القوانين المستخدمة', 'أخطاء شائعة', 'أسئلة تدريبية']))
        check('experiment page: honest video slot (no fake video) and a circuit diagram', 'لا يوجد مقطع فيديو أصلي' in txt and await pg.locator('#modalB .schwrap svg').count() == 1)
        await pg.click('#modalB button:has-text("قارن النتائج")'); await pg.wait_for_timeout(300)
        cmp = await pg.inner_text('#expCmp'); check('compare shows theory vs simulation, within tolerance', 'النظرية مقابل المحاكاة' in cmp and '✔' in cmp and '✖' not in cmp, cmp[:120])
        await pg.evaluate("setRun(false);closeModal()")
        # tutorials centre
        n = await pg.evaluate("tutItems().reduce((a,x)=>(a[x.kind]=(a[x.kind]||0)+1,a),{})")
        check('tutorials centre lists site usage, 4 boards, every part and every experiment', n.get('board') == 4 and n.get('part') == await pg.evaluate('Object.keys(PARTS).length') and n.get('exp') == len(ids) and n.get('use', 0) >= 10, str(n))
        await pg.evaluate("tutorials('part');tutorials.q='LED';tutorials()"); t2 = await pg.inner_text('#modalB')
        check('tutorials search filters by name', 'LED' in t2 and 'مقاومة كربونية' not in t2)
        await pg.evaluate("tutorials.q='';tutPart('NE555')"); t3 = await pg.inner_text('#modalB')
        check('component tutorial: function, pins, connection, laws, uses, mistakes + type note', all(x in t3 for x in ['الوظيفة', 'الأطراف', 'طريقة التوصيل', 'القوانين', 'الاستخدامات', 'أخطاء شائعة', 'RESET']))
        await pg.evaluate("tutBoard('B4')"); t4 = await pg.inner_text('#modalB')
        check('board tutorial: description, components, examples, wiring mistakes', all(x in t4 for x in ['مكوناته', 'أمثلة تطبيقية', 'أخطاء التوصيل الشائعة']), t4[:80])
        await pg.evaluate("tutUse('parts')"); check('site-usage tutorial opens', 'حذف' in await pg.inner_text('#modalB'))
        await pg.evaluate("closeModal()")
        # AI assistant: direct commands answered locally with a button; deleting commands confirm before acting
        loc = await pg.evaluate("aiLocal('أفرغ البورد')"); check('“أفرغ البورد” is understood without the model', loc is not None and '[[ACTION:clear]]' in loc)
        html = await pg.evaluate("aiFmt('خطوة\\n[[ACTION:clear]]\\n[[ACTION:exp:ohm]]\\n[[ACTION:evil:x]]\\n<img src=x onerror=alert(1)>')")
        check('assistant actions render as buttons; unknown actions and HTML are dropped/escaped', 'aiAction(\'clear\')' in html and 'aiAction(\'exp:ohm\')' in html and 'evil' not in html and '<img' not in html)
        await pg.evaluate("expLoad('ohm');aiAction('clear')"); conf = await pg.inner_text('#modalB')
        check('clear command asks for confirmation before deleting', 'هل أنت متأكد من رغبتك في تفريغ البورد بالكامل' in conf and await pg.evaluate("S.P.comps.length") == 1)
        await pg.evaluate("closeModal()")
        ctx = await pg.evaluate("circuitContext()"); check('assistant sees section, loaded experiment with theory vs simulation, and doctor findings', 'Loaded experiment: ohm' in ctx and 'Circuit doctor findings' in ctx and 'Open section' in ctx)
        check('no page errors', not errs, '; '.join(errs)[:300])
        await b.close()
    sys.exit(1 if fails else 0)
asyncio.run(main())
