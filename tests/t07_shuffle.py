import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
from _common import URL,DIST_URL,CHROME,out
import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    ctx=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:250]))
    await pg.goto(URL);await pg.wait_for_timeout(800)
    await pg.evaluate("BC16_splash.end()");await pg.evaluate("[...document.querySelectorAll('#welcome button')].find(b=>/LET ME IN/i.test(b.textContent))?.click()")
    await pg.evaluate("document.querySelector('.gear[data-m=\"td1\"] [data-act=\"demo\"]').click()");await pg.wait_for_selector('#smartCard',timeout=300000)
    await pg.evaluate("document.querySelector('#smartCard .scX').click()");await pg.evaluate("goPage('pads')");await pg.wait_for_timeout(600)
    for i in range(3):
      await pg.evaluate("document.querySelector('#machKeys .shk').click()");await pg.wait_for_timeout(900)
      print(await pg.evaluate("[DBC_OS.patMeta().map(x=>x.hits).join('/'),DBC_OS.playing(),document.getElementById('osSay')?document.getElementById('osSay').textContent.slice(0,160):'']"))
    await pg.evaluate("goPage('chop')");await pg.wait_for_timeout(500)
    for i in range(3):
      await pg.evaluate("document.querySelector('#machKeys .shk').click()");await pg.wait_for_timeout(1500)
      print(await pg.evaluate("[document.getElementById('mode').value,slices.length]"))
    print(errs);await b.close()
asyncio.run(main())
