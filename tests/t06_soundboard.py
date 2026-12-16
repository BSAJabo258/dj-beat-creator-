import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
from _common import URL,DIST_URL,CHROME,out
import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    for n,w,h,m in [('d',1280,800,False),('l',915,412,True)]:
      ctx=await b.new_context(viewport={'width':w,'height':h},is_mobile=m,has_touch=m);pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:250]));pg.on('console',lambda m_:errs.append(m_.text[:200]) if m_.type=='error' else None)
      await pg.goto(URL);await pg.wait_for_timeout(800)
      await pg.evaluate("BC16_splash.end()");await pg.wait_for_timeout(800)
      await pg.evaluate("document.querySelector('.gear[data-m=\"td1\"] [data-act=\"demo\"]').click()");await pg.wait_for_selector('#smartCard',timeout=300000)
      await pg.evaluate("document.querySelector('#smartCard .scX').click()");await pg.evaluate("goPage('pads')");await pg.wait_for_timeout(500)
      await pg.evaluate("[...document.querySelectorAll('#machKeys .mk')].find(x=>x.innerText.includes('SOUNDBOARD')).click()");await pg.wait_for_timeout(300)
      # render every sound offline and check not silent / not clipping / no NaN
      await pg.evaluate("BC16_board.level()");r=await pg.evaluate("""(async()=>{const out=[];for(const d of BC16_board.all()){const [L,R]=await BC16_board.render(d);let pk=0,nan=0,e=0;for(const x of L){if(x!==x)nan++;const a=Math.abs(x);if(a>pk)pk=a;e+=x*x}out.push([d.n,+pk.toFixed(2),nan,+Math.sqrt(e/L.length).toFixed(3)])}return out})()""")
      bad=[x for x in r if x[1]<.05 or x[1]>1.2 or x[2]]
      print(n,'sounds',len(r),'problem',bad)
      if n=='d':print('peaks',[(x[0],x[1]) for x in r if x[1]>.95][:20]); print('quiet',[(x[0],x[1]) for x in r if x[1]<.2])
      await pg.keyboard.press('1');await pg.keyboard.press('w');await pg.wait_for_timeout(300)
      print(await pg.evaluate("BC16_board.state()"))
      await pg.screenshot(path=out(f'sb_{n}.png'))
      # send to bin
      await pg.evaluate("document.getElementById('sbdAll').click()");await pg.wait_for_timeout(3000)
      pass
      print(n,errs[:4]);await ctx.close()
    await b.close()
asyncio.run(main())
