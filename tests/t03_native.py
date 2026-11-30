import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
from _common import URL,DIST_URL,CHROME,out
import asyncio
from playwright.async_api import async_playwright
STUB="""window.__saved=[];window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',Plugins:{
 Filesystem:{writeFile:async o=>{window.__saved.push(o.path+':'+o.data.length);return{uri:'file:///data/'+o.path}}},
 Share:{share:async o=>{window.__shared=o.title}}}};"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    ctx=await b.new_context(viewport={'width':915,'height':412},is_mobile=True,has_touch=True,device_scale_factor=2)
    await ctx.add_init_script(STUB);pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
    await pg.goto(DIST_URL);await pg.wait_for_timeout(1500)
    print('native class:',await pg.evaluate("document.documentElement.classList.contains('native')"))
    await pg.click('[data-w="skip"]');await pg.evaluate("document.querySelector('.gear[data-m=\"td1\"] [data-act=\"demo\"]').click()");await pg.wait_for_selector('#smartCard',timeout=300000)
    await pg.screenshot(path=out('nat_land.png'))
    print('back #1 (closes strip):',await pg.evaluate("BC16_back()"),await pg.evaluate("!!document.getElementById('smartCard')"))
    print('back #2 (to floor):',await pg.evaluate("BC16_back()"));await pg.wait_for_timeout(600);print('  page',await pg.evaluate("document.body.dataset.pg"))
    print('back #3 (leave app):',await pg.evaluate("BC16_back()"))
    await pg.evaluate("(()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['RIFFtest'],{type:'audio/wav'}));a.download='My Beat.wav';document.body.append(a);a.click()})()")
    await pg.wait_for_timeout(800);print('export ->',await pg.evaluate("window.__saved"),'shared:',await pg.evaluate("window.__shared"))
    await b.close();print('errors',errs)
asyncio.run(main())
