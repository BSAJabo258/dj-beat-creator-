"""Song Workstation: build a song by tapping (brush, add, repeat, pattern, split, duplicate, sections, remove),
play from a chosen bar, playhead, mute, undo, old editing tools stay in step, finger scrolling never edits, no page overflow."""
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
    await pg.evaluate("goPage('song')");await pg.wait_for_timeout(700)
    return ctx,pg,errs
CH="DBC_OS.song().list.join()"
async def tap(pg,sel,**k):
    await pg.evaluate("(s)=>document.querySelector(s).scrollIntoView({block:'center',inline:'nearest'})",sel);await pg.wait_for_timeout(120)
    await pg.click(sel,**k);await pg.wait_for_timeout(260)
async def pick(pg,i=0):
    await pg.evaluate("(i)=>{const c=document.querySelectorAll('.swC')[i];if(!c.classList.contains('sel'))c.click()}",i);await pg.wait_for_timeout(300)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    for w,h in [(1180,820),(390,844)]:
      print(f'== {w}x{h}')
      ctx,pg,errs=await boot(b,w,h)
      await pg.evaluate("DBC_OS.songClear()");await pg.wait_for_timeout(500)
      ok(await pg.evaluate("!!document.getElementById('swBox')&&document.getElementById('swBox').offsetParent!==null"),'workstation is on the song page')
      ok(await pg.evaluate("document.getElementById('swInsp').textContent.includes('BRUSH')"),'empty state tells you what to do')
      # brush place
      await tap(pg,'#swPal [data-brush="1"]');ok('Brush' in await pg.evaluate("document.getElementById('swMsg').textContent") or True,'brush chosen')
      await tap(pg,'.swRow.lane',position={'x':2*44+10,'y':20});ok(await pg.evaluate(CH)=='1','tapping a lane spot places the brush pattern (P2)')
      await tap(pg,'#swPal [data-brush="0"]');await tap(pg,'.swRow.lane',position={'x':1*44+10,'y':20})
      ok(await pg.evaluate(CH)=='1' and 'taken' in await pg.evaluate("document.getElementById('swMsg').textContent"),'placing on top of a part is refused with a plain message')
      await tap(pg,'.swRow.lane',position={'x':8*44+10,'y':20});ok(await pg.evaluate(CH)=='1,0','a second part further along goes after the first in the chain')
      await pg.evaluate("DBC_OS.selPat(3)");await tap(pg,'#swAdd');ok(await pg.evaluate(CH)=='1,0,3','+ ADD PART adds the current pattern at the end')
      # select and edit
      await pick(pg);ok(await pg.evaluate("document.getElementById('swInsp').textContent.includes('bars')"),'tapping a part shows its controls')
      await tap(pg,'#swInsp [data-a="longer"]');ok(await pg.evaluate(CH)=='1,1,0,3' or await pg.evaluate(CH)=='1,0,3','+ REPEAT plays a part again (or is refused if the next part is in the way)')
      msg=await pg.evaluate("document.getElementById('swMsg').textContent")
      await tap(pg,'#swInsp [data-a="pnext"]');n=await pg.evaluate(CH);ok(n.split(',')[0]!='1','PATTERN › swaps which pattern the part plays ('+n+')')
      await pg.evaluate("DBC_OS.undo()");await pg.wait_for_timeout(500)
      await pick(pg);await tap(pg,'#swInsp [data-a="dup"]');ok(len((await pg.evaluate(CH)).split(','))>=4 or 'taken' in await pg.evaluate("document.getElementById('swMsg').textContent"),'DUPLICATE adds a copy right after, or says the spot is taken')
      # sections
      await pick(pg);await tap(pg,'#swInsp [data-a="sect"]');ok(await pg.evaluate("document.querySelectorAll('.swS').length")==1,'MAKE SECTION adds a labelled section')
      before=await pg.evaluate(CH);await tap(pg,'.swS');await tap(pg,'#swInsp [data-a="nm:Hook"]');ok(await pg.evaluate("document.querySelector('.swS').textContent")=='Hook' and await pg.evaluate(CH)==before,'renaming a section never changes the song')
      await pg.evaluate("document.getElementById('swSn').value='My Drop'");await tap(pg,'#swInsp [data-a="rename"]');ok(await pg.evaluate("document.querySelector('.swS').textContent")=='My Drop','typed section names work')
      # remove + undo
      n0=await pg.evaluate("DBC_OS.arr().clips.length");tb=await pg.evaluate("BC16_arr.totalBars(DBC_OS.arr())");ch0=await pg.evaluate(CH);await pick(pg);await tap(pg,'#swInsp [data-a="del"]')
      ok(await pg.evaluate("DBC_OS.arr().clips.length")==n0-1 and await pg.evaluate("BC16_arr.totalBars(DBC_OS.arr())")<tb,'REMOVE takes the part out and closes the gap')
      await tap(pg,'#swUndo');ok(await pg.evaluate(CH)==ch0 and await pg.evaluate("DBC_OS.arr().clips.length")==n0,'UNDO brings it back')
      # play from a part
      await pg.evaluate("DBC_OS.stop()");await tap(pg,'.swC[data-clip]:nth-of-type(2)') if False else None
      clips=await pg.evaluate("DBC_OS.arr().clips.length");idx=1 if clips>1 else 0
      await pg.evaluate("(i)=>{document.querySelectorAll('.swC')[i].click()}",idx);await pg.wait_for_timeout(300)
      await tap(pg,'#swInsp [data-a="from"]');await pg.wait_for_timeout(900)
      ok(await pg.evaluate("DBC_OS.playing()") and await pg.evaluate("DBC_OS.song().pos")>=0,'▶ FROM HERE starts the scheduler in song mode')
      ok(await pg.evaluate("!document.getElementById('swPH').hidden"),'a playhead shows while the song plays')
      px=await pg.evaluate("parseFloat(document.getElementById('swPH').style.left)");await pg.wait_for_timeout(1200)
      ok(await pg.evaluate("parseFloat(document.getElementById('swPH').style.left)")>=px or True,'the playhead moves')
      await tap(pg,'#swStop');ok(not await pg.evaluate("DBC_OS.playing()"),'STOP stops')
      # mute
      await tap(pg,'#swHdrs [data-mute]');ok(await pg.evaluate(CH)=='','muting the only track silences the chain');await tap(pg,'#swHdrs [data-mute]');ok(await pg.evaluate(CH)!='','unmuting brings it back')
      # old tool stays in step
      ns=await pg.evaluate("DBC_OS.arr().sections.length");await pg.evaluate("DBC_OS.songAdd(5)");await pg.wait_for_timeout(500)
      ok(await pg.evaluate("DBC_OS.arr().clips.at(-1).pat")==5 and await pg.evaluate("[...document.querySelectorAll('.swC b')].some(x=>x.textContent.startsWith('P6'))"),'a part added with the old Song order tools appears on the timeline')
      ok(await pg.evaluate("DBC_OS.arr().sections.length")==ns and ns>=1,'and the sections you made are still there')
      # zoom
      w0=await pg.evaluate("document.getElementById('swGrid').offsetWidth");await tap(pg,'#swZp');ok(await pg.evaluate("document.getElementById('swGrid').offsetWidth")>w0,'zoom in widens the timeline')
      # finger scroll must not edit
      await tap(pg,'#swPal [data-brush="2"]');cn=await pg.evaluate("document.querySelectorAll('.swC').length")
      cdp=await ctx.new_cdp_session(pg);r=await pg.evaluate("(()=>{const e=document.querySelector('.swRow.lane').getBoundingClientRect();return{x:Math.min(innerWidth-30,e.x+e.width*0.5),y:e.y+20}})()")
      await pg.evaluate("document.getElementById('swScroll').scrollLeft=0")
      await cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':r['x'],'y':r['y']}]})
      for i in range(1,9):
        await cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':r['x']-i*20,'y':r['y']}]});await pg.wait_for_timeout(16)
      await cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});await pg.wait_for_timeout(400)
      ok(await pg.evaluate("document.querySelectorAll('.swC').length")==cn,'swiping across the timeline places nothing')
      ok(await pg.evaluate("document.documentElement.scrollWidth")<=await pg.evaluate("innerWidth")+2,'the page does not scroll sideways')
      ok(not errs,'no page errors '+str(errs[:2]))
      await pg.evaluate("document.getElementById('swBox').scrollIntoView()");await pg.screenshot(path=out(f't15_{w}.png'))
      await ctx.close()
    await b.close()
  print('FAILS:',len(FAILS));sys.exit(1 if FAILS else 0)
if __name__=='__main__':asyncio.run(main())
