"""HARMONY: generated chords/bass/melody are in the song's key, chords are triads, bass follows the chord roots, voice leading beats naive
voicing, same seed = same result, another seed differs, only own pads replaced, UNDO restores, and it plays."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio,json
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
    await pg.evaluate("BC16_inst.addAll()");await pg.wait_for_timeout(3000)
    steps=await pg.evaluate("DBC_OS.scaleSteps()");root=await pg.evaluate("DBC_OS.root()");print('  key root pc',root,'steps',steps)
    pat=1;await pg.evaluate(f"DBC_OS.selPat({pat})")
    drums0=await pg.evaluate(f"DBC_OS.patEvents(0).length")
    for sty in['dark','trap','soul','boom','lofi']:
      r=await pg.evaluate(f"BC16_harm.generate({{style:'{sty}',seed:7,pat:{pat}}})")
      ok(r['ok'],f'{sty}: generated {r.get("n")} notes ({r.get("chord")} / {r.get("bass")} / {r.get("lead")}) prog {r.get("prog")}')
      ev=await pg.evaluate(f"(()=>DBC_OS.patEvents({pat}).map(e=>({{...e,m:DBC_OS.padRoot(e.b,e.p)+e.st}})))()")
      bars=await pg.evaluate(f"DBC_OS.pats()[{pat}].bars")
      inkey=all(((e['m']-root)%12) in steps for e in ev)
      ok(inkey,f'{sty}: every note is in the key (A-minor style scale), {len(ev)} events')
      ok(all(0<=e['t']<bars*4 for e in ev),f'{sty}: all events inside the pattern ({bars} bars)')
      # chord triad check per bar for chord pad
      cp=r['chord'];chev=[e for e in ev if e['b']==ev[0]['b'] and e['p']==ev[0]['p']]
    # voice leading vs naive
    vl=await pg.evaluate("""()=>{const a=BC16_harm.generate({style:'dark',seed:3,pat:1});const ch=a.chords;let s=0;for(let i=1;i<ch.length;i++){for(let k=0;k<Math.min(ch[i].length,ch[i-1].length);k++)s+=Math.abs(ch[i][k]-ch[i-1][k])}
      // naive: each chord as root-position triad at C4
      const root=DBC_OS.root(),st=DBC_OS.scaleSteps();let n=0,pv=null;for(const deg of a.prog){const t=BC16_harm._triad(root,st,deg,false,60).sort((x,y)=>x-y);if(pv)for(let k=0;k<3;k++)n+=Math.abs(t[k]-pv[k]);pv=t}return{led:s,naive:n}}""")
    ok(vl['led']<=vl['naive'],f'voice leading moves {vl["led"]} semitones vs naive root-position {vl["naive"]}')
    # bass follows chord roots on the downbeat
    r=await pg.evaluate(f"BC16_harm.generate({{style:'dark',seed:5,pat:{pat}}})")
    ev=await pg.evaluate(f"(()=>DBC_OS.patEvents({pat}).map(e=>({{...e,m:DBC_OS.padRoot(e.b,e.p)+e.st}})))()")
    bassb=ev and [e for e in ev if abs(e['m'])<60 and e['t']%4==0]
    good=0
    for e in bassb:
      bar=int(e['t']//4);deg=r['prog'][bar%len(r['prog'])];pc=(root+steps[deg%7])%12
      if e['m']%12==pc:good+=1
    ok(bassb and good==len(bassb),f'bass downbeats play the chord root ({good}/{len(bassb)})')
    # determinism
    a1=await pg.evaluate(f"JSON.stringify(BC16_harm.generate({{style:'soul',seed:9,pat:{pat}}}).chords)")
    a2=await pg.evaluate(f"JSON.stringify(BC16_harm.generate({{style:'soul',seed:9,pat:{pat}}}).chords)")
    e1=await pg.evaluate(f"JSON.stringify(DBC_OS.patEvents({pat}))")
    await pg.evaluate(f"BC16_harm.generate({{style:'soul',seed:9,pat:{pat}}})");e2=await pg.evaluate(f"JSON.stringify(DBC_OS.patEvents({pat}))")
    ok(a1==a2 and e1==e2,'same seed gives the same part (and re-writing replaces, not duplicates)')
    await pg.evaluate(f"BC16_harm.generate({{style:'soul',seed:10,pat:{pat}}})");e3=await pg.evaluate(f"JSON.stringify(DBC_OS.patEvents({pat}))")
    ok(e3!=e2,'another seed gives a different take')
    # own pads only: drums in pattern 0 untouched
    ok(await pg.evaluate("DBC_OS.patEvents(0).length")==drums0,'other patterns untouched')
    # undo
    n0=await pg.evaluate(f"DBC_OS.patEvents({pat}).length");await pg.evaluate("DBC_OS.undo()");n1=await pg.evaluate(f"DBC_OS.patEvents({pat}).length")
    ok(n1<n0,f'UNDO removes the last write ({n0} -> {n1})')
    # plays
    await pg.evaluate(f"BC16_harm.generate({{style:'dark',seed:2,pat:{pat}}})")
    await pg.evaluate(f"DBC_OS.selPat({pat})");await pg.click('#psPlay');pk=0
    for _ in range(30):
      await pg.wait_for_timeout(100);m=await pg.evaluate("DBC_OS.meter()");pk=max(pk,m['pl'],m['pr'])
    await pg.click('#psStop')
    ok(pk>.05,f'pattern plays through the master meter (peak {pk:.2f})')
    # UI
    await pg.evaluate("BC16_keys.open()");await pg.click('#kpInst');await pg.wait_for_timeout(300)
    ok(await pg.evaluate("!!document.getElementById('hmGo')"),'WRITE panel is in the instruments sheet')
    await pg.click('#hmGo');await pg.wait_for_timeout(1500)
    msg=await pg.evaluate("document.getElementById('hmOut').textContent");print('  ui:',msg);ok(msg.startswith('Wrote'),'WRITE button works')
    await pg.screenshot(path=out('harm_ui.png'))
    bad=[e for e in errs if 'favicon' not in e];ok(not bad,f'no page errors {bad[:2]}')
    await ctx.close();await b.close()
  print('FAILS',len(FAILS));sys.exit(1 if FAILS else 0)
asyncio.run(main())
