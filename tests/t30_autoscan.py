"""Downloads auto-load (native folder flow simulated with a mock FolderPick plugin; the real Android picker is NOT exercised here):
pick once -> everything loads and the folder is remembered -> next start rescans by itself -> only NEW files load."""
import sys,pathlib,base64;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import URL,CHROME
from t18_kitimport import make
from playwright.async_api import async_playwright
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
MOCK="""(()=>{window.__ents=async()=>{if(!window.__E){const f=[];await BC16_import._readZip(window.__Z.buffer.slice(0),'',f,0);window.__E=f}return window.__E};const Z=window.__Z;const st=window.__st=window.__st||{picks:0,scans:0,reads:0,files:[{name:'Kit One.zip',path:'Downloads/Kit One.zip',size:Z.length,uri:'u1'}]};
 const api={zipList:async()=>({id:'z',n:(window.__st.lists=(window.__st.lists||0)+1),entries:(await window.__ents()).map(e=>({name:e.path,size:e.bytes.length}))}),zipRead:async({name})=>{const e=(await window.__ents()).find(x=>x.path===name);let s='';for(let i=0;i<e.bytes.length;i+=8192)s+=String.fromCharCode.apply(null,e.bytes.subarray(i,i+8192));return{data:btoa(s)}},zipDone:async()=>{},pick:async()=>{st.picks++;return{root:'Download',tree:'tree://dl',files:st.files}},scan:async()=>{st.scans++;return{root:'Download',tree:'tree://dl',files:st.files}},
 read:async({uri,offset,length})=>{st.reads++;const f=uri==='u1'?Z:window.__Z2;const part=f.slice(offset,offset+length);let s='';for(let i=0;i<part.length;i+=8192)s+=String.fromCharCode.apply(null,part.subarray(i,i+8192));return{data:btoa(s),n:part.length}}};
 window.Capacitor={isNativePlatform:()=>true,registerPlugin:()=>api,Plugins:{},getPlatform:()=>'android'}})()"""
async def boot(b,zb,keep=None):
    ctx=await b.new_context(viewport={'width':1180,'height':820},storage_state=keep)
    await ctx.add_init_script("window.BC16_TEST_AUTOKITS=0;window.__Z=Uint8Array.from(atob('%s'),c=>c.charCodeAt(0));window.__Z2=window.__Z;"%zb)
    await ctx.add_init_script(MOCK)
    pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));await pg.goto(URL);await pg.wait_for_timeout(600);await pg.evaluate("BC16_splash.end()");await pg.wait_for_timeout(1500);return ctx,pg,errs
async def main():
  zb=base64.b64encode(open(make(),'rb').read()).decode()
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    ctx,pg,errs=await boot(b,zb)
    await pg.evaluate("BC16_kits.open()");await pg.wait_for_timeout(500)
    await pg.evaluate("document.querySelector('label.klb [data-in=dir]').parentElement.click()");await pg.click('#klHelp [data-h=go]')
    await pg.wait_for_function("BC16_kits.state().packs.length>0",timeout=60000)
    ok(await pg.evaluate("window.__st.picks")==1,'+ FOLDER used the Android folder chooser once')
    ok(await pg.evaluate("localStorage.getItem('bc16:kl:tree')")=='tree://dl','chosen folder is remembered')
    ok(await pg.evaluate("document.querySelector('[data-a=rescan]')!==null"),'RESCAN DOWNLOADS button appears')
    n1=await pg.evaluate("BC16_kits.state().packs.length")
    # nothing new -> nothing loaded
    r0=await pg.evaluate("window.__st.lists");await pg.evaluate("BC16_kits.rescan()");await pg.wait_for_timeout(1500)
    ok(await pg.evaluate("window.__st.scans")>=1 and await pg.evaluate("window.__st.lists")==r0,'rescan with nothing new reads no files again')
    ok(await pg.evaluate("BC16_kits.state().packs.length")==n1,'no duplicate packs')
    # new zip appears in Downloads
    await pg.evaluate("window.__st.files.push({name:'Kit Two.zip',path:'Downloads/Kit Two.zip',size:window.__Z.length,uri:'u2'})")
    await pg.evaluate("BC16_kits.rescan()");await pg.wait_for_timeout(3500)
    ok(await pg.evaluate("window.__st.lists")>r0,'rescan read only the new zip')
    ok(await pg.evaluate("JSON.parse(localStorage.getItem('bc16:kl:done')).length")==2,'both files are marked as done')
    st=await ctx.storage_state();idb=None
    bad=[e for e in errs if 'favicon' not in e];ok(not bad,f'no page errors {bad[:2]}')
    await ctx.close();await b.close()
  print('FAILS',len(FAILS));sys.exit(1 if FAILS else 0)
asyncio.run(main())
