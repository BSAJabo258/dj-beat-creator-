"""WORKSTATION: opens full screen, real master meter moves when a pad plays, pad tap selects, encoder changes the real pad
parameter (and UNDO restores it), the MPC bay follows the pad (encoder press / double / hold, duplicate check), empty pad offers ASSIGN, long-press menu, EXIT restores the studio."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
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
    for w,h,tag in[(1180,820,'tablet'),(844,390,'phone-land'),(390,844,'phone-port')]:
      print(f'== {w}x{h}')
      ctx,pg,errs=await boot(b,w,h)
      await pg.evaluate("DBC_OS.writePart(0,'hook',0,'all')")
      ok(await pg.evaluate("!!document.getElementById('hwWs')"),'WORKSTATION button exists')
      ok(await pg.evaluate("BC16_ws.open()"),'opens')
      await pg.wait_for_timeout(400)
      ok(await pg.evaluate("document.getElementById('wsFull').getClientRects().length>0"),'overlay visible')
      ok(await pg.evaluate("document.querySelectorAll('.wsPad').length")==16,'16 pads')
      ok(await pg.evaluate("document.querySelector('.wsBridge').textContent.includes('4/4')"),'bridge shows 4/4 (fixed; not editable)')
      # filled pad
      j=await pg.evaluate("(()=>{const k=DBC_OS.kit(DBC_OS.bank());return k.findIndex(x=>x)})()")
      ok(j>=0,f'bank has a filled pad (j={j})')
      sel=f'.wsPad[data-j="{j}"]'
      # meter silent before
      box=await pg.locator(sel).bounding_box()
      await pg.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2);await pg.mouse.down()
      pk=0
      for _ in range(12):
        await pg.wait_for_timeout(40);m=await pg.evaluate("DBC_OS.meter()");pk=max(pk,m['pl'],m['pr'])
      await pg.mouse.up()
      ok((await pg.evaluate("DBC_OS.meter()"))['live'],'meter is live (analyser exists once audio has started)')
      ok(pk>0.01,f'real master meter moved while pad played (peak {pk:.3f})')
      ok(await pg.evaluate(f"document.querySelector('{sel}').classList.contains('sel')"),'tap selects the pad')
      await pg.evaluate("(()=>{const c=document.getElementById('wsCtx');if(c)c.remove()})()")   # a long hold above may have opened the pad menu
      await pg.wait_for_function("!!document.getElementById('mpcBay')",timeout=5000);await pg.click('#mpcBay [data-t=pad]');await pg.wait_for_timeout(200)
      ok((await pg.evaluate("BC16_mpc.ctx().info")).startswith('A'+str(j+1).zfill(2)),'control bay shows the pad')
      g0=await pg.evaluate(f"DBC_OS.padGet(DBC_OS.bank(),{j}).gain")
      # encoder (MPC bay): drag up
      eb=await pg.locator('#mbEnc').bounding_box();cx,cy=eb['x']+eb['width']/2,eb['y']+eb['height']/2
      await pg.mouse.move(cx,cy);await pg.mouse.down()
      for k in range(1,11):await pg.mouse.move(cx,cy-4*k)
      await pg.mouse.up();await pg.wait_for_timeout(450)
      g1=await pg.evaluate(f"DBC_OS.padGet(DBC_OS.bank(),{j}).gain")
      ok(g1!=g0,f'turning the encoder changed the real pad LEVEL ({g0} -> {g1})')
      ok((await pg.locator('#mbEncL').inner_text())=='LEVEL','encoder readout shows the active parameter')
      await pg.click('#wsUndo');await pg.wait_for_timeout(200)
      ok(await pg.evaluate(f"DBC_OS.padGet(DBC_OS.bank(),{j}).gain")==g0,'UNDO restores the level')
      # press = next parameter
      await pg.mouse.click(cx,cy);await pg.wait_for_timeout(500)
      ok(await pg.evaluate("BC16_mpc.state().focus")=='tune','single press moves encoder to next parameter (PITCH)')
      # double press = fine
      await pg.mouse.dblclick(cx,cy);await pg.wait_for_timeout(100)
      ok(await pg.evaluate("BC16_mpc.state().fine")==True,'double press toggles FINE')
      await pg.mouse.dblclick(cx,cy);await pg.wait_for_timeout(450)
      # hold = reset
      await pg.evaluate(f"DBC_OS.padParam(DBC_OS.bank(),{j},'tune',5,true)")
      await pg.mouse.move(cx,cy);await pg.mouse.down();await pg.wait_for_timeout(750);await pg.mouse.up();await pg.wait_for_timeout(100)
      ok(await pg.evaluate(f"DBC_OS.padGet(DBC_OS.bank(),{j}).tune")==0,'hold resets the parameter to default')
      # the bay tabs follow the pad
      await pg.click('#mpcBay [data-t=edit]');ok(len(await pg.evaluate("BC16_mpc.ctx().params"))>=4,'EDIT tab lists the pad trim and fade params')
      await pg.click('#mpcBay [data-t=pad]');sub=await pg.evaluate("BC16_mpc.ctx().sub");ok(any(x in sub for x in ('unique','DUPLICATE')),'PAD tab shows the duplicate check')
      # empty pad
      e=await pg.evaluate("(()=>{const k=DBC_OS.kit(DBC_OS.bank());return k.findIndex(x=>!x)})()")
      if e>=0:
        await pg.click(f'.wsPad[data-j="{e}"]');await pg.wait_for_timeout(200);ok('ASSIGN A SOUND' in await pg.evaluate("BC16_mpc.ctx().buttons"),'empty pad offers ASSIGN')
      # long press menu
      await pg.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2);await pg.mouse.down();await pg.wait_for_timeout(750)
      ok(await pg.evaluate("!!document.getElementById('wsCtx')"),'long-press opens the pad menu');await pg.mouse.up()
      await pg.keyboard.press('Escape');await pg.wait_for_timeout(100)
      await pg.screenshot(path=out(f'ws_{tag}.png'))
      print('  shot',tag)
      # exit
      await pg.evaluate("BC16_ws.close()")
      ok(await pg.evaluate("document.getElementById('wsFull').getClientRects().length===0&&!document.body.classList.contains('wsOpen')"),'EXIT restores the studio')
      bad=[e for e in errs if 'favicon' not in e];ok(not bad,f'no page errors {bad[:2]}')
      await ctx.close()
    await b.close()
  print('FAILS',len(FAILS));sys.exit(1 if FAILS else 0)
asyncio.run(main())
