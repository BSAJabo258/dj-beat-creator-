"""MX-16 MIXER: UI controls drive the real engine (live bus meters), the exported WAV uses the same chain (mute, EQ, limiter measured),
state persists, RESET works."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import CHROME,out
from t17_keysplay import boot
from playwright.async_api import async_playwright
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
STATS="""async(scope)=>{const r=await DBC_OS.renderScope(scope||'pattern');const x=r.chs[0];let s=0,hf=0,pk=0;for(let i=1;i<x.length;i++){s+=x[i]*x[i];hf+=Math.abs(x[i]-x[i-1]);const a=Math.abs(x[i]);if(a>pk)pk=a}return{rms:Math.sqrt(s/x.length),hf:hf/x.length,pk,n:x.length}}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    ctx,pg,errs=await boot(b,1180,820)
    await pg.evaluate("DBC_OS.writePart(0,'hook',0,'all')");await pg.evaluate("BC16_harm.generate({style:'dark',seed:3,pat:0})")
    ok(await pg.evaluate("!!document.getElementById('hwMix')"),'MIXER button exists')
    ok(await pg.evaluate("BC16_mix.open()"),'mixer opens');await pg.wait_for_timeout(300)
    ok(await pg.evaluate("document.querySelectorAll('#mxBox .mxFader').length")==3,'three faders (drums, music, master)')
    base=await pg.evaluate(STATS)
    # live: play, bus meters
    await pg.evaluate("document.getElementById('psPlay').click()");pk={'d':0,'m':0}
    for _ in range(25):
      await pg.wait_for_timeout(100);m=await pg.evaluate("DBC_OS.mixMeter()");pk['d']=max(pk['d'],m['drum']['pk']);pk['m']=max(pk['m'],m['mus']['pk'])
    ok(pk['d']>.02 and pk['m']>.02,f'bus meters move live (drums {pk["d"]:.2f}, music {pk["m"]:.2f})')
    # mute drums with the real button
    await pg.click('#mxBox [data-m=drum]');ok(await pg.evaluate("DBC_OS.mixGet().dM"),'M button mutes the drum bus')
    await pg.wait_for_timeout(400);d2=0
    for _ in range(15):
      await pg.wait_for_timeout(100);m=await pg.evaluate("DBC_OS.mixMeter()");d2=max(d2,m['drum']['pk'])
    ok(d2<pk['d']*.2,f'muted drum bus is silent live ({d2:.3f} vs {pk["d"]:.2f})')
    await pg.evaluate("document.getElementById('psStop').click()")
    # export parity: mute
    mu=await pg.evaluate(STATS);ok(mu['rms']<base['rms']*.995,f'exported WAV also drops with drums muted (rms {base["rms"]:.3f} -> {mu["rms"]:.3f})')
    await pg.click('#mxBox [data-m=mus]');mm=await pg.evaluate(STATS);await pg.click('#mxBox [data-m=mus]')
    ok(mm['rms']<base['rms']*.9,f'muting the music bus drops the export much more (rms {mm["rms"]:.3f})')
    await pg.click('#mxBox [data-m=drum]')
    # solo music
    await pg.click('#mxBox [data-s=mus]');so=await pg.evaluate(STATS);ok(so['rms']<base['rms']*.95 and so['rms']>0,f'solo MUSIC leaves only music in the export ({so["rms"]:.3f})')
    await pg.click('#mxBox [data-s=mus]')
    # EQ high boost raises high-frequency content in export
    await pg.evaluate("DBC_OS.mixSet('hi',12)");hi=await pg.evaluate(STATS);await pg.evaluate("DBC_OS.mixSet('hi',-12)");lo=await pg.evaluate(STATS);await pg.evaluate("DBC_OS.mixSet('hi',0)")
    ok(hi['hf']>lo['hf']*1.05,f'HIGH EQ changes the exported sound (+12 dB: {hi["hf"]:.4f}, -12 dB: {lo["hf"]:.4f})')
    # limiter ceiling
    await pg.evaluate("DBC_OS.mixSet('ceil',-6)");lm=await pg.evaluate(STATS);await pg.evaluate("DBC_OS.mixSet('ceil',-0.3)");lm2=await pg.evaluate(STATS)
    ok(lm['pk']<=0.506 and lm['pk']<lm2['pk'],f'lower limiter ceiling lowers export peak ({lm["pk"]:.2f} vs {lm2["pk"]:.2f})')
    # drag a fader with the pointer
    fb=await pg.locator('#mxD').bounding_box();await pg.mouse.move(fb['x']+26,fb['y']+fb['height']*.8);await pg.mouse.down();await pg.mouse.move(fb['x']+26,fb['y']+fb['height']*.5);await pg.mouse.up()
    g=await pg.evaluate("DBC_OS.mixGet().drum");ok(.6<g<.9,f'dragging the fader sets the drum level ({g:.2f})')
    await pg.focus('#mxU');await pg.keyboard.press('ArrowDown');ok(await pg.evaluate("DBC_OS.mixGet().mus")<1,'fader works from the keyboard')
    await pg.screenshot(path=out('mixer.png'))
    # persists
    await pg.evaluate("DBC_OS.mixSet('lo',4)");ok(await pg.evaluate("JSON.parse(localStorage.getItem('bc16:mix')).lo")==4,'mix is saved')
    await pg.click('#mxBox [data-a=reset]');ok(await pg.evaluate("(()=>{const m=DBC_OS.mixGet();return m.drum==1&&m.lo==0&&!m.dM})()"),'RESET MIX restores defaults')
    # workstation button
    await pg.evaluate("BC16_mix.close();BC16_ws.open()");await pg.click('#wsMix');await pg.wait_for_timeout(200)
    ok(await pg.evaluate("BC16_mix.isOpen()"),'MIX button in the workstation opens the mixer')
    bad=[e for e in errs if 'favicon' not in e];ok(not bad,f'no page errors {bad[:2]}')
    await ctx.close()
    ctx,pg,errs=await boot(b,844,390);await pg.evaluate("BC16_mix.open()");await pg.wait_for_timeout(300)
    await pg.screenshot(path=out('mixer_phone.png'));r=await pg.evaluate("(()=>{const c=document.querySelector('.mxCard').getBoundingClientRect();return[c.right<=innerWidth+1,c.bottom<=innerHeight+1||document.querySelector('.mxCard').scrollHeight>0]})()")
    ok(r[0],'phone landscape: mixer fits the width')
    await ctx.close();await b.close()
  print('FAILS',len(FAILS));sys.exit(1 if FAILS else 0)
asyncio.run(main())
