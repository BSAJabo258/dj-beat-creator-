import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
from _common import URL,DIST_URL,CHROME,out
import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    ctx=await b.new_context(viewport={'width':915,'height':412},is_mobile=True,has_touch=True);pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    await pg.goto(URL);await pg.wait_for_timeout(600)
    await pg.evaluate("BC16_splash.end()");await pg.wait_for_timeout(1300)
    await pg.evaluate("[...document.querySelectorAll('#welcome button')].find(b=>/LET ME IN/i.test(b.textContent))?.click()")
    await pg.evaluate("BC16_board.open()");await pg.wait_for_timeout(500)
    # make a wav in page and add
    n=await pg.evaluate("""async()=>{const sr=22050,len=sr/2,b=new ArrayBuffer(44+len*2),v=new DataView(b);const w=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));w(0,'RIFF');v.setUint32(4,36+len*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,16-16+true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,len*2,true);for(let i=0;i<len;i++)v.setInt16(44+i*2,Math.sin(i/20)*12000,true);
     const f=new File([b],'my clip.wav',{type:'audio/wav'});document.querySelector('[data-b="4"]').click();await new Promise(r=>setTimeout(r,200));
     const dt=new DataTransfer();dt.items.add(f);document.querySelector('#sbd').dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,800));
     return document.querySelector('#sbd .sbdP b').textContent}""")
    print('first pad',n)
    await pg.evaluate("document.querySelector('#sbd .sbdP').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))");await pg.wait_for_timeout(200)
    print('live',await pg.evaluate("document.querySelector('#sbd .sbdP').classList.contains('live')"))
    await pg.evaluate("document.querySelector('#sbdStrm').click()");await pg.wait_for_timeout(300)
    await pg.screenshot(path=out('st1.png'))
    await pg.evaluate("document.querySelector('#sbdEdit').click();document.querySelector('#sbd .sbdP').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))");await pg.wait_for_timeout(300)
    print('editor',await pg.evaluate("!!document.getElementById('sbdEd')"))
    await pg.evaluate("document.querySelector('#sbdKill').click()")
    await pg.reload();await pg.wait_for_timeout(600);await pg.evaluate("BC16_splash.end()");await pg.wait_for_timeout(1300)
    await pg.evaluate("BC16_board.open();document.querySelector('[data-b=\"4\"]').click()");await pg.wait_for_timeout(800)
    print('persisted',await pg.evaluate("document.querySelector('#sbd .sbdP b').textContent"))
    print('errs',errs);await b.close()
asyncio.run(main())
