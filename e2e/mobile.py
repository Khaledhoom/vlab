"""The lab on a phone (390×844, touch): the library drawer opens, and every slider takes an exact typed value —
tap the value beside it, type "2k", "25", "250m" — so a setting from an experiment's steps can be made exactly.
Out-of-range values are refused with a message and the old value kept.
usage: python3 e2e/mobile.py <lab page URL>"""
import asyncio, sys
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'dist/index.html'
fails = []
def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f' — {info}' if info and not ok else ''))
    if not ok: fails.append(name)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(800); await pg.evaluate('closeModal()')
        await pg.evaluate("switchBoard('B4'); libTab='power'; renderLib(); toggleDrawer('#left')"); await pg.wait_for_timeout(600)
        async def type_into(text, value, nth=0):
            lab = pg.locator('label', has_text=text).filter(has=pg.locator('input[type=range]')).nth(nth)
            for _ in range(5):                                  # the panel redraws after each change: take the fresh label
                try:
                    await lab.scroll_into_view_if_needed(timeout=1000); await pg.wait_for_timeout(150); bb = await lab.bounding_box()
                    if bb: break
                except Exception: pass
                await pg.wait_for_timeout(300)
            await pg.touchscreen.tap(bb['x'] + 24, bb['y'] + 8)
            opened = await pg.locator('input.exact').count() == 1
            if opened: await pg.fill('input.exact', value); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(250)
            return opened
        await pg.evaluate("toggleDrawer('#left'); toggleDrawer('#right'); sfgSet('on', true); sfgSet('kind', 'square')"); await pg.wait_for_timeout(500)
        for k in ['2', 'kHz']: await pg.locator('#sfgCard .sfgk', has_text=k).first.tap(); await pg.wait_for_timeout(150)
        check('the SFG-1013 keypad works by touch: 2 kHz', await pg.evaluate('S.P.bench.fg.f') == 2000, str(await pg.evaluate('S.P.bench.fg.f')))
        check('tapping a value opens an exact-value box', await type_into('DUTY = ', '25'))
        check('duty typed in % → 0.25', await pg.evaluate('S.P.bench.fg.duty') == 0.25, str(await pg.evaluate('S.P.bench.fg.duty')))
        await pg.evaluate("toggleDrawer('#right'); toggleDrawer('#left')"); await pg.wait_for_timeout(500)
        await type_into('V set = ', '12.5'); check('supply voltage exactly 12.5 V', await pg.evaluate('S.P.bench.ps[0].v') == 12.5)
        await type_into('I limit = ', '250m'); check('current limit with an SI prefix: 250m → 0.25 A', await pg.evaluate('S.P.bench.ps[0].i') == 0.25)
        await type_into('V set = ', '٩'); check('Arabic digits are read: ٩ → 9 V', await pg.evaluate('S.P.bench.ps[0].v') == 9)
        await type_into('V set = ', '99')
        check('an out-of-range value is refused with a message and the old value kept',
              await pg.evaluate('S.P.bench.ps[0].v') == 9 and ('المدى' in (t := await pg.inner_text('#toast')) or 'range' in t))
        check('no page errors', not errs, '; '.join(errs))
        await b.close()

asyncio.run(main())
print('all passed' if not fails else f'{len(fails)} failed'); sys.exit(1 if fails else 0)
