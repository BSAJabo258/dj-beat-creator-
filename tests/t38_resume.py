"""Launch reopens the last song: audio, pads and patterns come back in the MPC, with no start dialog on top."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import INST_URL,CHROME,OUT
from t33_pipeline import make_loop
from playwright.async_api import async_playwright
F=0
def ok(c,m):
  global F
  print(('  ok   ' if c else '  FAIL ')+m)
  if not c:F+=1
async def main():
  wav=OUT/'resume_loop.wav';make_loop(wav)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    ctx=await b.new_context(viewport={'width':1280,'height':800});await ctx.add_init_script("try{localStorage.setItem('bc16:welcomed','1')}catch(e){}")
    pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
    await pg.goto(INST_URL);await pg.wait_for_function("window.BC16_mpc&&document.getElementById('mpcBay')",timeout=30000);await pg.wait_for_timeout(800)
    ok(not await pg.evaluate("DBC_OS.ready()"),'fresh device: nothing to reopen, the MPC waits for a sound')
    await pg.set_input_files('#f',str(wav))
    await pg.wait_for_function("DBC_OS.ready()&&DBC_OS.kit(0).filter(Boolean).length>=8",timeout=120000,polling=400);await pg.wait_for_timeout(1500)
    nm=await pg.evaluate("DBC_OS.quick.state().name")
    await pg.evaluate("DBC_OS.padParam(0,2,'gain',57,true)");await pg.evaluate("DBC_OS.selPat(1)");await pg.click('#mpcBay [data-t=ai]');await pg.wait_for_timeout(300);await pg.locator('#mbBtns .mb',has_text='DRUMS FROM KIT').first.click();await pg.wait_for_timeout(500)
    want=await pg.evaluate("[DBC_OS.padGet(0,2).gain,DBC_OS.kit(0).filter(Boolean).length,DBC_OS.patInfo().map(x=>x.hits).join(',')]")
    await pg.wait_for_timeout(4000)
    await pg.reload();await pg.wait_for_function("window.BC16_mpc&&document.getElementById('mpcBay')",timeout=30000)
    await pg.wait_for_function("DBC_OS.ready()&&DBC_OS.kit(0).filter(Boolean).length>=8",timeout=60000,polling=300);await pg.wait_for_timeout(2500)
    got=await pg.evaluate("[DBC_OS.padGet(0,2).gain,DBC_OS.kit(0).filter(Boolean).length,DBC_OS.patInfo().map(x=>x.hits).join(',')]")
    ok(await pg.evaluate("DBC_OS.quick.state().name")==nm,f'launch reopens the last song ({nm})')
    ok(got==want,f'pads and patterns come back as left (gain, pads, hits) {got} == {want}')
    ok(await pg.evaluate("BC16_ws.isOpen()"),'the MPC stays the screen')
    ok(not await pg.evaluate("!!document.getElementById('askD')"),'no SESSION START dialog over the MPC')
    ok('Reopened' in await pg.locator('#mbMsg').inner_text(),'the MPC says it reopened the song')
    ok(not errs,f'no page errors {errs[:2]}')
    await b.close()
  print('FAILS',F);sys.exit(1 if F else 0)
asyncio.run(main())
