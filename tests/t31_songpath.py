"""SONG PATH wizard + Android folder help. Real Android pickers are NOT exercised (mock plugin)."""
import sys,pathlib,base64;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import URL,CHROME,out
from t17_keysplay import boot
from t18_kitimport import make
from playwright.async_api import async_playwright
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    ctx,pg,errs=await boot(b,1180,820)
    ok(await pg.evaluate("!!document.getElementById('hwPath')"),'SONG PATH button exists')
    await pg.evaluate("document.getElementById('hwPath').click()");await pg.wait_for_timeout(300)
    ok(await pg.evaluate("document.querySelectorAll('#spBox .spN').length")==6,'six steps shown')
    st=await pg.evaluate("BC16_path.steps()");print('  ',[(s['n'],s['done'],s['here']) for s in st])
    ok(st[0]['done']==True,'step 1 ticks because the project has sounds')
    ok(await pg.evaluate("BC16_path.here()")>=1,'YOU ARE HERE moves past finished steps')
    await pg.screenshot(path=out('path.png'))
    # SHOW ME on mixer step
    await pg.click('#spBox [data-go="4"]');await pg.click('#spBox [data-show="4"]');await pg.wait_for_timeout(200)
    ok(await pg.evaluate("document.getElementById('hwMix').classList.contains('spPulse')"),'SHOW ME pulses the real MIXER button')
    # open mixer from path
    await pg.evaluate("document.getElementById('hwPath').click()");await pg.click('#spBox [data-go="4"]');await pg.click('#spBox [data-act="0"]');await pg.wait_for_timeout(200)
    ok(await pg.evaluate("BC16_mix.isOpen()&&!BC16_path.isOpen()"),'OPEN THE MIXER closes the path and opens the mixer')
    await pg.evaluate("BC16_mix.close()")
    await pg.evaluate("document.getElementById('hwPath').click()");await pg.click('#spBox .spMap summary');await pg.click('#spBox [data-map="1"]');await pg.wait_for_timeout(300)
    ok(await pg.evaluate("BC16_ws.isOpen()"),'WHERE IS EVERYTHING opens the workstation');await pg.evaluate("BC16_ws.close()")
    await pg.evaluate("document.getElementById('hwPath').click()");await pg.click('#spBox [data-fix=undo]');ok(True,'UNDO button runs')
    await pg.evaluate("BC16_path.close()")
    bad=[e for e in errs if 'favicon' not in e];ok(not bad,f'no page errors {bad[:2]}')
    await ctx.close()
    # phone
    ctx,pg,errs=await boot(b,390,844);await pg.evaluate("BC16_path.open()");await pg.wait_for_timeout(300)
    ok(await pg.evaluate("(()=>{const c=document.querySelector('.spCard').getBoundingClientRect();return c.right<=innerWidth+1&&c.left>=-1})()"),'phone: card fits the width');await pg.screenshot(path=out('path_phone.png'))
    await ctx.close()
    # folder help card with mock native plugin
    zb=base64.b64encode(open(make(),'rb').read()).decode()
    ctx=await b.new_context(viewport={'width':1180,'height':820})
    await ctx.add_init_script("window.BC16_TEST_AUTOKITS=0;window.__Z=Uint8Array.from(atob('%s'),c=>c.charCodeAt(0));"%zb)
    await ctx.add_init_script("""(()=>{window.__ents=async()=>{if(!window.__E){const f=[];await BC16_import._readZip(window.__Z.buffer.slice(0),'',f,0);window.__E=f}return window.__E};const Z=window.__Z,st=window.__st={granted:false,asked:0,scanned:0,picks:0};const api={zipList:async()=>({id:'z',entries:(await window.__ents()).map(e=>({name:e.path,size:e.bytes.length}))}),zipRead:async({name})=>{const e=(await window.__ents()).find(x=>x.path===name);let s='';for(let i=0;i<e.bytes.length;i+=8192)s+=String.fromCharCode.apply(null,e.bytes.subarray(i,i+8192));return{data:btoa(s)}},zipDone:async()=>{},hasAllFiles:async()=>({supported:true,granted:st.granted}),askAllFiles:async()=>{st.asked++},
     scanPath:async()=>{st.scanned++;return{root:'Download',tree:'path:/x',files:[{name:'K.zip',path:'Download/K.zip',size:Z.length,uri:'file:///k'}]}},pick:async()=>{st.picks++;return{root:'x',tree:'tree',files:[]}},
     read:async({offset,length})=>{const part=Z.slice(offset,offset+length);let s='';for(let i=0;i<part.length;i+=8192)s+=String.fromCharCode.apply(null,part.subarray(i,i+8192));return{data:btoa(s),n:part.length}}};
     window.Capacitor={isNativePlatform:()=>true,registerPlugin:()=>api,Plugins:{},getPlatform:()=>'android'}})()""")
    pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));await pg.goto(URL);await pg.wait_for_timeout(600);await pg.evaluate("BC16_splash.end()");await pg.wait_for_timeout(1500)
    await pg.evaluate("BC16_kits.open()");await pg.wait_for_timeout(400)
    await pg.evaluate("document.querySelector('label.klb [data-in=dir]').parentElement.click()");await pg.wait_for_timeout(300)
    ok('USE THIS FOLDER' in await pg.evaluate("document.getElementById('klHelp')?document.getElementById('klHelp').textContent:''"),'+ FOLDER first shows what to tap (USE THIS FOLDER)')
    await pg.screenshot(path=out('folder_help.png'))
    await pg.click('#klHelp [data-h=dl]');await pg.wait_for_timeout(500)
    ok(await pg.evaluate("window.__st.asked")==1 and await pg.evaluate("window.__st.scanned")==0,'without permission it opens the settings screen and does not scan')
    await pg.evaluate("window.__st.granted=true");await pg.evaluate("document.querySelector('[data-a=scandl]').click()");
    await pg.wait_for_function("BC16_kits.state().packs.length>0",timeout=60000)
    ok(await pg.evaluate("window.__st.scanned")==1,'with permission SCAN DOWNLOADS reads the Downloads folder and loads the kit')
    ok(await pg.evaluate("localStorage.getItem('bc16:kl:tree')")=='path:/x','Downloads is remembered for next start')
    bad=[e for e in errs if 'favicon' not in e];ok(not bad,f'no page errors {bad[:2]}')
    await ctx.close();await b.close()
  print('FAILS',len(FAILS));sys.exit(1 if FAILS else 0)
asyncio.run(main())
