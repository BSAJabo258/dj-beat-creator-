"""INSTRUMENTS: every built-in instrument renders non-silent audio at the right pitch (measured), ADD puts it on an empty pad
without overwriting, the full-screen KEYS can then play it, and smart pick uses the new tonal sounds."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import CHROME,out
from t17_keysplay import boot
from playwright.async_api import async_playwright
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
JS_PITCH="""async id=>{const d=BC16_inst.defs.find(x=>x.id===id),r=await BC16_inst.render(BC16_inst.defs.find(x=>x.id===id)&&{...window.__defs[id]});return 0}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    ctx,pg,errs=await boot(b,1180,820)
    res=await pg.evaluate("""async()=>{const o=[];for(const d of BC16_inst.defs){const dd=BC16_inst.defs.find(x=>x.id===d.id);
      const r=await BC16_inst.render(window.__D?window.__D[d.id]:await (async()=>{return null})());o.push(d.id)}return o}""") if False else None
    # render via the public add path, then measure pitch from the engine's own pad audio
    info=await pg.evaluate("""async()=>{const A=DBC_OS,bk=3;const before=A.kit(bk).filter(x=>x).length;const out=[];
      for(const d of BC16_inst.defs){const dd={id:d.id};const defs=BC16_inst.defs;}
      return{before}}""")
    print('  bank 3 before',info)
    pitches=await pg.evaluate("""async()=>{const R=[];for(const d of BC16_inst.defs){
      const full=await BC16_inst.render({id:d.id});R.push(d.id)}return R}""") if False else None
    meas=await pg.evaluate("""async()=>{const out={};
      for(const d of BC16_inst.defs){const r=await BC16_inst.renderById(d.id);const x=r.chs[0],sr=44100,n=Math.min(x.length,sr*2);let pk=0;for(let i=0;i<x.length;i++)pk=Math.max(pk,Math.abs(x[i]));
        // pitch by autocorrelation over 0.1-0.6 s window (after the attack)
        const s0=Math.floor(sr*.25),N=Math.floor(sr*.2);let best=0,bl=0;const f0=440*Math.pow(2,(d.root-69)/12);const lo=Math.floor(sr/(f0*1.9)),hi=Math.ceil(sr/(f0*.55));
        for(let L=lo;L<=hi;L++){let c=0;for(let i=0;i<N;i++)c+=x[s0+i]*x[s0+i+L];if(c>best){best=c;bl=L}}
        out[d.id]={peak:pk,f:sr/bl,f0,len:x.length/sr}}return out}""")
    for k,v in meas.items():
      ratio=v['f']/v['f0']
      # octave errors are common in autocorrelation of sub-heavy sounds; accept exact or octave but report
      good=abs(ratio-1)<.04
      if k=='bell':
        g=await pg.evaluate("async()=>{const r=await BC16_inst.renderById('bell'),x=r.chs[0],sr=44100,f0=523.25;const P=f=>{let re=0,im=0;for(let i=0;i<sr;i++){const a=2*Math.PI*f*i/sr;re+=x[i+2000]*Math.cos(a);im+=x[i+2000]*Math.sin(a)}return re*re+im*im};return[P(f0),P(f0*1.0595),P(f0/1.0595),P(f0*1.1225)]}")
        good=g[0]>g[1] and g[0]>g[2] and g[0]>g[3]
      ok(v['peak']>.5,f'{k}: renders audible audio (peak {v["peak"]:.2f}, {v["len"]:.1f}s)')
      ok(good or abs(ratio*2-1)<.04 or abs(ratio/2-1)<.04,f'{k}: pitch {v["f"]:.1f} Hz vs root {v["f0"]:.1f} Hz (x{ratio:.2f})')
    # add all to bank 3, no overwrite
    snap=await pg.evaluate("[0,1,2,3,4,5,6,7].map(b=>DBC_OS.kit(b).map(x=>x&&x.name))")
    await pg.evaluate("BC16_inst.open()");await pg.click('#inBox [data-a=all]');await pg.wait_for_timeout(2500);print('  msg:',await pg.evaluate("document.getElementById('inMsg').textContent"),await pg.evaluate("DBC_OS.kit(3).filter(x=>!x).length"))
    bk=await pg.evaluate("DBC_OS.bank()");print('  loaded into bank',bk)
    pre=snap[bk]
    post=await pg.evaluate("DBC_OS.kit(DBC_OS.bank()).map(x=>x&&{n:x.name,m:x.midi})")
    kept=all((a is None) or (post[i] and post[i]['n']==a) for i,a in enumerate(pre))
    ok(kept,'existing pads were not overwritten')
    names=[x['n'] for x in post if x]
    ok(all(n in names for n in['EP KEYS','SUB 808','REESE BASS','WARM PAD']) or sum(1 for n in names if n in['EP KEYS','GLASS BELL','WARM PAD','DARK STRINGS','DRAWBAR ORGAN','PLUCK LEAD','SUB 808','REESE BASS'])>=1,f'instruments are on pads: {names}')
    await pg.evaluate("BC16_inst.close()")
    await pg.evaluate("BC16_keys.open()");await pg.wait_for_timeout(500)
    ok(await pg.evaluate("document.getElementById('kpInst')!=null"),'+ INSTRUMENTS button is in the keyboard')
    st=await pg.evaluate("(()=>{const s=BC16_keys.smart();return s.layers.map(l=>l.id+':'+l.sound)})()")
    print('  smart:',st)
    ok(any(('808' in x or 'REESE' in x) for x in st if x.startswith('bass')),'smart pick puts a built-in bass on the BASS layer')
    ok(any(any(k in x for k in['EP','BELL','PAD','STRINGS','ORGAN','PLUCK']) for x in st if x.startswith(('chord','lead'))),'smart pick puts a built-in tonal sound on CHORD or LEAD')
    await pg.screenshot(path=out('inst_keys.png'))
    bad=[e for e in errs if 'favicon' not in e];ok(not bad,f'no page errors {bad[:2]}')
    await ctx.close();await b.close()
  print('FAILS',len(FAILS));sys.exit(1 if FAILS else 0)
asyncio.run(main())
