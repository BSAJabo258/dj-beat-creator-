import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
from _common import URL,DIST_URL,CHROME,out
import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    pg=await b.new_page(viewport={'width':1440,'height':900});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
    ok=lambda c,t:print(('PASS ' if c else 'FAIL ')+t)
    await pg.goto(URL);await pg.wait_for_timeout(1500);await pg.click('[data-w="skip"]')
    ok(await pg.evaluate("document.body.dataset.pg")=='floor','opens on the studio floor')
    await pg.click('.gear[data-m="pm16"]');await pg.wait_for_timeout(300);ok(await pg.evaluate("document.body.dataset.pg")=='floor','locked machine stays on floor without a song')
    await pg.click('.gear[data-m="td1"] [data-act="demo"]');await pg.wait_for_selector('#smartCard',timeout=300000);await pg.wait_for_timeout(800)
    ok(await pg.evaluate("document.body.dataset.pg")=='pads','smart start lands on the drum machine');print('  bank A:',await pg.evaluate("DBC_OS.kit(0).filter(Boolean).map(p=>p.name).join(', ')"));print('  bank C:',await pg.evaluate("DBC_OS.kit(2).filter(Boolean).length"),'loops');print('  card:',(await pg.inner_text('#smartCard'))[:260].replace(chr(10),' | '));await pg.screenshot(path=out('smart.png'));await pg.click('#smartCard .scX');await pg.click('#osHome');await pg.wait_for_timeout(600)
    # drum machine: build a beat
    await pg.click('.gear[data-m="pm16"]');await pg.wait_for_timeout(600);ok(await pg.evaluate("document.body.dataset.mach")=='pm16','drum machine opens full screen')
    await pg.click('#machKeys [data-k="prog"]');await pg.wait_for_timeout(300);print('  pads program:',await pg.evaluate("DBC_OS.prog()"))
    await pg.click('#psRec');await pg.click('#psPlay');await pg.wait_for_timeout(400)
    for k in 'aaszdfas':
      await pg.keyboard.press(k);await pg.wait_for_timeout(180)
    await pg.wait_for_timeout(600);await pg.click('#psStop') if await pg.locator('#psStop').count() else None
    await pg.evaluate("DBC_OS.playing()&&document.getElementById('psStop')&&document.getElementById('psStop').click()")
    hits=await pg.evaluate("DBC_OS.patMeta()[DBC_OS.pat()].hits");ok(hits>0,f'beat recorded on PM-16 ({hits} hits)')
    pat=await pg.evaluate("DBC_OS.pat()");kit=await pg.evaluate("JSON.stringify(DBC_OS.kit(0))")
    # sampler: manipulate sounds
    await pg.keyboard.press('Escape');await pg.wait_for_timeout(600);ok(await pg.evaluate("document.body.dataset.pg")=='floor','Esc returns to the floor')
    await pg.click('.gear[data-m="cs1"]');await pg.wait_for_timeout(700);ok(await pg.evaluate("document.body.dataset.mach")=='cs1','sampler opens full screen')
    n0=await pg.evaluate("DBC_OS.nSlices()")
    for frac in (0.3137,0.62,0.42):
      bb=await pg.locator('#c1').bounding_box();await pg.mouse.click(bb['x']+bb['width']*frac,bb['y']+bb['height']/2)
      try:await pg.wait_for_function(f"DBC_OS.nSlices()!={n0}",timeout=2500);break
      except Exception:pass
    n1=await pg.evaluate("DBC_OS.nSlices()");ok(n1!=n0,f'cut added on the waveform ({n0} -> {n1})')
    await pg.click('#machKeys [data-p="slicer"]');await pg.wait_for_timeout(400);ok(await pg.evaluate("document.body.dataset.pg+'/'+document.body.dataset.mach")=='slicer/cs1','mode key ANALYSE stays in the sampler')
    # song builder: arrange
    await pg.click('#osHome');await pg.wait_for_timeout(600);await pg.click('.gear[data-m="sb16"]');await pg.wait_for_timeout(700);ok(await pg.evaluate("document.body.dataset.mach")=='sb16','song builder opens full screen')
    ok(await pg.evaluate(f"DBC_OS.patMeta()[{pat}].hits")==hits,'beat still there in the song builder')
    ok(await pg.evaluate("JSON.stringify(DBC_OS.kit(0))")==kit,'pads/kit unchanged')
    await pg.click('#sbAdd') if await pg.locator('#sbAdd').count() else await pg.locator('text=ADD CURRENT PATTERN').click()
    await pg.wait_for_timeout(300);await pg.click('#osNext');await pg.wait_for_timeout(400)
    L=await pg.evaluate("DBC_OS.song().list");ok(len(L)>=1,f'song arranged: {L}')
    await pg.click('#osHome');await pg.wait_for_timeout(600)
    print('  floor shows:',await pg.inner_text('.gear[data-m="sb16"] .gstat'),'|',await pg.inner_text('.gear[data-m="pm16"] .gstat'))
    await pg.click('.gear[data-m="pm1"]');await pg.wait_for_timeout(600);await pg.click('#osSave');await pg.wait_for_timeout(1200)
    await pg.screenshot(path=out('acc_end.png'))
    print('errors',errs);await b.close()
asyncio.run(main())
