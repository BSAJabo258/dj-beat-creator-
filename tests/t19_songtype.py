"""SONG TYPE: choosing "Soul chop flip" sets style/structure, the readout shows what will be used, Beat Brain writes parts from an
IMPORTED kit using the right roles (loops in the intro, bass, chops, drums in the hook), and existing notes are never overwritten without asking."""
import sys,pathlib,json;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import URL,CHROME,out
from t17_keysplay import boot
from t18_kitimport import make
from playwright.async_api import async_playwright
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
ROLES="(ev)=>ev.map(e=>{const p=DBC_OS.kit(e.b)[e.p];return p?p.role:null})"
async def main():
  zp=make()
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    ctx,pg,errs=await boot(b,1180,820)
    await pg.evaluate("BC16_import.open()");await pg.set_input_files('#kiBox input[accept*=zip]',zp)
    await pg.wait_for_function("!BC16_import.state().busy && BC16_import.state().kits.length",timeout=60000)
    await pg.evaluate("document.querySelector('#kiBox [data-a=load]').click()");await pg.wait_for_function("!BC16_import.state().busy",timeout=60000);await pg.evaluate("BC16_import.close()")
    await pg.evaluate("goPage('build')");await pg.wait_for_timeout(900)
    opts=await pg.evaluate("[...document.querySelectorAll('#sbType option')].map(o=>o.textContent)")
    ok(any('Soul chop' in o for o in opts) and any('Bounce' in o for o in opts) and any('Street' in o for o in opts),f'song types listed ({len(opts)-1})')
    await pg.select_option('#sbType','soul');await pg.wait_for_timeout(300)
    ok(await pg.evaluate("document.getElementById('sbTpl').value")=='flip','Soul chop flip picks the chop-flip structure')
    ok(await pg.evaluate("document.getElementById('psSty').value")=='flip','and the flip drum style')
    await pg.wait_for_timeout(1700)
    use=await pg.evaluate("document.getElementById('sbUse').textContent");print('  ',use)
    ok('2 kick' in use and '2 bass' in use and '2 loop' in use,'readout shows what will be used from the imported kit')
    await pg.evaluate("document.getElementById('sbLay').click()");await pg.wait_for_timeout(2500)
    song=await pg.evaluate("DBC_OS.song().list");meta=await pg.evaluate("DBC_OS.patMeta()")
    ok(len(song)==7,f'7 parts laid out {song}')
    names=[meta[i]['name'] for i in song];ok(names[0]=='INTRO' and names[3]=='HOOK' and names[-1]=='OUTRO',f'parts are named {names}')
    P=await pg.evaluate("DBC_OS.pats()")
    byname={meta[i]['name']:P[i] for i in range(len(P)) if meta[i]['name']}
    hook=await pg.evaluate(ROLES,byname['HOOK']['ev']);intro=await pg.evaluate(ROLES,byname['INTRO']['ev'])
    ok({'kick','snare','hat'}<=set(hook),f'hook has kick, snare, hats ({sorted(set(r for r in hook if r))})')
    ok(len(hook)>len(intro),f'hook ({len(hook)} hits) is busier than the intro ({len(intro)})')
    ok('tone' in hook or 'stab' in hook or 'loop' in hook,'hook uses the 808 / chops / loops from the imported kit')
    ok('loop' in intro or 'stab' in intro or 'tone' in intro,f'intro leans on loops and chops {sorted(set(r for r in intro if r))}')
    # never overwrite without asking
    vi=[i for i in song if meta[i]['name']=='VERSE'][0];before=P[vi]['hits']
    await pg.evaluate("document.getElementById('sbLay').click()");await pg.wait_for_timeout(600)
    ok(await pg.evaluate("!!document.getElementById('askD')"),'second LAY IT OUT asks before replacing the song order')
    await pg.evaluate("[...document.querySelectorAll('#askD button')].find(b=>/LAY IT OUT/i.test(b.textContent)).click()");await pg.wait_for_timeout(500)
    asked=await pg.evaluate("document.getElementById('askD')?document.getElementById('askD').textContent:''")
    ok('already hold notes' in asked,'then asks before overwriting parts that hold notes')
    await pg.evaluate("[...document.querySelectorAll('#askD button')].find(b=>/KEEP/i.test(b.textContent)).click()");await pg.wait_for_timeout(2500)
    P2=await pg.evaluate("DBC_OS.pats()")
    ok(P2[vi]['hits']==before,f'KEEP leaves the old VERSE untouched ({before} hits)')
    ok(not errs,'no page errors '+str(errs[:2]))
    await pg.screenshot(path=out('t19_songtype.png'))
    await ctx.close();await b.close()
  print('FAILS:',len(FAILS));sys.exit(1 if FAILS else 0)
asyncio.run(main())
