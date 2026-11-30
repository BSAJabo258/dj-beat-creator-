import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
from _common import URL,DIST_URL,CHROME,out
import asyncio
from playwright.async_api import async_playwright
async def boot(pg,demo=True):
    await pg.goto(URL);await pg.wait_for_timeout(800)
    await pg.evaluate("BC16_splash.end()");await pg.evaluate("[...document.querySelectorAll('#welcome button')].find(b=>/LET ME IN/i.test(b.textContent))?.click()")
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME)
    ctx=await b.new_context(viewport={'width':1280,'height':800});pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:250]))
    await boot(pg)
    await pg.evaluate("document.querySelector('.gear[data-m=\"td1\"] [data-act=\"demo\"]').click()");await pg.wait_for_selector('#smartCard',timeout=300000)
    await pg.evaluate("document.querySelector('#smartCard .scX').click()");await pg.evaluate("goPage('pads')");await pg.wait_for_timeout(500)
    await pg.evaluate("BC16_build.open()");await pg.wait_for_timeout(300)
    await pg.evaluate("const s=BC16_build.state().cust;BC16_build.tapSrc(2);BC16_build.tapCust(3);BC16_build.tapSrc(5);BC16_build.tapCust(9);document.getElementById('bldName').value='RT Kit'")
    cust=await pg.evaluate("BC16_build.state().cust");print('cust bank',cust)
    names=await pg.evaluate("DBC_OS.kit(BC16_build.state().cust).map(p=>p&&p.name)")
    await pg.evaluate("BC16_build.save()");await pg.wait_for_timeout(3000)
    # fresh page, same profile? new page in same context shares IndexedDB
    pg2=await ctx.new_page();pg2.on('pageerror',lambda e:errs.append(str(e)[:250]));await boot(pg2)
    r=await pg2.evaluate("(async()=>{const l=(await BC16_lib.list()).find(x=>x.kind==='project');if(!l)return 'no project';OS.projOpen(new File([l.blob],l.name));return 'opening '+l.name})()");print(r)
    for i in range(60):
      await pg2.wait_for_timeout(1500)
      ok=await pg2.evaluate("typeof DBC_OS!=='undefined'&&DBC_OS.ready&&DBC_OS.ready()")
      if ok:break
    await pg2.wait_for_timeout(4000)
    got=await pg2.evaluate("DBC_OS.kit(%d).map(p=>p&&p.name)"%cust);print('before',[n for n in names if n],'after',[n for n in got if n])
    print('song loaded',await pg2.evaluate("document.getElementById('projName').textContent"));print(errs[:3]);await b.close()
asyncio.run(main())
