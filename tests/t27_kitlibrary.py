"""KIT LIBRARY: with NO song loaded, add a zip once -> sorted/labeled packs in a carousel -> hear -> load whole pack (starts an empty
project) -> banks hold the right sounds -> borrow a sound -> add-mode merge -> persists after reload -> delete."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import URL,CHROME,out
from t18_kitimport import make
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
    ok(not await pg.evaluate("DBC_OS.ready()"),'no song is loaded')
    await pg.evaluate("[...document.querySelectorAll('#welcome button')].find(b=>/LET ME IN/i.test(b.textContent))?.click()")
    await pg.wait_for_timeout(2500)
    ok(await pg.evaluate("!document.getElementById('klBox')||document.getElementById('klBox').hidden"),'library does not pop over the instrument at launch')
    await pg.click('#rail .rb[data-grp="home"]');await pg.click('#pTools');await pg.locator('#pToolsMenu .ptitem',has_text='MY KITS').click()
    await pg.wait_for_function("document.getElementById('klBox')&&!document.getElementById('klBox').hidden",timeout=15000)
    ok(True,'SOURCE tools open the kit library')
    ok('Add your kits once' in await pg.evaluate("document.getElementById('klBox').textContent"),'empty state tells you to add kits once')
    await pg.screenshot(path=out('kl_empty.png'))
    await pg.set_input_files('#klBox input[data-in=zip]',zp)
    await pg.wait_for_function("BC16_kits.state().packs.length>0",timeout=60000)
    st=await pg.evaluate("BC16_kits.state()");print('  packs',st['packs'])
    ok(len(st['packs'])>=1 and st['packs'][0]['count']>5,f'zip sorted into {len(st["packs"])} pack(s): {st["packs"][0]["banks"]}')
    ok(await pg.evaluate("document.querySelectorAll('.klCard').length")>=1,'carousel shows pack cards')
    ok(await pg.evaluate("document.querySelectorAll('.klChips em').length")>=2,'cards are labeled by bank (drums / 808 / chops ...)')
    await pg.screenshot(path=out('kl_pack.png'))
    # hear
    await pg.click('[data-a=prev]');ok(True,'preview runs')
    # load whole pack (no song yet)
    await pg.click('[data-a=pack]')
    await pg.wait_for_function("DBC_OS.ready()&&DBC_OS.kit(0).filter(x=>x).length>0",timeout=90000)
    k0=await pg.evaluate("DBC_OS.kit(0).filter(x=>x).map(p=>p.name+'/'+p.role)");print('  bank A',k0[:6])
    ok(len(k0)>=4,f'project started and bank A has {len(k0)} sounds')
    # the pack loads bank by bank: wait until it stops changing
    prev=None
    for _ in range(30):
      nb=await pg.evaluate("[0,1,2,3,4,5,6,7].map(i=>DBC_OS.kit(i).filter(x=>x).length)")
      if nb==prev and sum(1 for n in nb if n>0)>=2:break
      prev=nb;await pg.wait_for_timeout(500)
    print('  banks',nb)
    ok(sum(1 for n in nb if n>0)>=2,'pack spread over several banks')
    ok(not await pg.evaluate("!!document.getElementById('smartCard')"),'no stray smart card from the placeholder loop')
    # borrow into bank H
    await pg.click('.klDest [data-d="7"]');await pg.click('[data-a=exp]');await pg.click('[data-a=brw]')
    ok(await pg.evaluate("DBC_OS.kit(7).filter(x=>x).length")==1,'borrowed one sound onto bank H')
    # add mode merge into H
    await pg.click('[data-a=mode]');await pg.click('[data-a=lb]');await pg.wait_for_timeout(2500)
    nH=await pg.evaluate("DBC_OS.kit(7).filter(x=>x).length");ok(nH>1,f'ADD mode merged a bank into H without replacing ({nH} sounds)')
    # persists
    await pg.screenshot(path=out('kl_loaded.png'))
    await pg.reload();await pg.wait_for_timeout(1200);await pg.evaluate("BC16_splash.end&&BC16_splash.end()")
    await pg.evaluate("BC16_kits.open()");await pg.wait_for_timeout(800)
    ok(await pg.evaluate("document.querySelectorAll('.klCard').length")>=1,'packs are still there after reload (no re-adding)')
    # delete
    pg.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await pg.click('[data-a=del]');await pg.wait_for_timeout(800)
    ok(await pg.evaluate("document.querySelectorAll('.klCard').length")==0,'DELETE removes the pack')
    bad=[e for e in errs if 'favicon' not in e];ok(not bad,f'no page errors {bad[:2]}')
    await ctx.close()
    # phone layout
    ctx,pg,errs=await fresh(b,390,844)
    await pg.evaluate("[...document.querySelectorAll('#welcome button')].find(b=>/LET ME IN/i.test(b.textContent))?.click()");await pg.wait_for_timeout(2500)
    await pg.evaluate("BC16_kits.open()");await pg.wait_for_timeout(500)
    await pg.set_input_files('#klBox input[data-in=zip]',zp);await pg.wait_for_function("BC16_kits.state().packs.length>0",timeout=60000)
    await pg.screenshot(path=out('kl_phone.png'))
    w=await pg.evaluate("[document.getElementById('klBox').scrollWidth,innerWidth]");ok(w[0]<=w[1]+2,f'phone layout does not overflow sideways {w}')
    await ctx.close();await b.close()
  print('FAILS',len(FAILS));sys.exit(1 if FAILS else 0)
asyncio.run(main())
