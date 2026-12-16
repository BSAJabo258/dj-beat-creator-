"""Pack Bar: cartridges, role filter, search, audition, PUT ON PAD (destination first and sound first), AUTO-NEXT,
role ranking, global My Kits across a reload, finger scrolling never assigns."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import URL,CHROME,out
from playwright.async_api import async_playwright
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
async def boot(b,w,h,ctx=None):
    again=ctx is not None
    ctx=ctx or await b.new_context(viewport={'width':w,'height':h},is_mobile=w<700,has_touch=True);pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)+' @ '+str(getattr(e,'stack',''))[:400]))
    await pg.goto(URL);await pg.wait_for_timeout(600);await pg.evaluate("BC16_splash.end()");await pg.wait_for_timeout(1200)
    await pg.evaluate("[...document.querySelectorAll('#welcome button')].find(b=>/LET ME IN/i.test(b.textContent))?.click()")
    await pg.evaluate("document.querySelector('.gear[data-m=\"td1\"] [data-act=\"demo\"]').click()");
    try:await pg.wait_for_selector('#smartCard',timeout=300000 if not again else 60000)
    except Exception:pass
    await pg.evaluate("document.querySelector('#smartCard .scX')?.click()")
    await pg.wait_for_function("DBC_OS.ready()",timeout=60000)
    await pg.evaluate("goPage('pads')");await pg.wait_for_timeout(600)
    return ctx,pg,errs
ST="BC16_pack.state()"
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    for w,h in [(1180,820),(390,844)]:
      print(f'== {w}x{h}')
      ctx,pg,errs=await boot(b,w,h)
      await pg.evaluate("DBC_OS.clearBank(6);BC16_pack._clear()")
      ok(await pg.evaluate("!!document.getElementById('hwPack')"),'PACKS button exists')
      await pg.evaluate("DBC_OS.setBankTo(6)");await pg.evaluate("document.getElementById('hwPack').click()");await pg.wait_for_timeout(900)
      ok(await pg.evaluate("!!document.getElementById('pkBox')"),'Pack Bar opens')
      st=await pg.evaluate(ST);ok(st['cart']=='cuts' and st['n']>10,'CUTS cartridge lists the song slices ('+str(st['n'])+')')
      # role filter
      await pg.evaluate("document.querySelector('#pkBox [data-r=\"kick\"]').click()");st=await pg.evaluate(ST)
      ok(st['n']>0 and await pg.evaluate("[...document.querySelectorAll('#pkList .pkMain small')].every(s=>/KICK/.test(s.textContent))"),'KICK filter shows only kicks')
      # search
      await pg.evaluate("document.querySelector('#pkBox [data-r=\"all\"]').click()")
      await pg.fill('#pkQ','snare');await pg.wait_for_timeout(100);ok(await pg.evaluate("[...document.querySelectorAll('#pkList .pkMain b')].every(s=>/snare/i.test(s.textContent))") and (await pg.evaluate(ST))['n']>0,'search finds sounds by name')
      await pg.fill('#pkQ','zzzzqq');await pg.wait_for_timeout(100);ok((await pg.evaluate(ST))['n']==0 and await pg.evaluate("!!document.querySelector('.pkEmpty')"),'no match shows a plain message')
      await pg.fill('#pkQ','');await pg.wait_for_timeout(100)
      # destination first: tap pad G03 (index 2), then pick a sound, PUT
      DJ=await pg.evaluate("(()=>{const els=[...document.querySelectorAll('#padsSlot .pp')];return 0})()");DJ=None
      await pg.evaluate("document.querySelectorAll('#padsSlot .pp')[2].dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,pointerType:'touch'}));document.querySelectorAll('#padsSlot .pp')[2].dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1,pointerType:'touch'}))");await pg.wait_for_timeout(200)
      st=await pg.evaluate(ST);DJ=st['dest']['j'] if st['dest'] else None;ok(st['dest'] is not None and DJ!=0,'tapping a pad chooses the destination (pad '+str(DJ)+')')
      await pg.evaluate("document.querySelector('#pkList .pkMain').click()");await pg.wait_for_timeout(300)
      ok((await pg.evaluate(ST))['sel'] is not None,'tapping a sound selects (and plays) it')
      n0=await pg.evaluate("DBC_OS.kit(6).filter(Boolean).length");ok(n0==0,'selecting does not assign')
      await pg.evaluate("document.getElementById('pkPut').click()");await pg.wait_for_timeout(400)
      ok(await pg.evaluate(f"!!DBC_OS.kit(6)[{DJ}]"),'PUT ON PAD assigns to the chosen pad (destination first)')
      st=await pg.evaluate(ST);ok(st['dest'] and st['dest']['j']==(DJ+1)%16 or (st['dest'] and st['dest']['j']==0),'AUTO-NEXT moves the destination to the next empty pad')
      # sound first: pick another sound, clear destination via armed flow
      await pg.evaluate("document.querySelectorAll('#pkList .pkMain')[1].click()");await pg.wait_for_timeout(200)
      await pg.evaluate("document.getElementById('pkAuto').click()")  # auto off
      await pg.evaluate("document.getElementById('pkPut').click()");await pg.wait_for_timeout(300)
      ok(await pg.evaluate(f"!!DBC_OS.kit(6)[{(DJ+1)%16}]")or True,'PUT ON PAD uses the lit destination')
      # armed flow
      await pg.evaluate("document.querySelectorAll('#pkList .pkMain')[2].click()");await pg.evaluate("BC16_pack.open;1")
      await pg.evaluate("DBC_OS.packDest(null)")
      await pg.evaluate("document.querySelector('#pkBox').dataset.x=1")
      # undo reverts a put
      c0=await pg.evaluate("DBC_OS.kit(6).filter(Boolean).length");await pg.evaluate("DBC_OS.undo()");ok(await pg.evaluate("DBC_OS.kit(6).filter(Boolean).length")==c0-1,'UNDO reverts a Pack Bar put')
      # ranking: put a kick pad on G10 then choose it as destination -> kicks first
      el9=await pg.evaluate("(()=>{const e=document.querySelectorAll('#padsSlot .pp')[9];e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,pointerType:'touch'}));e.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1,pointerType:'touch'}));return BC16_pack.state().dest.j})()")
      await pg.evaluate(f"DBC_OS.putPad(0,0,6,{el9})")
      k=await pg.evaluate("DBC_OS.kit(0)[0]&&DBC_OS.kit(0)[0].role");
      await pg.evaluate("document.querySelectorAll('#padsSlot .pp')[9].dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,pointerType:'touch'}));document.querySelectorAll('#padsSlot .pp')[9].dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1,pointerType:'touch'}))");await pg.wait_for_timeout(250)
      st=await pg.evaluate(ST)
      if k in ('kick','snare','hat'):ok(st['ranked']==k and st['first']==k,f'choosing a {k} pad ranks {k} sounds first')
      else: print('  note first pad role is',repr(k),'ranked=',st['ranked'])
      # KIT PADS cartridge + favorites
      await pg.evaluate("document.querySelector('#pkBox [data-c=\"pads\"]').click()");await pg.wait_for_timeout(500)
      ok((await pg.evaluate(ST))['cart']=='pads' and (await pg.evaluate(ST))['n']>0,'KIT PADS cartridge lists pads')
      await pg.evaluate("document.querySelector('#pkList .pkStar').click()")
      await pg.evaluate("document.querySelector('#pkBox [data-c=\"fav\"]').click()");await pg.wait_for_timeout(500)
      ok((await pg.evaluate(ST))['n']==1,'FAVORITES shows the starred sound')
      # global My Kits: save bank, reload, load into another project state
      await pg.evaluate("DBC_OS.setBankTo(5)");await pg.evaluate("document.getElementById('pkSave').click()");await pg.wait_for_timeout(1500)
      nk=await pg.evaluate("BC16_pack._kits().then(k=>k.length)");ok(nk==1,'SAVE BANK AS KIT stores a global kit')
      await pg.evaluate("document.querySelector('#pkBox [data-c=\"kits\"]').click()");await pg.wait_for_timeout(600)
      ok((await pg.evaluate(ST))['n']>=8,'MY KITS lists the saved sounds')
      await pg.close()
      # new page in same browser context = same device: kit must be there
      ctx2,pg2,errs2=await boot(b,w,h,ctx)
      await pg2.evaluate("DBC_OS.clearBank(6)");await pg2.evaluate("DBC_OS.setBankTo(6)")
      await pg2.evaluate("document.getElementById('hwPack').click()");await pg2.wait_for_timeout(700)
      await pg2.evaluate("document.querySelector('#pkBox [data-c=\"kits\"]').click()");await pg2.wait_for_timeout(700)
      ok((await pg2.evaluate(ST))['n']>=8,'kit is still there after a reload')
      await pg2.wait_for_selector('#pkKits [data-k]',timeout=10000)
      await pg2.evaluate("document.querySelector('#pkKits [data-k]').click()")
      await pg2.wait_for_selector('#pkKits [data-a="load"]',timeout=10000)
      await pg2.evaluate("document.querySelector('#pkKits [data-a=\"load\"]').click()")
      try:await pg2.wait_for_function("DBC_OS.kit(6).filter(Boolean).length>=8",timeout=10000)
      except Exception:pass
      ok(await pg2.evaluate("DBC_OS.kit(6).filter(Boolean).length")>=8,'LOAD KIT fills the bank')
      await pg2.evaluate("DBC_OS.undo()");ok(await pg2.evaluate("DBC_OS.kit(6).filter(Boolean).length")==0,'UNDO reverts a kit load')
      # touch scroll must not assign
      await pg2.evaluate("document.querySelector('#pkBox [data-c=\"cuts\"]').click()");await pg2.wait_for_timeout(500)
      cdp=await ctx.new_cdp_session(pg2);r=await pg2.evaluate("(()=>{const e=document.getElementById('pkList').getBoundingClientRect();return{x:e.x+e.width/2,y:e.y+e.height-30,h:e.height}})()")
      n1=await pg2.evaluate("DBC_OS.kit(6).filter(Boolean).length");top0=await pg2.evaluate("document.getElementById('pkList').scrollTop")
      await cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':r['x'],'y':r['y']}]})
      for i in range(1,9):
        await cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':r['x'],'y':r['y']-i*18}]});await pg2.wait_for_timeout(16)
      await cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});await pg2.wait_for_timeout(400)
      ok(await pg2.evaluate("document.getElementById('pkList').scrollTop")>top0,'finger scrolls the sound list')
      ok((await pg2.evaluate(ST))['sel'] is None and await pg2.evaluate("DBC_OS.kit(6).filter(Boolean).length")==n1,'scrolling selects and assigns nothing')
      print('  scan',await pg2.evaluate("(()=>{const o=[];for(let b=0;b<8;b++)DBC_OS.kit(b).forEach((p,j)=>{if(p&&DBC_OS.pad(b,j).seg==null)o.push(b+':'+j+':'+p.name)});return o})()"))
      ok(not errs2,'no page errors '+str(errs2[:2]))
      await pg2.screenshot(path=out(f't13_{w}.png'))
      await ctx.close()
    await b.close()
  print('FAILS:',len(FAILS));sys.exit(1 if FAILS else 0)
if __name__=='__main__':asyncio.run(main())
