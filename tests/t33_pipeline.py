"""The six-stage pipeline, end to end on a sound the test makes itself (no demo):
import -> prepare -> pads -> make -> arrange -> finish (export), plus the navigation rules:
the rail is the six stages, no studio floor, no department tab bars, tools in one menu per stage."""
import sys,pathlib,math,struct,wave,random;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import URL,CHROME,out,OUT
from playwright.async_api import async_playwright
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)

def make_loop(path,bpm=92,bars=8,sr=44100):
    """kick/snare/hat drum loop with a bass line: something real to analyse, chop and build from"""
    beat=60/bpm;n=int(sr*beat*4*bars);x=[0.0]*n;rnd=random.Random(7)
    def add(t0,f):
        i0=int(t0*sr)
        for i in range(i0,min(n,i0+int(.35*sr))):x[i]+=f((i-i0)/sr)
    for b in range(bars*4):
        t=b*beat
        if b%4 in(0,2) or b%8==7:add(t,lambda s:.9*math.sin(2*math.pi*(50+90*math.exp(-s*30))*s)*math.exp(-s*9))
        if b%4 in(1,3):add(t,lambda s:.5*(rnd.random()*2-1)*math.exp(-s*18)+.3*math.sin(2*math.pi*190*s)*math.exp(-s*20))
        for h in(0,.5):add(t+h*beat,lambda s:.18*(rnd.random()*2-1)*math.exp(-s*60))
        add(t,lambda s:.25*math.sin(2*math.pi*[55,55,65.4,49][(b//4)%4]*s)*math.exp(-s*3))
    pk=max(abs(v) for v in x) or 1
    with wave.open(str(path),'wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(sr)
        w.writeframes(b''.join(struct.pack('<h',int(v/pk*30000)) for v in x))

async def main():
  wav=OUT/'my_loop_92.wav';make_loop(wav)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    ctx=await b.new_context(viewport={'width':1280,'height':800},has_touch=True,accept_downloads=True)
    pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(URL);await pg.wait_for_selector('[data-w="skip"]',timeout=30000)
    ok('Six steps' in await pg.inner_text('#welcome'),'first power-on explains the six steps, not ten machines')
    await pg.click('[data-w="skip"]');await pg.wait_for_timeout(500)
    # navigation: the pipeline is the rail
    labels=await pg.evaluate("[...document.querySelectorAll('#rail .rb.pst span')].map(s=>s.textContent)")
    ok(labels==['SOURCE','PREPARE','PADS','MAKE','ARRANGE','FINISH'],'rail is the six stages '+str(labels))
    ok(await pg.query_selector('#osHome') is None,'no STUDIO floor button')
    ok(await pg.evaluate("document.querySelectorAll('#rail .rb').length")<=11 and await pg.evaluate("!!document.getElementById('pMpc')"),'rail has AUTO, MPC, 6 stages and help, nothing else')
    await pg.evaluate("OS.go('floor')");await pg.wait_for_timeout(400)
    ok(await pg.evaluate("document.body.dataset.pg")!='floor','the old studio floor resolves to a stage')
    # 1 SOURCE: import a file
    await pg.click('#rail .rb[data-grp="home"]');await pg.wait_for_timeout(300)
    await pg.set_input_files('#f',str(wav))
    await pg.wait_for_function("()=>BC16_pipe.status().home",timeout=120000,polling=400)
    st=await pg.evaluate("DBC_OS.quick.state()")
    ok(abs(st['songBpm']-92)<2 or abs(st['songBpm']-184)<3 or abs(st['songBpm']-46)<2,'SOURCE: tempo found ('+str(st['songBpm'])+' BPM, made at 92)')
    await pg.screenshot(path=out('p1_source.png'))
    # AUTO runs the rest of the chain on this sound
    await pg.click('#pAuto')
    await pg.wait_for_function("()=>{const s=BC16_pipe.status();return s.song&&!s.busy}",timeout=240000,polling=500)
    s=await pg.evaluate("BC16_pipe.status()")
    ok(all(s[k] for k in ['home','chop','kit','pads','song']),'AUTO completes SOURCE to ARRANGE '+str(s))
    ok(await pg.evaluate("document.querySelectorAll('#rail .rb.pst.done').length")==5,'five stages light DONE')
    ok(await pg.evaluate("document.querySelector('#rail .rb.pst.next').dataset.grp")=='proj','FINISH is lit as the next stage')
    ok(await pg.evaluate("DBC_OS.quick.state().playing"),'the song plays after AUTO')
    # 2 PREPARE
    await pg.click('#rail .rb[data-grp="chop"]');await pg.wait_for_timeout(600)
    n=await pg.evaluate("DBC_OS.nSlices()")
    ok(n>8,'PREPARE: the sound is chopped ('+str(n)+' slices found)')
    ok(await pg.is_visible('#pTools'),'PREPARE tools are one menu')
    await pg.click('#pTools');items=await pg.evaluate("[...document.querySelectorAll('#pToolsMenu .ptitem b')].map(b=>b.textContent)")
    ok(len(items)>=4,'tools menu lists the stage machines '+str(items))
    await pg.screenshot(path=out('p2_prepare_tools.png'))
    await pg.mouse.click(700,760);await pg.wait_for_timeout(200)
    ok(await pg.evaluate("document.getElementById('pToolsMenu')?document.getElementById('pToolsMenu').hidden:true"),'tapping elsewhere closes the menu')
    # 3 PADS
    await pg.click('#rail .rb[data-grp="kit"]');await pg.wait_for_timeout(600)
    roles=await pg.evaluate("DBC_OS.kit(0).map(p=>p&&p.role)")
    ok(sum(1 for r in roles if r)==16 and 'kick' in roles and 'snare' in roles,'PADS: 16 pads laid out with kick and snare '+str(roles[:6]))
    await pg.screenshot(path=out('p3_pads.png'))
    # 4 MAKE: the sound operations on a pad (reverse, tune) and the parts
    await pg.click('#rail .rb[data-grp="pads"]');await pg.wait_for_timeout(600)
    hits=await pg.evaluate("DBC_OS.patInfo().slice(0,4).map(p=>p.hits)")
    ok(all(h>0 for h in hits),'MAKE: four parts written '+str(hits))
    await pg.screenshot(path=out('p4_make.png'))
    # 5 ARRANGE
    await pg.click('#rail .rb[data-grp="song"]');await pg.wait_for_timeout(600)
    ok(await pg.evaluate("DBC_OS.quick.state().songLen")==8,'ARRANGE: 8 sections in the song')
    await pg.screenshot(path=out('p5_arrange.png'))
    # 6 FINISH: export the whole song
    await pg.click('#rail .rb[data-grp="proj"]');await pg.wait_for_timeout(600)
    ok(await pg.evaluate("document.body.dataset.pg")=='song','FINISH opens the song export')
    await pg.select_option('#psXw','song')
    async with pg.expect_download(timeout=240000) as d: await pg.click('#psXwav')
    f=await d.value;dest=OUT/f.suggested_filename;await f.save_as(dest)
    ok(dest.suffix=='.wav' and dest.stat().st_size>500000,'FINISH: song exported as WAV ('+str(dest.stat().st_size//1024)+' KB)')
    await pg.wait_for_timeout(700)
    ok(await pg.evaluate("document.querySelectorAll('#rail .rb.pst.done').length")==6,'all six stages DONE')
    await pg.screenshot(path=out('p6_finish.png'))
    await pg.click('#osUndo') if await pg.query_selector('#osUndo') else None
    ok(errs==[],'no page errors '+str(errs[:3]))
    await b.close()
  print('FAILED: '+str(len(FAILS)) if FAILS else 'all ok');sys.exit(1 if FAILS else 0)
if __name__=="__main__":asyncio.run(main())
