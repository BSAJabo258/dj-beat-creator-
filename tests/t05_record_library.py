import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
from _common import URL,DIST_URL,CHROME,out
import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    ctx=await b.new_context(viewport={'width':1280,'height':800},accept_downloads=True);pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:250]))
    await pg.goto(URL);await pg.wait_for_timeout(800)
    await pg.evaluate("BC16_splash.end()");await pg.wait_for_timeout(1100)
    await pg.evaluate("document.querySelector('[data-w=\"skip\"]')&&document.querySelector('[data-w=\"skip\"]').click()")
    await pg.evaluate("document.querySelector('.gear[data-m=\"td1\"] [data-act=\"demo\"]').click()");await pg.wait_for_selector('#smartCard',timeout=300000)
    await pg.evaluate("document.querySelector('#smartCard .scX').click()");await pg.evaluate("goPage('pads')");await pg.wait_for_timeout(500)
    # record: start, play pads, stop
    await pg.evaluate("document.getElementById('gRec').click()")
    for j in range(4):
      await pg.evaluate(f"DBC_OS.hear({{k:'pad',b:0,j:{j}}})");await pg.wait_for_timeout(450)
    await pg.wait_for_timeout(600)
    async with pg.expect_download(timeout=15000) as d:
      await pg.evaluate("document.getElementById('gRec').click()")
    dl=await d.value;print('download:',dl.suggested_filename);await dl.save_as(out('take_test.wav'))
    print('lib',await pg.evaluate("BC16_lib.list().then(a=>a.map(x=>[x.kind,x.name,x.size]))"))
    # kit save -> project
    await pg.evaluate("BC16_build.open()");await pg.wait_for_timeout(400)
    await pg.evaluate("BC16_build.tapSrc(0);BC16_build.tapCust(0);BC16_build.tapSrc(1);BC16_build.tapCust(1);document.getElementById('bldName').value='Flint Test'")
    await pg.evaluate("BC16_build.save()");await pg.wait_for_timeout(2500)
    L=await pg.evaluate("BC16_lib.list().then(a=>a.map(x=>[x.kind,x.name,x.size]))");print('lib2',L)
    await pg.evaluate("BC16_build.close();BC16_lib.open()");await pg.wait_for_timeout(500);await pg.screenshot(path=out('lib.png'))
    print(errs);await b.close()
asyncio.run(main())
