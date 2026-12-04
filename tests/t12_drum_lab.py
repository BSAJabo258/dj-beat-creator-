"""Drum Lab replaces Pack Factory (2.6.4-beta): no music-API code or requests, no API key field,
the old saved key and jobs are cleared, and tracks already in the device library still show."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio,json
from _common import URL,DIST_URL,CHROME,ROOT
from playwright.async_api import async_playwright
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
BANNED=('erweima','apibox','sunoapi.org/api-key','/api/v1/generate')
OLD={'bc16:pf:key':'"test-key-123"','bc16:pf:jobs':json.dumps([{'id':'j1','g':'detroit','t':'flip','state':'sent','task':'t1','t0':0,'ts':0}]),
     'bc16:pf:g':'["detroit"]','bc16:pf:t':'["flip"]'}
PUT_ITEM="""()=>new Promise(res=>{const r=indexedDB.open('bc16lib',1);r.onupgradeneeded=()=>r.result.createObjectStore('items',{keyPath:'id'});
 r.onsuccess=()=>{const t=r.result.transaction('items','readwrite');t.objectStore('items').put({id:'old-track-1',g:'detroit',t:'flip',
 title:'Old Saved Track',tags:'',dur:30,url:'',img:'',created:1,blob:new Blob([new Uint8Array(8)],{type:'audio/mpeg'})});t.oncomplete=()=>{r.result.close();res(true)}}})"""
async def check(b,url,name):
    print(f'== {name}')
    ctx=await b.new_context(viewport={'width':1180,'height':820});pg=await ctx.new_page()
    errs=[];reqs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:150]));pg.on('request',lambda r:reqs.append(r.url))
    await pg.goto(url);await pg.wait_for_timeout(500)
    # what an older version left on this device: a saved key, live jobs, choices and one saved track
    await pg.evaluate("(o)=>{for(const k in o)localStorage.setItem(k,o[k])}",OLD);await pg.evaluate(PUT_ITEM)
    await pg.reload();await pg.wait_for_timeout(600);await pg.evaluate("BC16_splash.end()");await pg.wait_for_timeout(1200)
    await pg.evaluate("[...document.querySelectorAll('#welcome button')].find(b=>/LET ME IN/i.test(b.textContent))?.click()")
    left=await pg.evaluate("(ks)=>ks.filter(k=>localStorage.getItem(k)!==null)",list(OLD))
    ok(left==[],f'old Pack Factory key, jobs and choices cleared (left: {left})')
    await pg.evaluate("goPage('factory')");await pg.wait_for_timeout(1500)
    ok(await pg.evaluate("document.body.dataset.pg")=='factory','the library page opens')
    ok(await pg.evaluate("!document.getElementById('pfKey')&&!document.getElementById('pfBuild')"),'no API key field or BUILD LIBRARY button')
    ok(await pg.evaluate("/DRUM LAB/.test(document.getElementById('osFactory').textContent)"),'the page says DRUM LAB')
    ok(await pg.evaluate("!!document.getElementById('dlBrain')"),'OPEN BEAT BRAIN button is there')
    ok(await pg.evaluate("/Old Saved Track/.test(document.getElementById('pfItems').textContent)"),'a track saved before the upgrade is still in the library')
    await pg.wait_for_timeout(9000)  # the old code polled the service every 8 s
    hits=[u for u in reqs if any(x in u for x in BANNED)]
    ok(hits==[],f'no request to a music-generation service ({len(reqs)} requests seen, banned: {hits[:3]})')
    ok(errs==[],f'no page errors {errs[:3]}')
    await ctx.close()
async def main():
    for f in ['index.html','sw.js',*sorted(str(p.relative_to(ROOT)) for p in (ROOT/'js').glob('*.js')),'dist/DJ_Beat_Creator.html']:
        s=(ROOT/f).read_text(encoding='utf-8')
        bad=[x for x in BANNED if x in s]
        ok(not bad,f'{f} has no music-API address {bad}')
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
        await check(b,URL,'index.html')
        await check(b,DIST_URL,'single file (dist)')
        await b.close()
    print('FAILED: '+str(len(FAILS)) if FAILS else 'all ok');sys.exit(1 if FAILS else 0)
asyncio.run(main())
