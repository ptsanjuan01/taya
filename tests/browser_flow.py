import asyncio, sys, json
from playwright.async_api import async_playwright
# Usage: python3 tests/browser_flow.py http://localhost:8000/ [screenshot-dir]
# Needs: pip install playwright && playwright install chromium
import os
BASE=(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8000/').rstrip('/')+'/index.html'
OUT=sys.argv[2] if len(sys.argv)>2 else 'screenshots'
os.makedirs(OUT, exist_ok=True)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width':1360,'height':900}, accept_downloads=True)
        pg = await ctx.new_page()
        errs=[]
        pg.on('console', lambda m: errs.append('console: '+m.text) if m.type in ('error','warning') else None)
        pg.on('pageerror', lambda e: errs.append('pageerror: '+str(e)))
        await pg.goto(BASE)
        await pg.wait_for_timeout(800)
        await pg.screenshot(path=f'{OUT}/01-welcome.png')
        await pg.click('#welcomeForm button')
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=f'{OUT}/02-home.png', full_page=True)
        # buy lucky pick ultra
        await pg.click('#lucky'); await pg.click('#buy')
        await pg.wait_for_timeout(2200)
        await pg.screenshot(path=f'{OUT}/03-print.png')
        async with pg.expect_download() as dl:
            await pg.click('#printDownload')
        d = await dl.value; await d.save_as(f'{OUT}/dl-ticket.png'); print('download', d.suggested_filename)
        await pg.click('#printGoDraw'); await pg.wait_for_timeout(400)
        # system 7 manual buy
        await pg.click('[data-sys="7"]')
        for n in [1,5,9,13,22,40,58]: await pg.click(f'#board .num[data-n="{n}"]')
        await pg.click('#buy'); await pg.wait_for_timeout(500); await pg.keyboard.press('Escape')
        print('after 2 buys', await pg.evaluate("[App.s.balance, document.getElementById('blocker').textContent]"))
        await pg.click('#runDraw'); await pg.wait_for_timeout(2500)
        await pg.screenshot(path=f'{OUT}/04-drawing.png')
        await pg.click('#skipBtn'); await pg.wait_for_timeout(600)
        await pg.screenshot(path=f'{OUT}/05-outcome.png', full_page=True)
        # top up via the wallet button
        await pg.click('.wallet-add'); await pg.wait_for_timeout(200)
        await pg.click('#topupChips [data-amt="1000"]'); await pg.screenshot(path=f'{OUT}/16-topup.png')
        await pg.click('#topupGo'); await pg.wait_for_timeout(200)
        print('after topup', await pg.evaluate("[App.s.balance, App.s.topups]"))
        # buy another ticket button
        await pg.click('#lucky'); await pg.click('#buy'); await pg.wait_for_timeout(2000)
        await pg.screenshot(path=f'{OUT}/17-print2.png')
        await pg.click('#printAnother'); await pg.wait_for_timeout(400)
        print('print closed', await pg.evaluate("!document.getElementById('printDialog').open"))
        # digit game 3D buy x2 bet and draw many times to get some wins
        await pg.click('#rail [data-game="3d"]')
        await pg.click('[data-mult="2"]')
        for k in [3,7,1]: await pg.click(f'#board .key[data-key="{k}"]')
        await pg.click('#buy'); await pg.wait_for_timeout(400); await pg.keyboard.press('Escape')
        await pg.screenshot(path=f'{OUT}/06-3d.png', full_page=False)
        await pg.evaluate("App.s.prefs.motion='reduced'")
        await pg.click('#runDraw'); await pg.wait_for_timeout(400)
        # 2D and mega quick plays
        for gid in ['mega','2d','6d','4d']:
            await pg.click(f'#rail [data-game="{gid}"]'); await pg.click('#lucky'); await pg.click('#buy'); await pg.wait_for_timeout(300); await pg.keyboard.press('Escape')
            await pg.click('#runDraw'); await pg.wait_for_timeout(300)
        # many mega tickets for a win
        await pg.click('#rail [data-game="mega"]')
        for i in range(12):
            await pg.click('#lucky'); await pg.click('#buy'); await pg.wait_for_timeout(120); await pg.keyboard.press('Escape')
        await pg.click('#runDraw'); await pg.wait_for_timeout(500)
        await pg.screenshot(path=f'{OUT}/07-mega-outcome.png', full_page=True)
        st = await pg.evaluate("({bal:App.s.balance, spent:App.s.spent, paid:App.s.paid, t:App.s.tickets.length, d:App.s.draws.length, led:App.s.ledger.length})"); print(st)
        await pg.goto(BASE+'#tickets'); await pg.wait_for_timeout(500)
        await pg.screenshot(path=f'{OUT}/08-tickets.png', full_page=True)
        await pg.click('#ticketWall [data-detail]'); await pg.wait_for_timeout(900)
        await pg.screenshot(path=f'{OUT}/09-detail.png'); await pg.keyboard.press('Escape')
        await pg.click('#segHistory'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=f'{OUT}/10-history.png', full_page=True)
        await pg.goto(BASE+'#money'); await pg.wait_for_timeout(500)
        await pg.screenshot(path=f'{OUT}/11-money.png', full_page=True)
        await pg.goto(BASE+'#reality'); await pg.wait_for_timeout(700)
        await pg.screenshot(path=f'{OUT}/12-reality.png', full_page=True)
        await pg.goto(BASE+'#reality'); await pg.wait_for_timeout(400)
        await pg.click('.myths details:nth-of-type(1) summary'); await pg.click('.myths details:nth-of-type(3) summary'); await pg.wait_for_timeout(200)
        print('open myths', await pg.evaluate("document.querySelectorAll('.myths details[open]').length"))
        await pg.locator('.myths').screenshot(path=f'{OUT}/18-myths.png')
        await pg.goto(BASE+'#settings'); await pg.wait_for_timeout(400)
        await pg.screenshot(path=f'{OUT}/13-settings.png', full_page=True)
        # mobile
        m = await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        mp = await m.new_page(); mp.on('pageerror', lambda e: errs.append('m pageerror: '+str(e)))
        await mp.goto(BASE); await mp.wait_for_timeout(500)
        await mp.click('#welcomeForm button'); await mp.wait_for_timeout(300)
        await mp.screenshot(path=f'{OUT}/m1-home.png', full_page=True)
        await mp.goto(BASE+'#reality'); await mp.wait_for_timeout(600)
        await mp.screenshot(path=f'{OUT}/m2-reality.png', full_page=True)
        # sliders reach both ends
        await pg.goto(BASE+'#reality'); await pg.wait_for_timeout(400)
        await pg.focus('#hw'); await pg.keyboard.press('End'); await pg.focus('#hy'); await pg.keyboard.press('End')
        a = await pg.evaluate("[hw.value, hy.value, hwOut.textContent, hyOut.textContent]")
        await pg.keyboard.press('Home'); await pg.focus('#hw'); await pg.keyboard.press('Home')
        b2 = await pg.evaluate("[hw.value, hy.value]"); print('sliders max', a, 'min', b2)
        box = await pg.locator('#hw').bounding_box()
        await pg.mouse.click(box['x']+box['width']-1, box['y']+box['height']/2); v1 = await pg.evaluate('hw.value')
        await pg.mouse.click(box['x']+1, box['y']+box['height']/2); v0 = await pg.evaluate('hw.value'); print('slider click ends', v1, v0)
        await pg.screenshot(path=f'{OUT}/14-reality2.png', full_page=True)
        # V2 migration
        v2 = {"v":2,"initial":5000,"balance":4950,"spent":50,"paid":0,"ceiling":5000,"pauseUntil":0,"clock":1765000000000,"welcomed":True,"lang":"en",
          "tickets":[{"id":"aa11","game":0,"nums":[1,2,3,4,5,6],"cost":25,"mult":1,"status":"pending","date":1765000000000,"drawAt":1765026000000},
                     {"id":"bb22","game":8,"nums":[4,19],"cost":24,"mult":2,"status":"lost","date":1765000000000,"drawAt":1765010000000,"result":[3,3],"prize":0,"drawId":"x1"}],
          "draws":[{"id":"x1","game":8,"result":[3,3],"at":1765010000000,"tiers":[]}],"events":[5000,4975,4951],"jackpots":{}}
        c2 = await b.new_context(viewport={'width':1280,'height':800})
        await c2.add_init_script("localStorage.setItem('lottoRealityV2', %s)" % json.dumps(json.dumps(v2)))
        p2 = await c2.new_page(); p2.on('pageerror', lambda e: errs.append('mig pageerror: '+str(e)))
        await p2.goto(BASE); await p2.wait_for_timeout(500)
        print('migrated', await p2.evaluate("[App.s.tickets.map(t=>t.game).join(','), App.note, document.getElementById('loadNote').hidden, !!document.getElementById('welcome').open]"))
        await p2.goto(BASE+'#tickets'); await p2.wait_for_timeout(400)
        await p2.screenshot(path=f'{OUT}/15-migrated.png')
        print('ERRORS', json.dumps(errs, indent=1))
        await b.close()
asyncio.run(main())
