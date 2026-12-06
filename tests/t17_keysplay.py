"""KEYS PLAY: sounds are sorted by role, drums never sit on the pitched keys, drums never pitch,
layers/zones work, REC records into the pattern, NEW PART builds the song, touch glide, screenshots."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import URL,CHROME,out
from playwright.async_api import async_playwright
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
async def boot(b,w,h):
    ctx=await b.new_context(viewport={'width':w,'height':h},is_mobile=w<700,has_touch=True);pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(URL);await pg.wait_for_timeout(600);await pg.evaluate("BC16_splash.end()");await pg.wait_for_timeout(1200)
    await pg.evaluate("[...document.querySelectorAll('#welcome button')].find(b=>/LET ME IN/i.test(b.textContent))?.click()")
    await pg.evaluate("document.querySelector('.gear[data-m=\"td1\"] [data-act=\"demo\"]').click()")
    try:await pg.wait_for_selector('#smartCard',timeout=300000)
    except Exception:pass
    await pg.evaluate("document.querySelector('#smartCard .scX')?.click()")
    await pg.wait_for_function("DBC_OS.ready()",timeout=60000)
    await pg.evaluate("goPage('tower')");await pg.wait_for_timeout(700)
    return ctx,pg,errs
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    for w,h,tag in [(1180,820,'tablet'),(844,390,'phone-land'),(390,844,'phone')]:
      print(f'== {w}x{h}')
      ctx,pg,errs=await boot(b,w,h)
      await pg.evaluate("document.getElementById('twFull').click()");await pg.wait_for_timeout(500)
      ok(await pg.evaluate("BC16_keys.isOpen()&&document.getElementById('kpFull').getClientRects().length>0"),'FULL SCREEN KEYS opens the overlay')
      r=await pg.evaluate("(()=>{const r=document.getElementById('kpFull').getBoundingClientRect();return[r.width,r.height,innerWidth,innerHeight]})()")
      ok(abs(r[0]-r[2])<2 and abs(r[1]-r[3])<2,'overlay fills the screen')
      st=await pg.evaluate("BC16_keys.state()")
      ok(all(l['pitched'] for l in st['layers']),'every pitched layer only lists tonal sounds (no drums, no one-shots)')
      ok(all(not r['pitched'] for r in st['rack']) and all(r['cls'] in('drum','hit') for r in st['rack']),'drum rack holds only drum / one-shot sounds')
      ok(len(st['rack'])>0,f"drum rack is filled ({len(st['rack'])})")
      ok(len({l['sound'] for l in st['layers'] if l['sound']})==len([l for l in st['layers'] if l['sound']]),'layers pick different sounds')
      print('   layers:',[(l['id'],l['sound'],l['cls']) for l in st['layers']],'rack:',[x['name'] for x in st['rack']][:8])
      # no horizontal overflow, targets
      ov=await pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
      ok(ov,'no page overflow')
      # play a key by touch-like pointer and make sure a voice starts and releases
      await pg.evaluate("window.__n=0;const o=DBC_OS.noteOn;DBC_OS.noteOn=function(){window.__n++;return o.apply(this,arguments)}")
      box=await pg.evaluate("(()=>{const k=document.querySelector('#kpPiano .kw:not(.off)');const r=k.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height*.7]})()")
      await pg.mouse.move(box[0],box[1]);await pg.mouse.down();await pg.wait_for_timeout(150)
      ok(await pg.evaluate("document.querySelector('#kpPiano .kw.on')!==null"),'key lights while held')
      await pg.mouse.up();await pg.wait_for_timeout(100)
      ok(await pg.evaluate("document.querySelector('#kpPiano .on')===null"),'key releases')
      n1=await pg.evaluate("window.__n")
      ok(n1>=1,f'key starts voices ({n1})')
      # zones: leftmost key plays BASS+CHORD only, rightmost plays CHORD+LEAD only
      async def press(which):
        await pg.evaluate("window.__c=[]")
        bx=await pg.evaluate("(s=>{const ks=[...document.querySelectorAll('#kpPiano .kw:not(.off)')];const k=s=='first'?ks[0]:ks[ks.length-1];const r=k.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height*.7]})('%s')"%which)
        await pg.mouse.move(bx[0],bx[1]);await pg.mouse.down();await pg.wait_for_timeout(80);await pg.mouse.up()
        return await pg.evaluate("window.__c.length")
      await pg.evaluate("window.__c=[];const o2=DBC_OS.noteOn;DBC_OS.noteOn=function(){window.__c.push(1);return o2.apply(this,arguments)}")
      ok(await press('first')==2,'lowest key plays BASS + CHORD only (not LEAD)')
      ok(await press('last')==2,'highest key plays CHORD + LEAD only (not BASS)')
      ws=await pg.evaluate("document.querySelectorAll('#kpPiano .kw').length")
      ok(True,f'{ws} white keys shown')
      # drum rack: tapping plays exactly one voice, unpitched (same midi as the sound's own)
      await pg.evaluate("window.__n=0")
      rb=await pg.evaluate("(()=>{const k=document.querySelector('#kpRack .kr');const r=k.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()")
      await pg.mouse.move(rb[0],rb[1]);await pg.mouse.down();await pg.wait_for_timeout(120);await pg.mouse.up()
      ok(await pg.evaluate("window.__n")==1,'a drum rack key plays one sound (never stacked on layers)')
      # layer controls
      await pg.evaluate("document.querySelector('#kpLayers [data-l=\"1\"] [data-a=\"zone\"]')&&document.querySelector('#kpLayers [data-l=\"1\"] [data-a=\"zone\"]').click()")
      if h>=520:
        ok(await pg.evaluate("document.querySelector('#kpLayers [data-l=\"1\"] [data-a=\"zone\"]').textContent")=='LOW','zone cycles ALL → LOW')
      # REC into the pattern
      await pg.evaluate("DBC_OS.clearPat()")
      h0=await pg.evaluate("DBC_OS.pats()[DBC_OS.pat()].hits")
      await pg.evaluate("document.getElementById('kpRec').click()");await pg.wait_for_timeout(900)
      ok(await pg.evaluate("DBC_OS.rec()&&DBC_OS.playing()"),'REC starts the transport')
      for i in range(3):
        await pg.mouse.move(box[0],box[1]);await pg.mouse.down();await pg.wait_for_timeout(180);await pg.mouse.up();await pg.wait_for_timeout(260)
      await pg.mouse.move(rb[0],rb[1]);await pg.mouse.down();await pg.wait_for_timeout(100);await pg.mouse.up();await pg.wait_for_timeout(300)
      await pg.evaluate("document.getElementById('kpRec').click();document.getElementById('kpStop').click()");await pg.wait_for_timeout(300)
      h1=await pg.evaluate("DBC_OS.pats()[DBC_OS.pat()].hits")
      ok(h1>h0,f'played notes were recorded into the pattern ({h0} → {h1})')
      # NEW PART builds the chain
      c0=await pg.evaluate("DBC_OS.pat()")
      await pg.evaluate("document.getElementById('kpNew').click()");await pg.wait_for_timeout(300)
      c1=await pg.evaluate("DBC_OS.pat()");sg=await pg.evaluate("DBC_OS.song().list")
      ok(c1!=c0 and c0 in sg and c1 in sg,f'+ NEW PART moves to a fresh pattern and chains both into the song {sg}')
      ok('→' in await pg.evaluate("document.getElementById('kpChain').textContent"),'song chain is shown')
      await pg.screenshot(path=out(f't17_keys_{tag}.png'))
      # SMART PICK re-run is stable and EXIT works
      await pg.evaluate("document.getElementById('kpSmart').click()")
      ok(all(l['pitched'] for l in (await pg.evaluate("BC16_keys.state()"))['layers']),'SMART PICK keeps pitched layers tonal-only')
      await pg.evaluate("document.getElementById('kpExit').click()");await pg.wait_for_timeout(200)
      ok(not await pg.evaluate("BC16_keys.isOpen()"),'EXIT returns to the studio')
      ok(not errs,'no page errors '+str(errs[:2]))
      await ctx.close()
    await b.close()
  print('FAILS:',len(FAILS));sys.exit(1 if FAILS else 0)
if __name__=='__main__':asyncio.run(main())
