"""PM-16 CUSTOM: select source, assign destination, COPY/REPLACE/SWAP/LAYER/CLEAR, undo, sticky, normal play."""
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
    await pg.evaluate("document.querySelector('.gear[data-m=\"td1\"] [data-act=\"demo\"]').click()");await pg.wait_for_selector('#smartCard',timeout=300000)
    await pg.evaluate("document.querySelector('#smartCard .scX').click()")
    await pg.evaluate("goPage('pads')");await pg.wait_for_timeout(600)
    return ctx,pg,errs
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    for w,h in [(1180,820),(390,844)]:
      print(f'== {w}x{h}')
      ctx,pg,errs=await boot(b,w,h)
      await pg.evaluate("DBC_OS.clearBank(6)")
      ok(await pg.evaluate("!!document.getElementById('hwCust')"),'CUSTOM button exists')
      # pick bank F (demo) with sounds; use API for deterministic ops
      nm=await pg.evaluate("DBC_OS.kit(5).map(p=>p&&p.name)")
      ok(sum(1 for x in nm if x)>=2,'demo bank F has sounds')
      # COPY into empty G01
      r=await pg.evaluate("DBC_OS.padOp('copy',{b:5,j:0},{b:6,j:0})");ok(r['ok'],'COPY fills an empty pad: '+r['msg'])
      r=await pg.evaluate("DBC_OS.padOp('copy',{b:5,j:1},{b:6,j:0})");ok(not r['ok'] and 'REPLACE' in r['msg'],'COPY refuses to overwrite and names the alternatives')
      r=await pg.evaluate("DBC_OS.padOp('replace',{b:5,j:1},{b:6,j:0})");ok(r['ok'],'REPLACE overwrites on purpose')
      same=await pg.evaluate("DBC_OS.kit(6)[0].name===DBC_OS.kit(5)[1].name");ok(same,'replaced pad holds the new sound')
      await pg.evaluate("DBC_OS.undo()");ok(await pg.evaluate("DBC_OS.kit(6)[0].name===DBC_OS.kit(5)[0].name"),'UNDO restores the replaced sound')
      r=await pg.evaluate("DBC_OS.padOp('swap',{b:5,j:2},{b:6,j:0})");a=await pg.evaluate("[DBC_OS.kit(5)[2].name,DBC_OS.kit(6)[0].name]")
      ok(r['ok'],'SWAP works');await pg.evaluate("DBC_OS.undo()")
      r=await pg.evaluate("DBC_OS.padOp('layer',{b:5,j:3},{b:6,j:0})");ok(r['ok'],'LAYER stacks a sound: '+r['msg'])
      ok(await pg.evaluate("DBC_OS.kit(6)[0].lay")==1,'pad now has 1 layer')
      r=await pg.evaluate("DBC_OS.padOp('layer',{b:5,j:3},{b:6,j:9})");ok(not r['ok'],'LAYER onto an empty pad is refused')
      await pg.evaluate("DBC_OS.padOp('layer',{b:5,j:4},{b:6,j:0});DBC_OS.padOp('layer',{b:5,j:5},{b:6,j:0})")
      r=await pg.evaluate("DBC_OS.padOp('layer',{b:5,j:6},{b:6,j:0})");ok(not r['ok'],'4th layer is refused')
      r=await pg.evaluate("DBC_OS.padOp('clear',null,{b:6,j:0})");ok(r['ok'],'CLEAR works')
      await pg.evaluate("DBC_OS.undo()");ok(await pg.evaluate("!!DBC_OS.kit(6)[0]"),'UNDO brings a cleared pad back')
      r=await pg.evaluate("DBC_OS.padOp('copy',{b:6,j:12},{b:6,j:13})");ok(not r['ok'],'empty source is refused')
      # UI flow: tap CUSTOM, tap source, tap destination
      await pg.evaluate("DBC_OS.clearBank(6)")
      await pg.evaluate("document.querySelector('#banksSlot [data-b=\"5\"], #banksSlot button:nth-child(6)')?.click()");await pg.wait_for_timeout(200)
      await pg.evaluate("document.getElementById('hwCust').click()");await pg.wait_for_timeout(200)
      ok(await pg.evaluate("DBC_OS.cust().on"),'tapping CUSTOM turns it on')
      ok(await pg.evaluate("!document.getElementById('custBar').hidden"),'op bar is shown')
      n6=await pg.evaluate("DBC_OS.kit(6).filter(Boolean).length")
      await pg.evaluate("DBC_OS.custTap(0)");ok(await pg.evaluate("DBC_OS.cust().src!==null"),'first tap picks the source (no assignment)')
      ok(await pg.evaluate("DBC_OS.kit(6).filter(Boolean).length")==n6,'selecting a source changes nothing')
      await pg.evaluate("document.querySelector('#banksSlot button:nth-child(7)')?.click()");await pg.wait_for_timeout(200)
      ok(await pg.evaluate("DBC_OS.cust().src!==null"),'source survives a bank switch')
      await pg.evaluate("DBC_OS.custTap(4)");await pg.wait_for_timeout(200)
      ok(await pg.evaluate("!!DBC_OS.kit(6)[4]"),'second tap assigns on the destination bank')
      ok(not await pg.evaluate("DBC_OS.cust().on"),'one-shot mode turns itself off')
      # sticky
      await pg.evaluate("document.querySelector('#banksSlot button:nth-child(6)')?.click()");await pg.wait_for_timeout(200)
      await pg.evaluate("DBC_OS.custOn(true)");await pg.evaluate("DBC_OS.custTap(0)")
      await pg.evaluate("document.querySelector('#banksSlot button:nth-child(7)')?.click()");await pg.wait_for_timeout(200)
      await pg.evaluate("DBC_OS.custTap(1)");await pg.evaluate("DBC_OS.custTap(2)")
      ok(await pg.evaluate("DBC_OS.cust().on"),'sticky mode stays on after assigning')
      ok(await pg.evaluate("!!DBC_OS.kit(6)[1]&&!!DBC_OS.kit(6)[2]"),'sticky mode assigns repeatedly from one source')
      await pg.evaluate("document.getElementById('hwCust').click()");ok(not await pg.evaluate("DBC_OS.cust().on"),'pressing CUSTOM again exits')
      # normal play with CUSTOM off
      ok(await pg.evaluate("document.getElementById('custBar').hidden"),'bar hidden when off')
      ok(not errs,'no page errors '+str(errs[:2]))
      await pg.screenshot(path=out(f't12_{w}.png'))
      await ctx.close()
    await b.close()
  print('FAILS:',len(FAILS));sys.exit(1 if FAILS else 0)
asyncio.run(main())
