"""Kit-first projects (kit library with no song): a leftover autosave of the placeholder project must not bring back
old patterns on empty banks (PLAY was silent on the tablet), and AUTO must write a beat from the loaded kit that sounds."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import URL,CHROME
from t18_kitimport import make
from playwright.async_api import async_playwright
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
async def open_lib(pg):
    await pg.click('#rail .rb[data-grp="home"]');await pg.click('#pTools');await pg.locator('#pToolsMenu .ptitem',has_text='MY KITS').click()
    await pg.wait_for_function("document.getElementById('klBox')&&!document.getElementById('klBox').hidden",timeout=15000)
async def main():
  zp=make()
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    ctx=await b.new_context(viewport={'width':1180,'height':820});await ctx.add_init_script("try{localStorage.setItem('bc16:welcomed','1')}catch(e){}")
    pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(URL);await pg.wait_for_function("window.BC16_kits&&window.DBC_OS",timeout=30000);await pg.wait_for_timeout(2500)
    await open_lib(pg)
    await pg.set_input_files('#klBox input[data-in=zip]',zp);await pg.wait_for_function("BC16_kits.state().packs.length>0",timeout=60000)
    await pg.click('[data-a=pack]');await pg.wait_for_function("DBC_OS.ready()&&DBC_OS.kit(0).filter(x=>x).length>0",timeout=90000)
    ok(all(h==0 for h in await pg.evaluate("DBC_OS.patInfo().map(p=>p.hits)")),'first kit-first project starts with no patterns')
    # leave a stale part on an empty bank, like the tablet's old Empty_Project autosave
    await pg.evaluate("DBC_OS.writeNotes(0,[{t:0,b:3,p:0,v:1},{t:1,b:3,p:1,v:1}],{});DBC_OS.songSet([0,0])")
    await pg.wait_for_timeout(2500)
    await pg.reload();await pg.wait_for_function("window.BC16_kits&&window.DBC_OS",timeout=30000);await pg.wait_for_timeout(2500)
    ok(not await pg.evaluate("DBC_OS.ready()"),'after reload no song is loaded')
    await open_lib(pg)
    await pg.click('[data-a=pack]');await pg.wait_for_function("DBC_OS.ready()&&DBC_OS.kit(0).filter(x=>x).length>0",timeout=90000);await pg.wait_for_timeout(1500)
    hits=await pg.evaluate("DBC_OS.patInfo().map(p=>p.hits)");song=await pg.evaluate("DBC_OS.song().list")
    ok(all(h==0 for h in hits) and song==[],f'second kit-first project is clean (no old patterns {hits[:4]}, song {song})')
    await pg.click('#klBox [data-a=x]') if await pg.evaluate("!document.getElementById('klBox').hidden") else None
    # AUTO writes from the kit and it sounds
    await pg.click('#pAuto')
    await pg.wait_for_function("()=>/⚡ Done|AUTO needs/.test((document.getElementById('st')||{}).textContent||'')&&!document.getElementById('pAuto').disabled",timeout=120000,polling=500)
    msg=await pg.evaluate("document.getElementById('st').textContent");print('  msg:',msg[:140])
    hits=await pg.evaluate("DBC_OS.patInfo().slice(0,4).map(p=>p.hits)")
    ok(all(h>0 for h in hits),f'AUTO wrote 4 parts from the kit {hits}')
    nm=await pg.evaluate("DBC_OS.quick.state().name")
    ok(await pg.evaluate("DBC_OS.kit(0).filter(Boolean).length")>0 and nm.startswith('Empty_Project'),'kit kept (AUTO did not rebuild kits from the click track)')
    ok(len(await pg.evaluate("DBC_OS.song().list"))==8 and await pg.evaluate("DBC_OS.playing()"),'8-section song playing')
    lv=await pg.evaluate("async()=>{let m=0;for(let i=0;i<60;i++){await new Promise(r=>setTimeout(r,50));m=Math.max(m,...DBC_OS.level())}return m}")
    ok(lv>0.01,f'playback is audible (master peak {lv:.3f})')
    ok(errs==[],'no page errors '+str(errs[:3]))
    await b.close()
  print('FAILED: '+str(len(FAILS)) if FAILS else 'all ok');sys.exit(1 if FAILS else 0)
asyncio.run(main())
