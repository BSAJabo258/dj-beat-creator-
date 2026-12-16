import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
from _common import URL,DIST_URL,CHROME,out
import asyncio,json
from playwright.async_api import async_playwright
async def run(b,n,w,h,mob):
  ctx=await b.new_context(viewport={'width':w,'height':h},is_mobile=mob,has_touch=mob);pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
  await pg.goto(URL);await pg.wait_for_timeout(800)
  await pg.evaluate("window.BC16_splash&&BC16_splash.end()");await pg.wait_for_timeout(1100)
  await pg.evaluate("document.querySelector('[data-w=\"skip\"]')&&document.querySelector('[data-w=\"skip\"]').click()")
  await pg.evaluate("document.querySelector('.gear[data-m=\"td1\"] [data-act=\"demo\"]').click()");await pg.wait_for_selector('#smartCard',timeout=300000)
  await pg.evaluate("document.querySelector('#smartCard .scX').click()");await pg.evaluate("goPage('pads')");await pg.wait_for_timeout(600)
  keys=await pg.evaluate("[...document.querySelectorAll('#machKeys .mk')].map(x=>x.innerText.trim())");print(n,'keys',keys)
  await pg.evaluate("[...document.querySelectorAll('#machKeys .mk')].find(x=>x.innerText.includes('BUILD KIT')).click()");await pg.wait_for_timeout(500)
  st=await pg.evaluate("BC16_build.state()");print(n,'open',await pg.evaluate("BC16_build.isOpen()"),st)
  if n=='d':
    r=await pg.evaluate("""(()=>{const B=BC16_build;const before=DBC_OS.kit(BC16_build.state().cust).filter(Boolean).length;
      B.tapSrc(2);B.tapCust(5);B.tapSrc(3);B.tapCust(6);const s=B.state();
      const k=DBC_OS.kit(s.cust);const srcK=DBC_OS.kit(s.src);
      return {before,after:k.filter(Boolean).length,c5:k[5]&&k[5].name,c6:k[6]&&k[6].name,s2:srcK[2]&&srcK[2].name,s3:srcK[3]&&srcK[3].name,srcCount:srcK.filter(Boolean).length}})()""")
    print('place',r)
    r=await pg.evaluate("(()=>{const B=BC16_build;B.fill();const s=B.state();return DBC_OS.kit(s.cust).filter(Boolean).length})()");print('after fill',r)
    await pg.evaluate("document.getElementById('bldName').value='My Flint Kit'");await pg.evaluate("BC16_build.save()")
    print('kits',await pg.evaluate("DBC_OS.kits()"))
    await pg.evaluate("document.getElementById('bldUndo').click()");print('after undo',await pg.evaluate("DBC_OS.kit(BC16_build.state().cust).filter(Boolean).length"))
  await pg.screenshot(path=out(f'bd_{n}.png'))
  await pg.evaluate("BC16_build.close()");await pg.wait_for_timeout(300)
  if n=='d':
    for pgn in ['chop','build','sequence','dj','pads']:
      await pg.evaluate(f"goPage('{pgn}')");await pg.wait_for_timeout(250);print(pgn,await pg.evaluate("[...document.querySelectorAll('#machKeys .mk')].map(x=>x.innerText.trim()).slice(-2)"))
    await pg.evaluate("goPage('pads')");await pg.evaluate("document.querySelector('#machKeys .mk.rec').click()");await pg.wait_for_timeout(500)
    print('rec on',await pg.evaluate("document.querySelector('#machKeys .mk.rec').className+' | '+document.querySelector('#machKeys .mk.rec').innerText"))
    await pg.evaluate("document.querySelector('#machKeys .mk.rec').click()")
  print(n,errs);await ctx.close()
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME)
    for n,w,h,m in [('d',1440,900,False),('m',390,844,True),('l',915,412,True)]:await run(b,n,w,h,m)
    await b.close()
asyncio.run(main())
