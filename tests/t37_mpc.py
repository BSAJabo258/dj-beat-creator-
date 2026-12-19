"""The MPC workstation is the main screen: 16 pads (or keys), a performance strip, and ONE control bay with
10 category tabs (PAD SAMPLE EDIT MIX FX INST SEQ ARRANGE AUTOMATE AI). Every check drives the real
surface with the mouse and reads the engine back: pad audio, encoder + Q-LINK changes, FULL/HALF level,
16 LEVELS, NOTE REPEAT, PAD MUTE, sample -> pad, chop -> pads, trim by dragging the waveform, mixer faders,
FX hold, keys + chords with no stuck notes, step sequencing, record into a pattern, AI results that land
on pads/patterns, arrangement and back without losing state, automation, undo, and sustained playback
while every tab is switched (tab switches timed)."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio,time
from _common import INST_URL,CHROME,out,OUT
from t33_pipeline import make_loop
from playwright.async_api import async_playwright
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
TABS=['pad','sample','edit','mix','fx','inst','seq','arr','auto','ai']
async def tap(pg,sel,dy=.5):
    bb=await pg.locator(sel).first.bounding_box()
    await pg.mouse.move(bb['x']+bb['width']/2,bb['y']+bb['height']*dy);await pg.mouse.down();await pg.mouse.up();await pg.wait_for_timeout(120)
async def pad(pg,j): await tap(pg,f'#wsGrid .wsPad[data-j="{j}"]')
async def tab(pg,t): await pg.click(f'#mpcBay [data-t={t}]');await pg.wait_for_timeout(250)
async def btn(pg,label):
    await pg.locator('#mbBtns .mb',has_text=label).first.click();await pg.wait_for_timeout(350)
async def drag(pg,sel,dx,dy,steps=10):
    bb=await pg.locator(sel).first.bounding_box();x=bb['x']+bb['width']/2;y=bb['y']+bb['height']/2
    await pg.mouse.move(x,y);await pg.mouse.down()
    for k in range(1,steps+1):await pg.mouse.move(x+dx*k/steps,y+dy*k/steps)
    await pg.mouse.up();await pg.wait_for_timeout(250)
async def peak(pg,ms=900):
    return await pg.evaluate(f"(async()=>{{let m=0;const t=performance.now();while(performance.now()-t<{ms}){{m=Math.max(m,DBC_OS.level()[1]);await new Promise(r=>setTimeout(r,30))}}return m}})()")
async def main():
  wav=OUT/'mpc_loop_92.wav';make_loop(wav)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    for (W,H,tag) in [(1280,800,'land'),(853,533,'tablet')]:
      print(f'-- {tag} {W}x{H}')
      ctx=await b.new_context(viewport={'width':W,'height':H},has_touch=True,accept_downloads=True)
      await ctx.add_init_script("try{localStorage.setItem('bc16:welcomed','1')}catch(e){}")
      pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(getattr(e,'stack',None) or e)[:400]))
      await pg.goto(INST_URL);await pg.wait_for_function("window.BC16_mpc&&document.getElementById('mpcBay')",timeout=30000);await pg.wait_for_timeout(500)
      ok(await pg.evaluate("BC16_ws.isOpen()"),'the MPC is the screen at launch, before any sound')
      ok(await pg.evaluate("document.querySelectorAll('#mpcBay .mbTabs [data-t]').length")==10,'ten category tabs in one bay')
      c=await pg.evaluate("BC16_mpc.ctx()");ok('LOAD SOUND' in c['buttons'],'with no sound the bay offers LOAD SOUND / DEMO / KITS')
      fit=await pg.evaluate("(()=>{const r=document.getElementById('wsFull').getBoundingClientRect(),q=[...document.querySelectorAll('#wsGrid .wsPad,#mpcPerf button,#mpcBay .mbTabs button,#mbEnc')].map(e=>e.getBoundingClientRect());return q.every(b=>b.width>0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1)&&r.width>=innerWidth-1})()")
      ok(fit,'full screen: pads, strip, tabs and encoder all inside the window')
      await pg.set_input_files('#f',str(wav))
      await pg.wait_for_function("DBC_OS.ready()&&DBC_OS.kit(0).filter(Boolean).length>=8",timeout=120000,polling=400);await pg.wait_for_timeout(1200)
      ok(await pg.evaluate("BC16_ws.isOpen()&&document.querySelectorAll('#wsGrid .wsPad:not(.empty)').length>=8"),'after loading, the MPC stays up with sounds on the pads')
      # pads play
      await tab(pg,'pad');await pad(pg,0);pk=await peak(pg,500)
      ok(pk>0.02,f'pad 1 sounds (peak {pk:.3f})')
      ok((await pg.evaluate("BC16_mpc.ctx().info")).startswith('A01'),'the bay follows the pad you touch')
      await pad(pg,2);ok((await pg.evaluate("BC16_mpc.ctx().info")).startswith('A03'),'touching pad 3 moves the bay to A03')
      # encoder on LEVEL, Q-LINK on PITCH
      g0=await pg.evaluate("DBC_OS.padGet(0,2).gain");await drag(pg,'#mbEnc',0,-60)
      g1=await pg.evaluate("DBC_OS.padGet(0,2).gain");ok(g1!=g0,f'encoder drag changes LEVEL ({g0} -> {g1})')
      ok((await pg.locator('#mbEncL').inner_text())=='LEVEL' and '%' in await pg.locator('#mbEncV').inner_text(),'encoder shows the parameter name and value')
      await pg.click('#mbQ .ql[data-q="1"]');await pg.click('#mbUp');await pg.wait_for_timeout(200)
      ok(await pg.evaluate("DBC_OS.padGet(0,2).tune")==1 and (await pg.locator('#mbEncL').inner_text())=='PITCH','tapping the PITCH Q-LINK puts it on the encoder; + raises pitch 1 st')
      await pg.click('#mbBtns .mb:has-text("ONE SHOT"), .mbSeg [data-md=gate]');await pg.wait_for_timeout(200)
      ok(await pg.evaluate("DBC_OS.padGet(0,2).mode")=='gate','pad mode GATE set from the bay')
      # performance strip
      await pg.click('#mpcPerf [data-p=full]');ok(await pg.evaluate("DBC_HW.info().full"),'FULL LEVEL on')
      await pg.click('#mpcPerf [data-p=half]');i=await pg.evaluate("DBC_HW.info()");ok(i['half'] and not i['full'],'HALF LEVEL on (FULL off)')
      await pg.click('#mpcPerf [data-p=half]');ok(not await pg.evaluate("DBC_HW.info().half"),'HALF LEVEL off')
      await pg.click('#mpcPerf [data-p=lv]');ok(await pg.evaluate("DBC_OS.lv()"),'16 LEVELS on for the selected pad')
      bb=await pg.locator('#wsGrid .wsPad[data-j="15"]').bounding_box();await pg.mouse.move(bb['x']+bb['width']/2,bb['y']+bb['height']/2);await pg.mouse.down();pk=await peak(pg,400);await pg.mouse.up()
      ok(pk>0.01,f'16 LEVELS: pad 16 plays the selected sound (peak {pk:.3f})')
      await pg.click('#mpcPerf [data-p=lv]');ok(not await pg.evaluate("DBC_OS.lv()"),'16 LEVELS off: pads back')
      await pg.click('#mpcPerf [data-p=nr]');await pg.select_option('#mpcNrR','0.125')
      n=await pg.evaluate("DBC_OS.nr()");ok(n['on'] and abs(n['rate']-.125)<1e-3,'NOTE REPEAT on at 1/32')
      await pg.click('#mpcPerf [data-p=nr]');ok(not await pg.evaluate("DBC_OS.nr().on"),'NOTE REPEAT off')
      await pg.click('#mpcPerf [data-p=mute]');await pad(pg,1);ok(await pg.evaluate("DBC_OS.padMuted(0,1)"),'PAD MUTE mode: tapping pad 2 mutes it')
      await pad(pg,1);await pg.click('#mpcPerf [data-p=mute]');ok(not await pg.evaluate("DBC_OS.padMuted(0,1)"),'tap again unmutes; PAD MUTE off')
      # SAMPLE: put a cut on an empty pad; undo
      print('  bank A',await pg.evaluate("DBC_OS.kit(0).map(x=>x?1:0).join('')"))
      emp=await pg.evaluate("DBC_OS.kit(0).findIndex(x=>!x)");await pad(pg,emp);await tab(pg,'sample')
      await pg.evaluate("BC16_mpc.turn(1);BC16_mpc.turn(1)");await btn(pg,'PUT CUT ON PAD')   # on short screens SAMPLE gives the encoder's room to the Pack Bar
      ok(await pg.evaluate(f"!!DBC_OS.kit(0)[{emp}]"),f'SAMPLE: cut 3 put on empty pad {emp+1}')
      ok(await pg.evaluate("!!document.querySelector('#mbW #pkBox')"),'SAMPLE: the pack bar is docked in the bay (no full-screen sheet)')
      await pg.click('#wsUndo');await pg.wait_for_timeout(300);ok(await pg.evaluate(f"!DBC_OS.kit(0)[{emp}]"),'UNDO takes the cut back off the pad')
      # EDIT: drag START on the waveform
      await pad(pg,0);await tab(pg,'edit');ok(await pg.evaluate("!document.querySelector('#mbW #pkBox')"),'leaving SAMPLE undocks the pack bar')
      bb=await pg.locator('#mbEd').bounding_box();await pg.mouse.move(bb['x']+2,bb['y']+bb['height']/2);await pg.mouse.down()
      for k in range(1,9):await pg.mouse.move(bb['x']+2+bb['width']*.25*k/8,bb['y']+bb['height']/2)
      await pg.mouse.up();await pg.wait_for_timeout(300)
      ts=await pg.evaluate("DBC_OS.padGet(0,0).ts");ok(ts>20,f'EDIT: dragging the waveform moves START ({ts:.0f} ms)')
      await btn(pg,'RESET');ok(await pg.evaluate("DBC_OS.padGet(0,0).ts")==0,'EDIT RESET restores the whole sound (source untouched)')
      # MIX: fader
      await tab(pg,'mix');g0=await pg.evaluate("DBC_OS.padGet(0,3).gain");await drag(pg,'.mbFd .fd[data-j="3"]',0,-30)
      g1=await pg.evaluate("DBC_OS.padGet(0,3).gain");ok(g1!=g0,f'MIX: pad 4 fader moves its level ({g0} -> {g1})')
      # FX: master filter via Q-link, hold an FX pad
      await tab(pg,'fx');await pg.evaluate("BC16_mpc.focus('mflt')");await pg.click('#mbUp');ok(await pg.evaluate("DBC_OS.mfilter()")!=0,'FX: encoder moves the master filter')
      await btn(pg,'FILTER OFF');ok(await pg.evaluate("DBC_OS.mfilter()")==0,'FX: FILTER OFF')
      fb=await pg.locator('.mbFx [data-fx]').first.bounding_box()
      if fb:
        await pg.mouse.move(fb['x']+5,fb['y']+5);await pg.mouse.down();await pg.wait_for_timeout(250);held=await pg.evaluate("!!document.querySelector('.mbFx .on')");await pg.mouse.up();await pg.wait_for_timeout(150)
        ok(held and not await pg.evaluate("!!document.querySelector('.mbFx .on')"),'FX: an FX pad lights while held and stops on release')
      else: ok(False,'FX pads present')
      # INST: keys surface, chords, no stuck notes
      await pad(pg,0);await tab(pg,'inst');await btn(pg,'KEYS')
      ok(await pg.evaluate("!document.getElementById('mpcKeys').hidden&&getComputedStyle(document.getElementById('wsGrid')).display=='none'"),'KEYS replaces the pads in place (MPC still on screen)')
      kb=await pg.locator('#mpcKeys .kw.in').nth(3).bounding_box();await pg.mouse.move(kb['x']+kb['width']/2,kb['y']+kb['height']*.7);await pg.mouse.down();pk=await peak(pg,350)
      ok(await pg.evaluate("BC16_mpc.state().held")==1,'a held key holds one note');await pg.mouse.up();await pg.wait_for_timeout(150)
      ok(pk>0.01,f'piano key sounds (peak {pk:.3f})');ok(await pg.evaluate("BC16_mpc.state().held")==0,'release: no stuck note')
      await pg.click('#mpcKeys [data-km=chords]');await pg.wait_for_timeout(200)
      q=await pg.evaluate("[...document.querySelectorAll('#mpcKeys .kc')].map(e=>e.className.split(' ')[1])")
      ok(len(q)==16 and 'maj' in q and 'min' in q,f'CHORDS: 16 scale chords, colour-coded by quality ({sorted(set(q))})')
      await tap(pg,'#mpcKeys .kc');ok(await pg.evaluate("BC16_mpc.state().held")==0,'chord released cleanly')
      await pg.click('#mpcKeys [data-km=prog]');await pg.wait_for_timeout(150);ok(await pg.evaluate("document.querySelectorAll('#mpcKeys .kc').length")==16,'PROG: four progressions on the pads')
      await pg.click('#mpcKeys [data-sus]');await tap(pg,'#mpcKeys .kc');ok(await pg.evaluate("BC16_mpc.state().held")>0,'SUSTAIN holds after release')
      await pg.click('#mpcKeys [data-sus]');ok(await pg.evaluate("BC16_mpc.state().held")==0,'SUSTAIN off releases every note')
      await pg.click('#mpcPerf [data-p=keys]');ok(await pg.evaluate("document.getElementById('mpcKeys').hidden"),'PADS returns the pad grid')
      # SEQ: steps, record
      await pg.evaluate("DBC_OS.selPat(5)");await pad(pg,0);await tab(pg,'seq')
      for i in (0,4,8,12): await pg.click(f'.mbSt [data-st="{i}"]')
      st=await pg.evaluate("DBC_OS.stepGet(5,0,0).slice(0,16).map(v=>v?1:0).join('')");ok(st=='1000100010001000',f'SEQ: four steps entered for pad 1 ({st})')
      h0=await pg.evaluate("DBC_OS.patInfo()[5].hits")
      await pg.click('#wsRec')
      await pg.wait_for_function("DBC_OS.playing()&&DBC_OS.pos()>0.02",timeout=8000)   # after the count-in
      for _ in range(4): await pad(pg,2);await pg.wait_for_timeout(260)
      await pg.click('#wsStop');await pg.wait_for_timeout(400)
      if await pg.evaluate("DBC_OS.rec()"):await pg.click('#wsRec')
      h1=await pg.evaluate("DBC_OS.patInfo()[5].hits");ok(h1>h0,f'REC: pad hits recorded into P6 ({h0} -> {h1})')
      # AI: results land on pads / patterns
      await tab(pg,'ai');await pg.evaluate("DBC_OS.selPat(1)");await btn(pg,'DRUMS FROM KIT');await pg.wait_for_timeout(300)
      h=await pg.evaluate("DBC_OS.patInfo()[1].hits");ok(h>0,f'AI DRUMS FROM KIT wrote {h} editable hits into P2')
      await pg.evaluate("DBC_OS.selPat(2)");await btn(pg,'NEW BEAT');await pg.wait_for_timeout(300);ok(await pg.evaluate("DBC_OS.patInfo()[2].hits")>0,'AI NEW BEAT fills P3')
      await pg.evaluate("DBC_OS.selPat(0)");await btn(pg,'SMART KIT');await pg.wait_for_timeout(1500)
      ok(await pg.evaluate("DBC_OS.kit(0).filter(Boolean).length")>=4 and 'pads laid out' in (await pg.locator('#mbMsg').inner_text()),'AI SMART KIT lays real sounds onto the pads and says how many')
      # every multi-pad AI action is ONE undo step (found on the tablet: chop needed 10 UNDOs)
      SIG="JSON.stringify([0,1,2,3,4,5,6,7].map(b=>[...Array(16).keys()].map(j=>{const p=DBC_OS.padGet(b,j);return p?[p.src,p.seg]:0})))"
      for lab in ['SMART CHOP','SMART KIT']:
        s0=await pg.evaluate(SIG);await btn(pg,lab);await pg.wait_for_timeout(1500);s1=await pg.evaluate(SIG)
        await pg.click('#wsUndo');await pg.wait_for_timeout(400);ok(s1!=s0 and await pg.evaluate(SIG)==s0,f'{lab} then one UNDO puts every pad back')
      # ARRANGE and back
      await tab(pg,'arr');await btn(pg,'AUTO ARRANGE');L=await pg.evaluate("DBC_OS.song().list")
      ok(len(L)>=4,f'ARRANGE: AUTO ARRANGE built {len(L)} sections');await pg.click('.mbSec [data-sec="1"]');await pg.wait_for_timeout(200)
      ok((await pg.evaluate("BC16_mpc.ctx().info")).startswith('Section 2'),'tapping a section selects it')
      await btn(pg,'EDIT IN MPC');_st=await pg.evaluate("[BC16_mpc.state().tab,DBC_OS.pat(),DBC_OS.playing()]");ok(_st[0]=='seq' and _st[1]==L[1],f'EDIT IN MPC opens the section pattern in SEQ at once, also while playing ({_st}, want P{L[1]+1})')
      await tab(pg,'arr');ok(await pg.evaluate("DBC_OS.song().list")==L,'back in ARRANGE the song is unchanged')
      await pg.click('.mbSec [data-sec="1"]');await pg.wait_for_timeout(150)   # deselect: the song-level buttons return
      if tag=='land':
        async with pg.expect_download(timeout=240000) as dl:await btn(pg,'EXPORT WAV')
        d=await dl.value;f=OUT/'mpc_song.wav';await d.save_as(f);sz=f.stat().st_size
        exp=await pg.evaluate("(()=>{let s=0;const P=DBC_OS.patInfo();DBC_OS.song().list.forEach(i=>s+=P[i].bars*4*60/DBC_OS.tempo());return s})()")
        import wave
        with wave.open(str(f)) as wv:secs=wv.getnframes()/wv.getframerate()
        ok(abs(secs-exp)<exp*0.15+1,f'EXPORT WAV renders the whole song once ({secs:.1f} s, song is {exp:.1f} s, {sz/1e6:.1f} MB)')
      # AUTOMATE
      await tab(pg,'auto');await btn(pg,'SWEEP');n=await pg.evaluate("(DBC_OS.autoLanes().flt||[]).length");ok(n>4,f'AUTOMATE: SWEEP drew {n} filter points')
      await btn(pg,'CLEAR LANE');ok(not await pg.evaluate("(DBC_OS.autoLanes().flt||[]).length"),'CLEAR LANE empties it')
      # sustained playback through every tab; time the switches
      await pg.evaluate("DBC_OS.songClear();DBC_OS.selPat(1)");await pg.click('#wsPlay');await pg.wait_for_timeout(700)   # one looped pattern for both windows
      loop_ms=await pg.evaluate("DBC_OS.patInfo()[1].bars*4*60000/DBC_OS.tempo()")
      SAMP="window._lv=[];window._lt=setInterval(()=>_lv.push([performance.now(),DBC_OS.level()[1],DBC_OS.playing()]),15)"
      GAP="(()=>{clearInterval(_lt);let g=0,s=null;for(const[t,v]of _lv){if(v<0.0015){if(s==null)s=t;g=Math.max(g,t-s)}else s=null}return [g,_lv.every(x=>x[2]),_lv.length]})()"
      await pg.evaluate(SAMP);await pg.wait_for_timeout(int(loop_ms*2)+200);base=await pg.evaluate(GAP)   # same pattern, no switching
      await pg.evaluate(SAMP);tms=[]
      for t in TABS*2:
        t0=time.perf_counter();await pg.click(f'#mpcBay [data-t={t}]');tms.append((time.perf_counter()-t0)*1000);await pg.wait_for_timeout(120)
      await pg.wait_for_timeout(max(0,int(loop_ms*2)+200-int(sum(tms))-120*len(tms)))
      sw=await pg.evaluate(GAP)
      ok(sw[1] and sw[0]<=base[0]+60,f'playback never stops while all 10 tabs switch twice (longest silence {sw[0]:.0f} ms vs {base[0]:.0f} ms with no switching)')
      js=await pg.evaluate("(()=>{const t=[];for(const k of ['pad','sample','edit','mix','fx','inst','seq','arr','auto','ai']){const a=performance.now();BC16_mpc.tab(k);t.push(performance.now()-a)}return Math.max(...t)})()")
      ok(js<60,f'slowest tab render {js:.1f} ms (click round-trip max {max(tms):.0f} ms)')
      await pg.click('#wsStop');await pg.wait_for_timeout(300)
      await pg.screenshot(path=out(f'mpc_{tag}.png'))
      ok(not errs,f'no page errors {errs[:3]}')
      await ctx.close()
    await b.close()
  print('FAILS',len(FAILS))
  sys.exit(1 if FAILS else 0)
if __name__=="__main__":asyncio.run(main())
