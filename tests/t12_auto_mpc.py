"""AUTO MPC: one button chops the demo song, fills the banks, edits every pad; one UNDO takes it all back."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
from _common import URL,CHROME,LAUNCH_ARGS,out
import asyncio,json
from playwright.async_api import async_playwright
FAILS=[]
def check(ok,what):
  print(('ok   ' if ok else 'FAIL ')+what)
  if not ok:FAILS.append(what)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=LAUNCH_ARGS)
    ctx=await b.new_context(viewport={'width':1440,'height':900});pg=await ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
    await pg.goto(URL);await pg.wait_for_timeout(800)
    await pg.evaluate("window.BC16_splash&&BC16_splash.end()");await pg.wait_for_timeout(1100)
    await pg.evaluate("document.querySelector('[data-w=\"skip\"]')&&document.querySelector('[data-w=\"skip\"]').click()")
    await pg.evaluate("document.querySelector('.gear[data-m=\"td1\"] [data-act=\"demo\"]').click()");await pg.wait_for_selector('#smartCard',timeout=300000)
    await pg.evaluate("document.querySelector('#smartCard .scX').click()");await pg.evaluate("goPage('pads')");await pg.wait_for_timeout(600)
    before=await pg.evaluate("[0,1,2,3,4,5,6,7].map(b=>DBC_OS.kit(b).filter(Boolean).length)");print('banks before',before)
    undo0=await pg.evaluate("BC16_IN.PS().undo.length")
    key=await pg.evaluate("[...document.querySelectorAll('#machKeys .mk')].map(x=>x.innerText.trim())");check(any('AUTO MPC' in k for k in key),'AUTO MPC key on the drum machine '+str(key))
    await pg.evaluate("[...document.querySelectorAll('#machKeys .mk')].find(x=>x.innerText.includes('AUTO MPC')).click()")
    await pg.wait_for_selector('#ampCard',timeout=120000)
    r=await pg.evaluate("BC16_auto.last()");print(json.dumps(r)[:900])
    after=await pg.evaluate("[0,1,2,3,4,5,6,7].map(b=>DBC_OS.kit(b).filter(Boolean).length)");print('banks after',after)
    check(await pg.evaluate("document.getElementById('mode').value") in ('lock','lockg'),'song cut beat-locked')
    banks=await pg.evaluate("BC16_IN.PS().banks.map(B=>B.filter(Boolean).map(p=>({n:p.name,r:p.role,a:!!(p.auto&&p.auto.by==='AUTO MPC'),s:p.seg[0][0]})))")
    def find(pref):return next((i for i,B in enumerate(banks) if B and all(x['a'] for x in B) and B[0]['n'].startswith(pref)),None)
    D=find('KICK');C=find('CHOP');print('drums bank',D,'chops bank',C)
    check(D is not None and len(banks[D])>=8,'a bank of this song\'s drum hits')
    check(C is not None and len(banks[C])>=8,'a bank of chops')
    check(all(after[b]==before[b] for b in range(8) if before[b] and b not in (D,C)),'Smart Start banks kept')
    check(C is not None and [x['s'] for x in banks[C]]==sorted(x['s'] for x in banks[C]),'chops are in song order')
    lay=await pg.evaluate(f"BC16_IN.PS().banks[{D}].slice(0,4).map(p=>p&&p.role)");print('drum row 1',lay)
    check(lay[0]=='kick','pad 1 of the drum bank is a kick')
    eq=await pg.evaluate("""(()=>{const P=BC16_IN.PS();let n=0,eq=0,clip=0,bad=[];P.banks.forEach((B,b)=>B.forEach((p,j)=>{if(!p||p.role==='cue')return;n++;if(p.eq){eq++;const f=BC16_IN.featPad(p);if(f&&f.peak*(p.gain??1)>1.0001)clip++;
      const r=p.auto&&p.auto.role;if(r&&r!=='kick'&&r!=='bass'&&r!=='loop'&&!(p.eq.hp>=100))bad.push(b+':'+j+':'+r)}}));return{n,eq,clip,bad}})()""");print('eq',eq)
    check(eq['eq']==eq['n'],'every pad but the DJ cues has an EQ ('+str(eq['eq'])+'/'+str(eq['n'])+')')
    check(eq['clip']==0,'no pad clips after level matching')
    check(not eq['bad'],'everything above the kick/808/loop is high-passed '+str(eq['bad'][:5]))
    hats=await pg.evaluate(f"BC16_IN.PS().banks[{D}].filter(p=>p&&(p.role==='hat'||p.role==='open')).map(p=>p.choke)");check(all(c==1 for c in hats) and hats,'hats share a choke group '+str(hats))
    kick=await pg.evaluate(f"BC16_IN.PS().banks[{D}][0]");check(bool(kick and kick.get('mono')),'kick is mono')
    # plays through the EQ path without errors
    await pg.evaluate("for(let j=0;j<16;j++)DBC_OS.hear({k:'pad',b:"+str(D)+",j})");await pg.wait_for_timeout(400)
    # pad editor shows the EQ line; EQ toggles off and back
    await pg.evaluate(f"DBC_OS.tweak({D},0)");await pg.wait_for_timeout(300)
    t=await pg.evaluate("document.getElementById('ampEqT').textContent");print('editor:',t);check(t.startswith('EQ: HP'),'pad editor shows the EQ line')
    await pg.evaluate("document.getElementById('ampEqB').click()");off=await pg.evaluate(f"BC16_IN.PS().banks[{D}][0].eq.off");check(off is True,'EQ OFF works')
    await pg.evaluate("document.getElementById('ampEqB').click()")
    await pg.screenshot(path=out('amp_d.png'))
    # one UNDO for the whole run (the EQ toggles above are two more)
    await pg.evaluate("DBC_OS.undo();DBC_OS.undo();DBC_OS.undo()")
    back=await pg.evaluate("[0,1,2,3,4,5,6,7].map(b=>DBC_OS.kit(b).filter(Boolean).length)");print('after undo',back)
    check(back==before,'one UNDO restores every bank')
    check(await pg.evaluate("BC16_IN.PS().undo.length")==undo0,'the run left exactly one undo step')
    # pressing it twice re-uses its own banks instead of refusing them
    await pg.evaluate("BC16_auto.run()");await pg.wait_for_timeout(300);r2=await pg.evaluate("BC16_auto.run()")
    check(r2 and not r2.get('err') and len(r2['place']['done'])>=2,'second run rewrites its own banks '+str(r2 and r2['place']))
    print('errors:',errs);check(not errs,'no page errors')
    await ctx.close()
    # phone portrait: card fits, button reachable
    ctx=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);pg=await ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
    await pg.goto(URL);await pg.wait_for_timeout(800);await pg.evaluate("window.BC16_splash&&BC16_splash.end()");await pg.wait_for_timeout(1100)
    await pg.evaluate("document.querySelector('[data-w=\"skip\"]')&&document.querySelector('[data-w=\"skip\"]').click()")
    await pg.evaluate("document.querySelector('.gear[data-m=\"td1\"] [data-act=\"demo\"]').click()");await pg.wait_for_selector('#smartCard',timeout=300000)
    await pg.evaluate("document.querySelector('#smartCard .scX').click()");await pg.evaluate("goPage('pads')");await pg.wait_for_timeout(600)
    await pg.evaluate("BC16_auto.run()");await pg.wait_for_selector('#ampCard')
    bx=await pg.evaluate("(()=>{const r=document.getElementById('ampCard').getBoundingClientRect();return[r.left,r.right,r.top,r.bottom]})()")
    check(bx[0]>=0 and bx[1]<=390 and bx[2]>=0,'card fits a phone screen '+str(bx))
    await pg.screenshot(path=out('amp_m.png'))
    print('errors:',errs);check(not errs,'no page errors on phone')
    await b.close()
  print('PASS' if not FAILS else 'FAIL',len(FAILS),'failures')
asyncio.run(main())
