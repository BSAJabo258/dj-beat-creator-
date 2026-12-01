"""Arrangement model v2: unit checks in Node, then in the app: an old (v2.6.0) project opens as the new model and plays the same
sequence, a saved arrangement round-trips through a project file, edits undo, and old editing tools keep the arrangement in step."""
import sys,pathlib,subprocess,json;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import URL,CHROME,out
from playwright.async_api import async_playwright
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
async def boot(b,w,h):
    ctx=await b.new_context(viewport={'width':w,'height':h});pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(URL);await pg.wait_for_timeout(600);await pg.evaluate("BC16_splash.end()");await pg.wait_for_timeout(1200)
    await pg.evaluate("[...document.querySelectorAll('#welcome button')].find(b=>/LET ME IN/i.test(b.textContent))?.click()")
    await pg.evaluate("document.querySelector('.gear[data-m=\"td1\"] [data-act=\"demo\"]').click()")
    try:await pg.wait_for_selector('#smartCard',timeout=300000)
    except Exception:pass
    await pg.evaluate("document.querySelector('#smartCard .scX')?.click()")
    await pg.wait_for_function("DBC_OS.ready()",timeout=60000)
    return ctx,pg,errs
async def main():
  r=subprocess.run(['node',str(pathlib.Path(__file__).parent/'arr_model.test.js')],capture_output=True,text=True);print(r.stdout.strip().splitlines()[-1])
  ok(r.returncode==0,'model unit checks (Node)')
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    ctx,pg,errs=await boot(b,1180,820)
    ok(await pg.evaluate("!!window.BC16_arr&&BC16_arr.VERSION===2"),'model is loaded in the app')
    snap=await pg.evaluate("DBC_OS.snapshot()")
    ok(snap.get('arr') and snap['arr']['v']==2 and isinstance(snap['song'],list),'a saved project carries both the arrangement and the plain song list')
    # 1. an old project: song list only
    old=dict(snap);old.pop('arr',None);old['song']=[0,0,1,0,2,3,3,1];old['songMode']=False
    await pg.evaluate("(d)=>DBC_OS.restore(d)",old);await pg.wait_for_timeout(300)
    a=await pg.evaluate("DBC_OS.arr()");sg=await pg.evaluate("DBC_OS.song().list")
    ok(sg==[0,0,1,0,2,3,3,1],'old song list is untouched')
    ok(a and a['v']==2 and len(a['clips'])==8,'it opens as an arrangement with one clip per part')
    ok(await pg.evaluate("(a)=>BC16_arr.validate(a).ok",a),'migrated arrangement is valid')
    ok(await pg.evaluate("(a)=>JSON.stringify(BC16_arr.toChain(a,p=>DBC_OS.snapshot().pats[p].bars))===JSON.stringify(DBC_OS.song().list)",a),'its chain equals the old song, so it plays the same sequence')
    # 2. it really plays that sequence
    await pg.evaluate("DBC_OS.playSong(0)");seen=[]
    for i in range(30):
        await pg.wait_for_timeout(250);pos=await pg.evaluate("DBC_OS.song().pos")
        if pos>=0 and (not seen or seen[-1]!=pos):seen.append(pos)
        if len(seen)>=3:break
    await pg.evaluate("DBC_OS.stop?DBC_OS.stop():0")
    ok(len(seen)>=2 and all(seen[i]==(seen[i-1]+1)%8 for i in range(1,len(seen))),'playback steps through the parts in order '+str(seen))
    await pg.evaluate("DBC_OS.togglePlay?DBC_OS.togglePlay():0")
    # 3. a saved arrangement with sections round-trips
    m="(()=>{let a=DBC_OS.arr();let r=BC16_arr.addSection(a,'Intro',0,4);r=BC16_arr.addSection(r.arr,'Verse',4,8);return DBC_OS.arrSet(r.arr)})()"
    ok((await pg.evaluate(m)).get('ok'),'arrSet accepts a valid arrangement with sections')
    ok(await pg.evaluate("DBC_OS.arr().sections.length")==2,'sections are kept')
    ok(await pg.evaluate("DBC_OS.song().list.join()")=='0,0,1,0,2,3,3,1','chain unchanged by adding sections')
    snap2=await pg.evaluate("DBC_OS.snapshot()");ok(len(snap2['arr']['sections'])==2,'sections are in the saved project')
    await pg.evaluate("(d)=>DBC_OS.restore(d)",snap2);ok(await pg.evaluate("DBC_OS.arr().sections.map(s=>s.name).join()")=='Intro,Verse','sections survive saving and reopening')
    # 4. undo
    n0=await pg.evaluate("DBC_OS.arr().sections.length")
    await pg.evaluate("(()=>{const r=BC16_arr.addSection(DBC_OS.arr(),'Hook',12,4);return DBC_OS.arrSet(r.arr)})()");ok(await pg.evaluate("DBC_OS.arr().sections.length")==n0+1,'a new section is added')
    await pg.evaluate("DBC_OS.undo()");ok(await pg.evaluate("DBC_OS.arr().sections.length")==n0,'UNDO takes that section back out')
    # 5. bad edits are refused and nothing changes
    bad=await pg.evaluate("(()=>{const a=DBC_OS.arr();a.clips[1].start=0;return DBC_OS.arrSet(a)})()");ok('err' in bad,'an overlapping arrangement is refused: '+str(bad.get('err'))[:60])
    ok(await pg.evaluate("DBC_OS.song().list.join()")=='0,0,1,0,2,3,3,1','a refused edit leaves the song alone')
    # 6. an older editing tool still works and the arrangement follows
    await pg.evaluate("DBC_OS.songAdd(5)");ok(await pg.evaluate("DBC_OS.arr().clips.length")==9 and await pg.evaluate("DBC_OS.arr().clips.at(-1).pat")==5,'adding a part the old way adds a clip')
    await pg.evaluate("DBC_OS.songDel(0)");ok(await pg.evaluate("DBC_OS.arr().clips.length")==8 and await pg.evaluate("DBC_OS.arr().clips[0].start")==0,'deleting a part the old way closes the gap')
    # 7. newer / damaged files do not crash
    fut=dict(snap);fut['arr']={'v':9,'x':1};fut['song']=[1,2,3]
    await pg.evaluate("(d)=>DBC_OS.restore(d)",fut);ok(await pg.evaluate("DBC_OS.song().list.join()")=='1,2,3' and await pg.evaluate("DBC_OS.arr().v")==2,'a newer arrangement version falls back to the song')
    ok(len(await pg.evaluate("DBC_OS.arrNote()"))>10,'and the app has a plain note about it')
    dmg=dict(snap);dmg['arr']={'v':2,'tracks':[],'clips':[],'sections':[]};dmg['song']=[2,2];await pg.evaluate("(d)=>DBC_OS.restore(d)",dmg)
    ok(await pg.evaluate("DBC_OS.song().list.join()")=='2,2','a damaged arrangement falls back to the song')
    # 8. stale arr vs song disagree: the song (what actually played) wins
    st=dict(snap2);st['song']=[4,4,4];await pg.evaluate("(d)=>DBC_OS.restore(d)",st);ok(await pg.evaluate("DBC_OS.song().list.join()")=='4,4,4' and await pg.evaluate("DBC_OS.arr().clips.length")==3,'if the arrangement and song disagree, the song wins')
    ok(not errs,'no page errors '+str(errs[:2]))
    await b.close()
  print('FAILS:',len(FAILS));sys.exit(1 if FAILS else 0)
if __name__=='__main__':asyncio.run(main())
