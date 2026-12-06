"""SMART RENDER: loop / pattern / section / song render to audio with the right length, the project is not changed,
SAVE TO BIN adds a new sound."""
import sys,pathlib,json;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import URL,CHROME,out
from t17_keysplay import boot
from playwright.async_api import async_playwright
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    for w,h in[(1180,820),(390,844)]:
      print(f'== {w}x{h}')
      ctx,pg,errs=await boot(b,w,h)
      n=await pg.evaluate("DBC_OS.writePart(0,'hook',0,'all')");ok(n>0,f'wrote a hook pattern ({n} hits)')
      await pg.evaluate("DBC_OS.songSet([0,0])");await pg.evaluate("goPage('song')");await pg.wait_for_timeout(1500)
      ok(await pg.evaluate("!!document.getElementById('srBox')&&document.getElementById('srBox').getClientRects().length>0"),'SMART RENDER is on the song page')
      opts=await pg.evaluate("[...document.querySelectorAll('#srScope option')].map(o=>o.value)");print('  ',opts)
      ok('loop' in dict.fromkeys(opts) and 'song' in opts and 'section:HOOK' in opts,'scopes: loop, pattern, section HOOK, whole song')
      snap0=await pg.evaluate("JSON.stringify((()=>{const s=DBC_OS.snapshot();delete s.saved;return s})())")
      info=await pg.evaluate("(()=>{const bpm=DBC_OS.pats?+document.getElementById('psBpm').value:120;return{bpm,bars:DBC_OS.bars(0)}})()");beat=60/info['bpm'];loop=info['bars']*4*beat
      R={}
      for sc in['loop','pattern','section:HOOK','song']:
        await pg.select_option('#srScope',sc);await pg.evaluate("document.querySelector('#srBox [data-a=make]').click()")
        await pg.wait_for_function("!BC16_render.state().busy && BC16_render.state().r",timeout=60000)
        R[sc]=await pg.evaluate("(()=>{const r=BC16_render.state().r;return{dur:r.dur,peak:r.peak,parts:r.parts,msg:document.getElementById('srMsg').textContent}})()")
        print('  ',sc,{k:(round(v,2) if isinstance(v,float) else v) for k,v in R[sc].items() if k!='msg'})
        await pg.evaluate("BC16_render.state().r=null")
      ok(abs(R['loop']['dur']-loop)<.08,f"LOOP is exactly the pattern length ({R['loop']['dur']:.2f}s vs {loop:.2f}s)")
      ok(R['pattern']['dur']>R['loop']['dur']+1,'THIS PATTERN keeps its tail')
      ok(R['song']['parts']==2 and R['song']['dur']>2*loop,'WHOLE SONG renders both parts plus a tail')
      ok(R['section:HOOK']['parts']==2,'SECTION renders every HOOK part')
      ok(all(R[k]['peak']>.01 for k in R),'every render has sound')
      ok(await pg.evaluate("JSON.stringify((()=>{const s=DBC_OS.snapshot();delete s.saved;return s})())")==snap0,'rendering did not change the project')
      await pg.select_option('#srScope','loop');await pg.evaluate("document.querySelector('#srBox [data-a=make]').click()");await pg.wait_for_function("BC16_render.state().r",timeout=60000)
      ok(await pg.evaluate("DBC_OS.renderWav(BC16_render.state().r).size")>5000,'WAV file has audio data')
      before=await pg.evaluate("document.querySelectorAll('#psSrc option').length")
      await pg.evaluate("document.querySelector('#srBox [data-a=bin]').click()");await pg.wait_for_timeout(500)
      ok('sound bin' in await pg.evaluate("document.getElementById('srMsg').textContent"),'SAVE TO BIN adds the render as a new sound')
      ok(await pg.evaluate("document.querySelectorAll('#psSrc option').length")==before+1,'the bin has one more sound')
      ok(not errs,'no page errors '+str(errs[:2]))
      await ctx.close()
    await b.close()
  print('FAILS:',len(FAILS));sys.exit(1 if FAILS else 0)
asyncio.run(main())
