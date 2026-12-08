import asyncio, json
from playwright.async_api import async_playwright
import sys, os
B=(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8000/').rstrip('/')+'/index.html'
OUT=sys.argv[2] if len(sys.argv)>2 else 'screenshots'
os.makedirs(OUT, exist_ok=True)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={'width':1300,'height':900}, accept_downloads=True)
        pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
        await pg.goto(B); await pg.wait_for_timeout(400); await pg.click('#welcomeForm button')
        await pg.evaluate("App.s.prefs.motion='reduced'")
        await pg.click('#rail [data-game="3d"]')
        for k in [1,2,3]: await pg.click(f'#board .key[data-key="{k}"]')
        await pg.click('#buy'); await pg.wait_for_timeout(1500)
        async with pg.expect_download() as dl: await pg.click('#printDownload')
        d=await dl.value; await d.save_as(f'{OUT}/claim-ticket.png')
        await pg.keyboard.press('Escape')
        # second ticket, never downloaded (for the reference-number path)
        for k in [1,2,3]: await pg.click(f'#board .key[data-key="{k}"]')
        await pg.click('#buy'); await pg.wait_for_timeout(500); await pg.keyboard.press('Escape')
        # rig only the drawn digits to 1-2-3 for this test
        await pg.evaluate("(()=>{let i=0;const real=LR.rng.int;LR.rng.int=(n)=> n===10 ? [1,2,3][i++%3] : real(n);})()")
        await pg.click('#runDraw'); await pg.wait_for_timeout(500)
        print('statuses', await pg.evaluate("App.s.tickets.map(t=>t.status+':'+t.prize)"), 'bal', await pg.evaluate('App.s.balance'))
        # claim from the draw result
        await pg.click('#outcome [data-collect-all]'); await pg.wait_for_timeout(300)
        print('collect disabled before upload', await pg.evaluate("claimGo.disabled"))
        await pg.set_input_files('#claimFile', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'taya-logo-original.png')); await pg.wait_for_timeout(300)
        print('wrong file ->', await pg.evaluate("[claimMsg.innerText, claimManual.hidden, claimGo.disabled]"))
        await pg.set_input_files('#claimFile', f'{OUT}/claim-ticket.png'); await pg.wait_for_timeout(300)
        print('right file ->', await pg.evaluate("[claimMsg.innerText, claimGo.textContent]"))
        ref = await pg.evaluate("LR.ticketRef(App.s.tickets[1])")
        await pg.fill('#claimRef', ref.lower()); await pg.click('#claimManualForm button'); await pg.wait_for_timeout(200)
        print('by reference ->', await pg.evaluate("[claimMsg.innerText, claimGo.textContent]"))
        await pg.screenshot(path=f'{OUT}/claim.png')
        await pg.click('#claimGo'); await pg.wait_for_timeout(300)
        print('after collect', await pg.evaluate("[App.s.balance, App.s.paid, App.s.tickets.map(t=>t.status).join()]"))
        # presenting an already-collected ticket
        await pg.goto(B+'#tickets'); await pg.wait_for_timeout(300)
        await pg.evaluate("App.collect(App.s.tickets.map(t=>t.id))")
        print('nothing to claim -> dialog open?', await pg.evaluate("claimDialog.open"))
        print('ERRORS', errs)
        await b.close()
asyncio.run(main())
