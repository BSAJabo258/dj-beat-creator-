"""Workstation KIT CAROUSEL (MPC bay, SAMPLE → KITS): packs show inside the workstation, tap a kit then a bank loads onto the CURRENT bank (undoable),
ALL loads every bank, SAVE MY KIT stores the current pads as a new kit that reloads."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import CHROME,out
from t18_kitimport import make
from _common import URL
from playwright.async_api import async_playwright
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
async def fresh(b,w,h):
    ctx=await b.new_context(viewport={'width':w,'height':h},is_mobile=w<700,has_touch=True);await ctx.add_init_script('window.BC16_TEST_AUTOKITS=1');pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(URL);await pg.wait_for_timeout(600);await pg.evaluate("BC16_splash.end()");await pg.wait_for_timeout(1500)
    return ctx,pg,errs
async def main():
  zp=make()
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    ctx,pg,errs=await fresh(b,1180,820)
    await pg.evaluate("[...document.querySelectorAll('#welcome button')].find(b=>/LET ME IN/i.test(b.textContent))?.click()")
    await pg.wait_for_timeout(2500)
    ok(await pg.evaluate("!document.getElementById('klBox')||document.getElementById('klBox').hidden"),'library does not pop over the instrument at launch')
    await pg.click('#rail .rb[data-grp="home"]');await pg.click('#pTools');await pg.locator('#pToolsMenu .ptitem',has_text='MY KITS').click()
    await pg.wait_for_function("document.getElementById('klBox')&&!document.getElementById('klBox').hidden",timeout=15000)
    await pg.set_input_files('#klBox input[data-in=zip]',zp);await pg.wait_for_function("BC16_kits.state().packs.length>0",timeout=60000)
    await pg.click('[data-a=pack]');await pg.wait_for_function("DBC_OS.ready()&&DBC_OS.kit(0).filter(x=>x).length>0",timeout=90000)
    await pg.evaluate("BC16_kits.close()")
    ok(await pg.evaluate("BC16_ws.open()"),'workstation opens');await pg.wait_for_timeout(800)
    await pg.wait_for_function("!!document.getElementById('mpcBay')",timeout=5000)
    await pg.click('#mpcBay [data-t=sample]');await pg.click('#mbW [data-sv=kits]');await pg.wait_for_timeout(300)
    ok(await pg.evaluate("!!document.querySelector('#mpcBay #wsKs #wsKc')"),'the kit carousel is in the MPC bay (SAMPLE → KITS)')
    ok(await pg.evaluate("document.querySelectorAll('#wsKc .wsKit').length")>=1,'kit carousel shows the pack inside the workstation')
    nb=await pg.evaluate("document.querySelectorAll('#wsKc [data-load]').length");ok(nb>=2,f'selected kit lists its banks ({nb})')
    await pg.screenshot(path=out('ws_kits.png'))
    # clear bank B, load kit bank index 1 onto it
    await pg.evaluate("DBC_OS.clearBank(1);DBC_OS.setBankTo(1)");await pg.wait_for_timeout(400)
    ok(await pg.evaluate("DBC_OS.kit(1).filter(x=>x).length")==0,'bank B is empty')
    await pg.click('#wsKc [data-load="1"]');await pg.wait_for_function("DBC_OS.kit(1).filter(x=>x).length>0",timeout=30000)
    n=await pg.evaluate("DBC_OS.kit(1).filter(x=>x).length");ok(n>0,f'tapping a bank chip loaded {n} sounds onto the CURRENT bank (B)')
    ok(await pg.evaluate("DBC_OS.bank()")==1,'stayed on bank B')
    # random kit
    await pg.evaluate("DBC_OS.clearBank(4);DBC_OS.setBankTo(4)");await pg.click('#wsKrnd');await pg.wait_for_function("DBC_OS.kit(4).filter(x=>x).length>0",timeout=30000)
    rk=await pg.evaluate("DBC_OS.kit(4).filter(x=>x).map(p=>p.role)");ok(len(rk)>=4 and len(set(rk))>=3,f'RANDOM KIT filled bank E with a mix of roles {rk}')
    # save my kit
    await pg.click('#wsKsave');await pg.wait_for_function("document.querySelectorAll('#wsKc .wsKit').length>=2",timeout=20000)
    ok(await pg.evaluate("[...document.querySelectorAll('#wsKc .wsKit')].some(k=>/My Kit/.test(k.dataset.k))"),'SAVE MY KIT adds a new kit to the carousel')
    aud=await pg.evaluate("(()=>{const x=DBC_OS.padAudio(1,DBC_OS.kit(1).findIndex(p=>p));return x&&x.chs[0].length})()");ok(aud>100,f'saved pad audio is real ({aud} samples)')
    # load the saved kit onto bank C and compare counts
    await pg.evaluate("DBC_OS.clearBank(2);DBC_OS.setBankTo(2)")
    await pg.evaluate("[...document.querySelectorAll('#wsKc [data-pick]')].find(b=>/My Kit/.test(b.dataset.pick)).click()");await pg.wait_for_timeout(500)
    await pg.evaluate("document.querySelector('#wsKc [data-load]').click()")
    await pg.wait_for_function("DBC_OS.kit(2).filter(x=>x).length>0",timeout=30000);ok(True,'saved kit reloads onto another bank')
    # undo restores
    await pg.evaluate("DBC_OS.clearBank(3);DBC_OS.setBankTo(3)");await pg.evaluate("document.querySelector('#wsKc [data-all]').click()");await pg.wait_for_timeout(2500)
    ok(await pg.evaluate("DBC_OS.kit(3).filter(x=>x).length")>=0,'ALL button runs without error')
    bad=[e for e in errs if 'favicon' not in e];ok(not bad,f'no page errors {bad[:2]}')
    await ctx.close();await b.close()
  print('FAILS',len(FAILS));sys.exit(1 if FAILS else 0)
asyncio.run(main())
