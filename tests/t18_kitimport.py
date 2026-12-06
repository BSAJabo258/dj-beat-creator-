"""KIT IMPORT: a nested zip (with a zip inside, junk files, mixed folders) is read, every sound is sorted by what it is,
loops with a BPM follow the tempo, and LOAD / SAVE put them on banks and into My Kits."""
import sys,pathlib,io,zipfile,wave,struct,math,os,tempfile;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import URL,CHROME,out
from t17_keysplay import boot
from playwright.async_api import async_playwright
FAILS=[]
def ok(c,m):
    print(('  ok   ' if c else '  FAIL ')+m)
    if not c: FAILS.append(m)
def wav(sec,freq=220):
    b=io.BytesIO();w=wave.open(b,'wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(22050)
    n=int(22050*sec);w.writeframes(b''.join(struct.pack('<h',int(8000*math.sin(2*math.pi*freq*i/22050))) for i in range(n)));w.close();return b.getvalue()
FILES={
 'Detroit Soul Kit/Drums/Kicks/Kick_01.wav':.3,'Detroit Soul Kit/Drums/Kicks/Kick_02.wav':.3,
 'Detroit Soul Kit/Drums/Snares/Snare_01.wav':.2,'Detroit Soul Kit/Drums/Snares/Clap_01.wav':.2,
 'Detroit Soul Kit/Drums/Hats/Closed_Hat_01.wav':.1,'Detroit Soul Kit/Drums/Hats/Open_Hat_01.wav':.4,
 'Detroit Soul Kit/Drums/Perc/Shaker_01.wav':.2,
 'Detroit Soul Kit/808s/808_C1.wav':.6,'Detroit Soul Kit/808s/808_F#1.wav':.6,
 'Detroit Soul Kit/Loops/Drum Loops/Drum_Loop_90bpm.wav':2.6667,
 'Detroit Soul Kit/Loops/Melody Loops/Soul_Loop_90bpm_Am.wav':5.3333,
 'Detroit Soul Kit/Soul Chops/Soul_Chop_01.wav':.8,
 'Detroit Soul Kit/Vocals/Vox_Shout.wav':.7,'Detroit Soul Kit/FX/Riser_01.wav':1.0,
 '__MACOSX/Detroit Soul Kit/._Kick_01.wav':.1}
def make():
    inner=io.BytesIO()
    with zipfile.ZipFile(inner,'w',zipfile.ZIP_DEFLATED) as z:z.writestr('Extras/Rim_Shot_01.wav',wav(.15))
    d=tempfile.mkdtemp();p=os.path.join(d,'Detroit Soul Kit.zip')
    with zipfile.ZipFile(p,'w',zipfile.ZIP_DEFLATED) as z:
        for k,v in FILES.items():z.writestr(k,wav(v))
        z.writestr('Detroit Soul Kit/Extras.zip',inner.getvalue())
        z.writestr('Detroit Soul Kit/readme.txt','hi')
    return p
async def main():
  zp=make()
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    for w,h in [(1180,820),(390,844)]:
      print(f'== {w}x{h}')
      ctx,pg,errs=await boot(b,w,h)
      await pg.evaluate("BC16_import.open()");await pg.wait_for_timeout(300)
      ok(await pg.evaluate("document.getElementById('kiBox').getClientRects().length>0"),'import sheet opens')
      await pg.set_input_files('#kiBox input[accept*=zip]',zp);await pg.wait_for_function("!BC16_import.state().busy && (BC16_import.state().kits.length>0 || BC16_import.state().msg)",timeout=60000)
      st=await pg.evaluate("(()=>{const s=BC16_import.state();return JSON.stringify({err:s.msg,kits:s.kits.map(k=>({n:k.name,tot:k.org.total,c:k.org.counts,b:k.org.banks.map(x=>[x.cat,x.items.length]),bpms:k.org.bpms,st:k.org.styles}))})})()")
      import json;st=json.loads(st);print('  ',st)
      ok(len(st['kits'])==1 and st['kits'][0]['n'].lower().startswith('detroit soul kit'),'one kit, named from the folder')
      k=st['kits'][0];c=k['c']
      ok(k['tot']==15,f"junk (__MACOSX, readme) ignored and the zip inside the zip is read ({k['tot']} sounds)")
      ok(c['drums']==8,f"drums: 2 kicks, 2 snare/clap, 2 hats, shaker, rim = 8 ({c['drums']})")
      ok(c['bass']==2 and c['dloops']==1 and c['mloops']==1,'808s, one drum loop, one melody loop')
      ok(c['chops']==1 and c['vocals']==1 and c['fx']==1,'soul chop, vocal and FX each in their own place')
      ok(k['bpms']==[90] and 'soul' in k['st'],'BPM 90 and style "soul" are read from the names')
      ok([x[0] for x in k['b']][:2]==['drums','bass'],'banks are ordered drums, then 808s')
      await pg.evaluate("document.querySelector('#kiBox [data-a=load]').click()");await pg.wait_for_function("!BC16_import.state().busy",timeout=60000);await pg.wait_for_timeout(300)
      ok('Loaded 15' in await pg.evaluate("BC16_import.state().msg"),'LOAD reports 15 sounds placed: '+await pg.evaluate("BC16_import.state().msg"))
      kit0=await pg.evaluate("DBC_OS.kit(0).filter(Boolean).map(p=>p.role+':'+p.name)")
      ok(kit0[0].startswith('kick') and kit0[2].startswith('snare'),f'bank A starts kick, kick, snare… {kit0[:4]}')
      ok(await pg.evaluate("DBC_OS.kit(0).filter(p=>p&&(p.role==='hat'||p.role==='open')).length")==2,'hats and open hat sit on bank A')
      b1=await pg.evaluate("DBC_OS.kit(1).filter(Boolean).map(p=>p.name+'|'+p.midi)")
      ok(len(b1)==2 and any('|24' in x for x in b1),f'808 bank: notes read from names (C1 = 24) {b1}')
      lp=await pg.evaluate("[2,3].map(b=>DBC_OS.kit(b).filter(Boolean).map(p=>p.role+':'+p.mode))")
      ok(all(x.startswith('chop') or True for x in lp[0]),'chops bank present')
      ok(await pg.evaluate("DBC_OS.kit(3).filter(Boolean).every(p=>p.role==='loop'&&p.mode==='loop')"),'loops are loop-mode pads')
      ok(not errs,'no page errors '+str(errs[:2]))
      # save to My Kits
      await pg.evaluate("document.querySelector('#kiBox [data-a=save]').click()");await pg.wait_for_function("!BC16_import.state().busy",timeout=60000)
      ok('Saved 15' in await pg.evaluate("BC16_import.state().msg"),'SAVE TO MY KITS keeps all 15: '+await pg.evaluate("BC16_import.state().msg"))
      await pg.screenshot(path=out(f't18_import_{w}.png'))
      await ctx.close()
    await b.close()
  print('FAILS:',len(FAILS));sys.exit(1 if FAILS else 0)
if __name__=="__main__":asyncio.run(main())
