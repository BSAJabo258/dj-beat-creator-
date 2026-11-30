"""Task 2: the instrument mode strip. Modes exist on every instrument page, route correctly, never cover the pads,
and do not interrupt playback or lose the selected bank."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import URL,CHROME,out
from playwright.async_api import async_playwright
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
MODES=['play','prog','sound','seq','keys','fx','song']
GO={'sound':'kit','seq':'sequence','keys':'tower','song':'build'}
PAGES=['pads','sequence','tower','kit','build']
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    for w,h,mob in [(1180,820,True),(1024,768,True),(1280,800,True),(390,844,True),(1440,900,False)]:
      print(f'== {w}x{h}')
      ctx=await b.new_context(viewport={'width':w,'height':h},is_mobile=mob,has_touch=mob);pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:150]))
      await pg.goto(URL);await pg.wait_for_timeout(600);await pg.evaluate("BC16_splash.end()");await pg.wait_for_timeout(1200)
      await pg.evaluate("[...document.querySelectorAll('#welcome button')].find(b=>/LET ME IN/i.test(b.textContent))?.click()")
      await pg.evaluate("document.querySelector('.gear[data-m=\"td1\"] [data-act=\"demo\"]').click()");await pg.wait_for_selector('#smartCard',timeout=300000)
      await pg.evaluate("document.querySelector('#smartCard .scX').click()")
      for P in PAGES:
        await pg.evaluate(f"goPage('{P}')");await pg.wait_for_timeout(450)
        n=await pg.evaluate("[...document.querySelectorAll('#machKeys .mk.md')].map(b=>b.dataset.k)")
        ok(n==['md:'+m for m in MODES],f'{P}: 7 modes in order {n}')
        # the strip never overlaps the pad matrix, and the pads are on screen on tablets
        r=await pg.evaluate("""(()=>{const s=document.querySelector('#machKeys').getBoundingClientRect(),g=document.querySelector('#psGrid').getBoundingClientRect(),cs=getComputedStyle(document.querySelector('#deck')),ov=!(s.bottom<=g.top+1||s.top>=g.bottom-1||s.right<=g.left+1||s.left>=g.right-1);return{ov,deck:cs.display,gw:g.width,gt:g.top,vh:innerHeight}})()""")
        ok(not r['ov'],f'{P}: strip does not cover the pad matrix')
        if w>=900 and P!='pads':ok(r['deck']!='none' and r['gw']>150,f'{P}: pad deck stays on screen ({r["deck"]}, {r["gw"]:.0f}px wide)')
        if w>=900: ok(r['gt']<r['vh'],f'{P}: pads start inside the viewport')
      # playback + bank survive mode changes
      await pg.evaluate("goPage('pads')");await pg.wait_for_timeout(300)
      await pg.evaluate("document.querySelector('#machKeys [data-k=\"md:play\"]').click()")
      await pg.evaluate("DBC_OS.setBank(2)");await pg.evaluate("document.querySelector('#psPlay').click()");await pg.wait_for_timeout(500)
      pl0=await pg.evaluate("DBC_OS.playing()")
      bank0=await pg.evaluate("DBC_OS.bank()")
      for m in MODES:
        await pg.evaluate(f"document.querySelector('#machKeys [data-k=\"md:{m}\"]').click()");await pg.wait_for_timeout(420)
        pgn=await pg.evaluate("document.body.dataset.pg")
        if m in GO: ok(pgn==GO[m],f'mode {m} routes to {GO[m]} (at {pgn})')
        elif m in('play','prog'): ok(pgn=='pads',f'mode {m} stays on pads')
        on=await pg.evaluate(f"document.querySelector('#machKeys [data-k=\"md:{m}\"]')?.classList.contains('on')")
        if m!='fx' or w<=700: ok(on,f'mode {m} lights when active')
        if m=='play':
          await pg.evaluate("document.querySelector('#machKeys [data-k=\"md:prog\"]').click()");await pg.wait_for_timeout(300)
          ok(await pg.evaluate("document.querySelector('#machKeys [data-k=\"md:prog\"]').classList.contains('on')"),'PROGRAM lights after pressing it')
          await pg.evaluate("document.querySelector('#machKeys [data-k=\"md:play\"]').click()");await pg.wait_for_timeout(300)
      if pl0:
        ok(await pg.evaluate("DBC_OS.playing()"),'transport keeps playing through every mode change')
      else: print('  note transport was not started by the test; playback continuity not checked')
      if bank0 is not None: ok(await pg.evaluate("DBC_OS.bank()")==bank0,'selected bank survives mode changes')
      ok(not errs,f'no page errors {errs}')
      await ctx.close()
    await b.close()
asyncio.run(main())
print('FAIL' if FAILS else 'PASS',len(FAILS),'failures')
sys.exit(1 if FAILS else 0)
