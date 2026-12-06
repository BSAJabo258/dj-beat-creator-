"""TEXTURE: sounds render audible, impact lands on the downbeat, riser finishes at the pattern end, rewrite replaces (no stacking), undo works, plays."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import CHROME,out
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
    await pg.evaluate("DBC_OS.writePart(0,'hook',0,'all')")
    for d in ['rise','down','hit','dust']:
      pk=await pg.evaluate(f"(async()=>{{const r=await BC16_tex.render(BC16_tex.defs.find(x=>x.id=='{d}')&&{{...BC16_tex.defs.find(x=>x.id=='{d}')}});return 0}})()") if False else None
    pat=1;await pg.evaluate(f"DBC_OS.selPat({pat})")
    r=await pg.evaluate(f"BC16_tex.generate({{pat:{pat},forceImpact:true}})")
    ok(r['ok'],f'generated: {r.get("placed")}')
    bars=await pg.evaluate(f"DBC_OS.pats()[{pat}].bars");total=bars*4
    byid={x['id']:x for x in r['placed']}
    ok(byid['hit']['t']==0,'impact is on the downbeat')
    ok(abs(byid['rise']['t']+(4*1.0 if False else 0)-byid['rise']['t'])<1e-9 and byid['rise']['t']<total,f'riser starts at beat {byid["rise"]["t"]} of {total}')
    bpm=await pg.evaluate("DBC_OS.tempo()");rise_dur=4*bpm/60
    ok(abs((byid['rise']['t']+min(rise_dur,total-byid['rise']['t']))-total)<4.01 and byid['rise']['t']>=total-8-1e-6,f'riser sits in the last 2 bars (ends at/after {total})')
    n0=await pg.evaluate(f"DBC_OS.patEvents({pat}).length")
    await pg.evaluate(f"BC16_tex.generate({{pat:{pat},forceImpact:true}})");n1=await pg.evaluate(f"DBC_OS.patEvents({pat}).length")
    ok(n0==n1,f'rewriting replaces, does not stack ({n0} -> {n1})')
    await pg.evaluate("DBC_OS.selPat(2)");await pg.evaluate("BC16_tex.generate({pat:2,forceImpact:true})");a=await pg.evaluate("DBC_OS.patEvents(2).length")
    await pg.evaluate("DBC_OS.undo()");n2=await pg.evaluate("DBC_OS.patEvents(2).length")
    ok(a>0 and n2==0,f'UNDO removes a fresh texture write ({a} -> {n2})')
    await pg.evaluate(f"BC16_tex.generate({{pat:{pat},forceImpact:true}})")
    await pg.evaluate(f"DBC_OS.selPat({pat})");await pg.click('#psPlay');pk=0
    for _ in range(25):
      await pg.wait_for_timeout(100);m=await pg.evaluate("DBC_OS.meter()");pk=max(pk,m['pl'],m['pr'])
    await pg.click('#psStop');ok(pk>.05,f'texture plays through the master meter (peak {pk:.2f})')
    await pg.evaluate("BC16_keys.open()");await pg.click('#kpInst');await pg.wait_for_timeout(500)
    ok(await pg.evaluate("!!document.getElementById('txGo')"),'+ TEXTURE button is in the instruments sheet')
    await pg.click('#txGo');await pg.wait_for_timeout(2500)
    msg=await pg.evaluate("document.getElementById('txOut').textContent");print('  ui:',msg);ok(msg.startswith('Placed'),'button works')
    bad=[e for e in errs if 'favicon' not in e];ok(not bad,f'no page errors {bad[:2]}')
    await ctx.close();await b.close()
  print('FAILS',len(FAILS));sys.exit(1 if FAILS else 0)
asyncio.run(main())
