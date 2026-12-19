"""WRITE WHOLE SONG: build a song, then every named section gets parts that fit it (intro chords only, verse + bass, hook + lead), shared key/progression, texture between sections; plays as a song."""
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
    await pg.evaluate("goPage('build')");await pg.wait_for_timeout(700)
    await pg.evaluate("document.getElementById('sbTpl').value='classic';document.getElementById('sbSrc').value='all'")
    await pg.evaluate("document.getElementById('sbLay').click()");await pg.wait_for_timeout(600)
    await pg.evaluate("(()=>{const d=document.getElementById('askD');if(d){const b=[...d.querySelectorAll('button')].find(x=>/OVERWRITE/i.test(x.textContent));if(b)b.click()}})()");await pg.wait_for_timeout(2500)
    ps=await pg.evaluate("DBC_OS.pats().map(p=>[p.i,p.name,p.hits])");ps=[x for x in ps if x[1]];print('  sections',ps)
    named=[x for x in ps if x[1]]
    ok(len(ps)>=3,f'song builder made {len(ps)} named sections')
    if False:
      # name patterns the way the song builder does
      await pg.evaluate("DBC_OS.nameSection&&0")
      print('  note: demo has',len(named),'named sections; using builder')
      await pg.evaluate("document.querySelector('#sbBuild')&&0")
    r=await pg.evaluate("BC16_harm.songAll({style:'trap',seed:4})")
    print('  result',r.get('why') or [ (d['name'],d['parts']) for d in r.get('done',[])])
    if r['ok']:
      d={x['name'].upper():x for x in r['done']}
      for nm,x in d.items():
        if 'INTRO' in nm: ok(x['parts']==['chord'],'INTRO gets chords only')
        if 'VERSE' in nm: ok('bass' in x['parts'] and 'lead' not in x['parts'],'VERSE gets chords + bass')
        if 'HOOK' in nm or 'CHORUS' in nm: ok('lead' in x['parts'],'HOOK gets the melody')
      ok(all(t['ok'] for t in r['tex']),'texture placed in every section')
      ev={x['name'].upper():await pg.evaluate(f"DBC_OS.patEvents({x['pat']}).length") for x in r['done']}
      ok(all(v>0 for v in ev.values()),f'every section has notes {ev}')
      ok(ev.get('HOOK',0)>ev.get('INTRO',0),'HOOK is busier than INTRO')
      await pg.evaluate("DBC_OS.setSongMode&&DBC_OS.setSongMode(true)");await pg.click('#psPlay');pk=0
      for _ in range(25):
        await pg.wait_for_timeout(120);m=await pg.evaluate("DBC_OS.meter()");pk=max(pk,m['pl'],m['pr'])
      await pg.click('#psStop');ok(pk>.05,f'song plays (peak {pk:.2f})')
    else:
      ok(False,r['why'])
    bad=[e for e in errs if 'favicon' not in e];ok(not bad,f'no page errors {bad[:2]}')
    await ctx.close();await b.close()
  print('FAILS',len(FAILS));sys.exit(1 if FAILS else 0)
asyncio.run(main())
