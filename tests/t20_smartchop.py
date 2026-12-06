"""SMART CHOP: Classic cuts on hits, Musical cuts on the beat grid, Performance gives ~16 spread cuts."""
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
    ctx,pg,errs=await boot(b,1180,820)
    await pg.evaluate("goPage('chop')");await pg.wait_for_timeout(800)
    ok(await pg.evaluate("!!document.getElementById('scBox')&&document.getElementById('scBox').getClientRects().length>0"),'SMART CHOP bar is on the chop page')
    R={}
    for k in['classic','musical','performance']:
        await pg.evaluate("(k)=>document.querySelector('#scBox [data-k='+k+']').click()",k);await pg.wait_for_timeout(1500)
        R[k]=await pg.evaluate("(()=>{const n=DBC_OS.nSlices(),sr=DBC_OS.rate(),bpm=+document.getElementById('bpm').value,beat=60/bpm,st=[];for(let i=0;i<n;i++)st.push(DBC_OS.slice(i).s/sr);const d=st.slice(1).map((t,i)=>t-st[i]),srt=[...d].sort((a,b)=>a-b),med=srt[Math.floor(srt.length/2)];return{n,bpm,med,off:d.filter(x=>Math.abs(x-med)<.03).length/Math.max(1,d.length),msg:document.getElementById('scMsg').textContent}})()")
        print('  ',k,R[k])
    ok(R['classic']['n']>R['performance']['n'],f"classic ({R['classic']['n']}) cuts more finely than performance ({R['performance']['n']})")
    ok(6<=R['performance']['n']<=26,f"performance gives about one bank of pads ({R['performance']['n']})")
    ok(R['musical']['off']>=.9,f"musical cuts are evenly spaced on the grid ({round(R['musical']['off']*100)}% equal spacing within 30 ms)")
    ok(R['musical']['n']!=R['classic']['n'],'musical differs from classic')
    ok(all('slices' in R[k]['msg'] for k in R),'each mode reports what it did')
    ok(not errs,'no page errors '+str(errs[:2]))
    print(errs)
    await pg.screenshot(path=out('t20_smartchop.png'))
    await ctx.close();await b.close()
  print('FAILS:',len(FAILS));sys.exit(1 if FAILS else 0)
asyncio.run(main())
