"""Touch fix: Kit Forge scrolls with a finger, a still tap hears a cut, a long press never assigns,
PUT ON PAD assigns (and UNDO reverts), and the mouse hold/drag shortcuts still work."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import URL,CHROME,out
from playwright.async_api import async_playwright
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
async def boot(b,w,h,touch):
    ctx=await b.new_context(viewport={'width':w,'height':h},is_mobile=touch,has_touch=touch);pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:150]))
    await pg.goto(URL);await pg.wait_for_timeout(600);await pg.evaluate("BC16_splash.end()");await pg.wait_for_timeout(1200)
    await pg.evaluate("[...document.querySelectorAll('#welcome button')].find(b=>/LET ME IN/i.test(b.textContent))?.click()")
    await pg.evaluate("document.querySelector('.gear[data-m=\"td1\"] [data-act=\"demo\"]').click()");await pg.wait_for_selector('#smartCard',timeout=300000)
    await pg.evaluate("document.querySelector('#smartCard .scX').click()")
    await pg.evaluate("goPage('kit')");await pg.wait_for_timeout(600)
    await pg.evaluate("document.querySelector('#kfBanks [data-b=\"6\"]').click()");await pg.wait_for_timeout(300)
    return ctx,pg,errs
CNT="DBC_OS.kit(6).filter(Boolean).length"
async def center(pg,sel):
    """scroll the target into view inside its panel, then return its on-screen centre"""
    await pg.evaluate("(s)=>document.querySelector(s).scrollIntoView({block:'nearest',inline:'nearest'})",sel);await pg.wait_for_timeout(120)
    return await pg.evaluate("(s)=>{const r=document.querySelector(s).getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}}",sel)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    for w,h in [(1180,820),(1024,768),(390,844)]:
      print(f'== touch {w}x{h}')
      ctx,pg,errs=await boot(b,w,h,True);cdp=await ctx.new_cdp_session(pg)
      n0=await pg.evaluate(CNT)
      await pg.evaluate("document.querySelector('#kfPer').value='64';document.querySelector('#kfPer').dispatchEvent(new Event('change',{bubbles:true}))");await pg.wait_for_timeout(300)
      await pg.touchscreen.tap(*(lambda c:(c['x'],c['y']))(await center(pg,'#kfSlots .ks[data-j="3"]')));await pg.wait_for_timeout(300)
      ok(await pg.evaluate("document.querySelector('#kfSlots .ks.arm')?.dataset.j")=='3','tap lights the slot')
      ok(await pg.evaluate("document.getElementById('kfPut').disabled"),'PUT ON PAD is disabled until a cut is chosen')
      # tap a cut: heard + chosen, NOT assigned
      c=await center(pg,'#kfCuts .kc:nth-child(2)');await pg.touchscreen.tap(c['x'],c['y']);await pg.wait_for_timeout(300)
      ok(await pg.evaluate("!!document.querySelector('#kfCuts .kc.aud')"),'tap chooses the cut')
      ok(await pg.evaluate(CNT)==n0,'tap alone does not assign')
      ok(not await pg.evaluate("document.getElementById('kfPut').disabled"),'PUT ON PAD enabled')
      # long press with a finger must not assign (it used to)
      c=await center(pg,'#kfCuts .kc:nth-child(3)')
      await cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':c['x'],'y':c['y']}]});await pg.wait_for_timeout(800)
      await cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});await pg.wait_for_timeout(300)
      ok(await pg.evaluate(CNT)==n0,'a long press with a finger does not assign')
      # finger scroll over the cut cards scrolls and does not assign or choose
      sel0=await pg.evaluate("document.querySelector('#kfCuts .kc.aud')?.dataset.ci")
      sc=await pg.evaluate("""(()=>{let e=document.querySelector('#kfCuts');while(e&&e!==document.body){if(e.scrollHeight>e.clientHeight+20&&/(auto|scroll)/.test(getComputedStyle(e).overflowY))return e.id||e.className||e.tagName;e=e.parentElement}return null})()""")
      await pg.evaluate("document.querySelector('#kfCuts').scrollIntoView({block:'start'});document.querySelectorAll('#kfCuts').forEach(e=>{let a=e.parentElement;while(a){a.scrollTop=0;a=a.parentElement}})");await pg.wait_for_timeout(150)
      c=await center(pg,'#kfCuts .kc:nth-child(2)')
      await cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':c['x'],'y':c['y']}]})
      for k in range(1,16):
          await cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':c['x'],'y':c['y']-k*18}]});await pg.wait_for_timeout(16)
      await cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});await pg.wait_for_timeout(500)
      moved=await pg.evaluate("""(()=>{let e=document.querySelector('#kfCuts'),m=0;while(e){m=Math.max(m,e.scrollTop);e=e.parentElement}return m})()""")
      ok(moved>0,f'a finger drag over the cuts scrolls the list (scroller {sc}, moved {moved:.0f}px)')
      ok(await pg.evaluate(CNT)==n0,'scrolling does not assign')
      ok(await pg.evaluate("document.querySelector('#kfCuts .kc.aud')?.dataset.ci")==sel0,'scrolling does not change the chosen cut')
      # PUT ON PAD assigns to the lit slot; UNDO reverts
      c=await center(pg,'#kfPut');await pg.touchscreen.tap(c['x'],c['y']);await pg.wait_for_timeout(400)
      ok(await pg.evaluate(CNT)==n0+1,'PUT ON PAD assigns the chosen cut')
      await pg.evaluate("DBC_OS.undo()");await pg.wait_for_timeout(200)
      ok(await pg.evaluate(CNT)==n0,'UNDO reverts the assignment')
      ok(not errs,f'no page errors {errs}')
      await ctx.close()
    print('== mouse 1440x900')
    ctx,pg,errs=await boot(b,1440,900,False);n0=await pg.evaluate(CNT)
    await pg.click('#kfSlots .ks[data-j="2"]');await pg.wait_for_timeout(200)
    c=await center(pg,'#kfCuts .kc:nth-child(2)');s=await center(pg,'#kfSlots .ks[data-j="6"]')
    await pg.mouse.move(c['x'],c['y']);await pg.mouse.down();await pg.mouse.move(c['x']+30,c['y']+30,steps=4);await pg.mouse.move(s['x'],s['y'],steps=8);await pg.mouse.up();await pg.wait_for_timeout(400)
    ok(await pg.evaluate(CNT)==n0+1,'mouse drag onto a slot still assigns')
    await pg.evaluate("DBC_OS.undo()")
    c=await center(pg,'#kfCuts .kc:nth-child(3)');await pg.mouse.move(c['x'],c['y']);await pg.mouse.down();await pg.wait_for_timeout(700);await pg.mouse.up();await pg.wait_for_timeout(300)
    ok(await pg.evaluate(CNT)==n0+1,'mouse hold still drops into the lit slot')
    ok(not errs,f'no page errors {errs}')
    await ctx.close();await b.close()
asyncio.run(main())
print('FAIL' if FAILS else 'PASS',len(FAILS),'failures')
sys.exit(1 if FAILS else 0)
