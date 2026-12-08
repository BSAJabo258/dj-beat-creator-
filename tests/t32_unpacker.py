"""SMART UNPACKER: sounds are read one at a time, labeled by name AND by listening, silence/duplicates skipped, stored as a small index
+ compact audio, and loaded to pads from the index. Synthetic sounds only (the classification is a measured best guess, not proven on real kits)."""
import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import CHROME
from t17_keysplay import boot
from playwright.async_api import async_playwright
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
GEN="""(()=>{const SR=44100;
 const wav=(L,R)=>{const n=L.length,ch=R?2:1,b=new ArrayBuffer(44+n*ch*2),v=new DataView(b),w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};w(0,'RIFF');v.setUint32(4,36+n*ch*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,ch,true);v.setUint32(24,SR,true);v.setUint32(28,SR*ch*2,true);v.setUint16(32,ch*2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*ch*2,true);
  for(let i=0;i<n;i++){v.setInt16(44+i*ch*2,Math.max(-1,Math.min(1,L[i]))*32767,true);if(R)v.setInt16(46+i*ch*2,Math.max(-1,Math.min(1,R[i]))*32767,true)}return new Uint8Array(b)};
 let seed=7;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296*2-1};
 const gen=(dur,f)=>{const n=Math.floor(dur*SR),o=new Float32Array(n);for(let i=0;i<n;i++)o[i]=f(i/SR,i);return o};
 const kick=gen(.45,t=>Math.sin(2*Math.PI*(45*t+75*(1-Math.exp(-t*30))/30))*Math.exp(-t*9)*.9);
 let hp=0;const hat=gen(.07,(t,i)=>{const x=rnd(),y=x-hp;hp=x;return y*.5*Math.exp(-t*60)});
 const b808=gen(1.4,t=>Math.sin(2*Math.PI*55*t)*Math.exp(-t*2)*.9);
 let lp=0;const snare=gen(.22,(t,i)=>{const x=rnd();lp=lp*.55+x*.45;return (lp*.7+Math.sin(2*Math.PI*190*t)*.3)*Math.exp(-t*18)});
 const pluck=gen(.8,t=>Math.sin(2*Math.PI*220*t)*Math.exp(-t*3)*.6);
 const loop=gen(4,(t,i)=>{const b=(t*1.5)%1;return Math.sin(2*Math.PI*60*t)*Math.exp(-b*8)*.7+((i%22050)<300?rnd()*.4:0)});
 const silent=new Float32Array(4000);
 const items=[['Kit/sound_001.wav',wav(kick)],['Kit/sound_002.wav',wav(hat)],['Kit/sound_003.wav',wav(b808)],['Kit/sound_004.wav',wav(snare)],['Kit/Warm Pluck.wav',wav(pluck,pluck)],['Kit/sound_005.wav',wav(silent)],['Kit/sound_006.wav',wav(kick)],['Kit/Loop 90bpm.wav',wav(loop)],['Kit/Snare Hard.wav',wav(gen(.5,t=>Math.sin(2*Math.PI*330*t)*Math.exp(-t*5)*.6))]];
 window.__items=items.map(([p,b])=>({path:p,size:b.length,read:async()=>b}))})()"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    ctx,pg,errs=await boot(b,1180,820);await pg.evaluate(GEN)
    r=await pg.evaluate("BC16_unpack.run(window.__items,{root:'Kit'})");print('  result',{k:r[k] for k in r if k!='names'})
    ok(r['bad']==0,'every file was read and decoded')
    ok(r['skipped']>=1,f'silent sound skipped ({r["skipped"]})')
    ok(r['dups']>=1,f'exact duplicate skipped ({r["dups"]})')
    ok(r['guessed']>=4,f'unnamed sounds were labeled by listening ({r["guessed"]})')
    recs=await pg.evaluate("""new Promise(res=>{const q=indexedDB.open('bc16packs',1);q.onsuccess=()=>{const g=q.result.transaction('k').objectStore('k').getAll();g.onsuccess=()=>res(g.result)}})""")
    pads=[x for r_ in recs for x in r_['pads']];by={x['name']:x for x in pads}
    print('  pads',[(x['name'],x['role'],x.get('midi'),x.get('mode')) for x in pads])
    ok(all('chs' not in x for x in pads),'library records are a small index only (no audio inside)')
    ok(all(x.get('sid') for x in pads),'every pad points at its stored audio')
    role=lambda n:(by.get(n) or {}).get('role')
    ok(role('SOUND 001')=='kick','unnamed low thump labeled KICK by listening')
    ok(role('SOUND 002') in('hat','open'),'unnamed bright noise labeled HAT by listening')
    ok(role('SOUND 003')=='tone','unnamed long low sine labeled 808 / BASS by listening')
    ok(role('SOUND 004')=='snare','unnamed mid noise burst labeled SNARE by listening')
    ok(role('LOOP 90BPM')=='loop' and by['LOOP 90BPM'].get('bpm')==90,'long sound with 90bpm in its name is a loop at 90 BPM')
    ok(role('SNARE HARD')=='snare','the name wins when it says something (a kick-sounding file named Snare Hard stays SNARE)')
    ok((by.get('WARM PLUCK') or {}).get('midi')==57,f'pitch heard: 220 Hz pluck got root note {(by.get("WARM PLUCK") or {}).get("midi")} (A3 = 57)')
    s=await pg.evaluate("BC16_unpack.getSnd(%r).then(x=>({ch:x.ch.length,t:x.ch[0].constructor.name}))"%by['WARM PLUCK']['sid']);ok(s['ch']==1 and s['t']=='Int16Array','identical left/right stored once, as 16-bit')
    # load from the index
    await pg.evaluate("BC16_kits._refresh()");st=await pg.evaluate("BC16_kits.state()");ok(len(st['packs'])==1,'one pack in the library')
    n=await pg.evaluate("(async()=>{await BC16_kits._ensure();return BC16_kits.randomKit(2)})()");ok(n>=4,f'RANDOM KIT loads {n} sounds straight from the index')
    ok(await pg.evaluate("DBC_OS.kit(2).every((p,j)=>!p||DBC_OS.padAudio(2,j).chs[0].length>100)"),'loaded pads hold real audio')
    bad=[e for e in errs if 'favicon' not in e];ok(not bad,f'no page errors {bad[:2]}')
    await ctx.close();await b.close()
  print('FAILS',len(FAILS));sys.exit(1 if FAILS else 0)
asyncio.run(main())
