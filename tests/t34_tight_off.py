"""LOOP-TIGHT switched off (bc16:tight=0, a saved setting on a real tablet) must not turn the default
beat-locked chop into whole-bar slices, and AUTO must still lay out a full kit."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio,importlib.util
from _common import URL,CHROME,OUT
from playwright.async_api import async_playwright
spec=importlib.util.spec_from_file_location('t33',str(pathlib.Path(__file__).parent/'t33_pipeline.py'))
make_loop=None
src=open(spec.origin).read().split('async def main')[0].replace('from _common import URL,CHROME,out,OUT','')
ns={'__file__':spec.origin};exec(src,ns);make_loop=ns['make_loop']
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
async def main():
  wav=OUT/'tight_off_92.wav';make_loop(wav)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    ctx=await b.new_context(viewport={'width':1280,'height':800})
    await ctx.add_init_script("try{localStorage.setItem('bc16:tight','0');localStorage.setItem('bc16:welcomed','1')}catch(e){}")
    pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(URL);await pg.wait_for_function("window.BC16_pipe&&window.DBC_OS",timeout=30000)
    ok(not await pg.evaluate("BC16_LOOP.on"),'loop-tight is off')
    await pg.set_input_files('#f',str(wav))
    await pg.wait_for_function("()=>BC16_pipe.status().home",timeout=120000,polling=400)
    n=await pg.evaluate("DBC_OS.nSlices()");ok(n>16,f'beat-locked mode still cuts on the hits ({n} slices, not one per bar)')
    await pg.evaluate("document.querySelector('#smartCard .scX')&&document.querySelector('#smartCard .scX').click()")
    await pg.click('#pAuto')
    await pg.wait_for_function("()=>{const s=BC16_pipe.status();return s.song&&!s.busy&&document.getElementById('pAuto').disabled===false}",timeout=240000,polling=500)
    await pg.wait_for_timeout(500)
    roles=await pg.evaluate("DBC_OS.kit(0).map(p=>p&&p.role)")
    ok(sum(1 for r in roles if r)==16 and 'kick' in roles,f'AUTO lays out 16 pads with a kick {roles[:6]}')
    ok(errs==[],'no page errors '+str(errs[:3]))
    await b.close()
  print('FAILED: '+str(len(FAILS)) if FAILS else 'all ok');sys.exit(1 if FAILS else 0)
asyncio.run(main())
