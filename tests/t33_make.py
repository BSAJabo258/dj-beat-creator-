"""MAKE: the one-screen beat maker. Opens first, builds a whole arranged beat from the demo in one tap,
rerolls, follows the vibe, mutes, exports WAV, and hands over to the full studio (and back)."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import ROOT,CHROME,out
from playwright.async_api import async_playwright
URL=(ROOT/'index.html').as_uri()  # no ?home=studio: MAKE must open by itself
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
ST="DBC_OS.quick.state()"
async def idle(pg):
    await pg.wait_for_function("()=>{const s=DBC_OS.quick.state();return s.built&&!s.busy}",timeout=240000,polling=400)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    ctx=await b.new_context(viewport={'width':1024,'height':640},has_touch=True,accept_downloads=True)
    pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(URL);await pg.wait_for_timeout(2500)
    ok(await pg.is_visible('#qk'),'MAKE opens first on a fresh start')
    ok(await pg.is_disabled('#qkMake'),'Make is disabled until there is a sound')
    await pg.tap('#qkDemo');await idle(pg)
    s=await pg.evaluate(ST)
    ok(s['songLen']==8,'one tap builds an 8-part song chain (intro to outro)')
    ok(s['playing'],'the finished beat starts playing by itself')
    ok(s['bpm']>0 and s['key']!='','tempo and key are shown ('+str(s['bpm'])+' BPM, '+s['key']+')')
    ok(await pg.evaluate("document.querySelectorAll('#qkVibes .star').length")==1,'one vibe is starred as the fit for this song')
    ok('fits your song' in await pg.inner_text('#qkVibeSay'),'it says why that vibe fits')
    hits=await pg.evaluate("DBC_OS.patInfo().slice(0,4).map(p=>p.hits)")
    ok(all(h>0 for h in hits),'all four parts have hits '+str(hits))
    await pg.screenshot(path=out('make_built.png'))
    await pg.tap('#qkNew');await pg.wait_for_timeout(300);await idle(pg)
    hits2=await pg.evaluate("DBC_OS.patInfo().slice(0,4).map(p=>p.hits)")
    ok(hits2!=hits,'New take writes a different beat '+str(hits2))
    await pg.tap('#qkVibes [data-v="boom"]');await pg.wait_for_timeout(300);await idle(pg)
    ok('Boom bap' in await pg.inner_text('#qkSay'),'picking a vibe rebuilds in that vibe')
    await pg.tap('#qkDrums')
    ok(await pg.evaluate("DBC_OS.mixGet().dM===true"),'Drums button mutes the drum bus')
    await pg.tap('#qkDrums')
    ok(await pg.evaluate("DBC_OS.mixGet().dM===false"),'and unmutes it')
    async with pg.expect_download(timeout=240000) as d: await pg.tap('#qkWav')
    ok((await d.value).suggested_filename.endswith('.wav'),'Save WAV downloads the whole song')
    await pg.tap('#qkPlay');await pg.wait_for_timeout(300)
    ok(not await pg.evaluate(ST+".playing"),'the big button stops playback')
    await pg.tap('#qkStudio');await pg.wait_for_timeout(600)
    ok(not await pg.is_visible('#qk'),'Full studio closes MAKE')
    ok(await pg.query_selector('#welcome') is None,'coming from MAKE skips the welcome lecture')
    ok(await pg.evaluate("DBC_OS.patInfo()[0].hits")>0,'the beat is in the studio, ready to edit')
    ok(await pg.is_visible('#qkPin'),'MAKE sits on the studio rail')
    await pg.reload();await pg.wait_for_timeout(2500)
    ok(not await pg.is_visible('#qk'),'after choosing the studio, the app reopens in the studio')
    await pg.click('#qkPin');await pg.wait_for_timeout(300)
    ok(await pg.is_visible('#qk'),'rail MAKE brings the one-screen maker back')
    ok(errs==[],'no page errors '+str(errs[:3]))
    await b.close()
  print('FAILED: '+str(len(FAILS)) if FAILS else 'all ok');sys.exit(1 if FAILS else 0)
asyncio.run(main())
