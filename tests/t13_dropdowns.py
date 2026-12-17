"""Dropdowns stay readable: every option on every page has light text on a dark background, and the APK's
native theme (which draws the open list in the Android app) is dark, without a forced background on every view."""
import sys,pathlib,re;sys.path.insert(0,str(pathlib.Path(__file__).parent))
from _common import URL,CHROME,LAUNCH_ARGS,ROOT
import asyncio
from playwright.async_api import async_playwright
FAILS=[]
def check(ok,what):
  print(('ok   ' if ok else 'FAIL ')+what)
  if not ok:FAILS.append(what)
st=(ROOT/'app/android/app/src/main/res/values/styles.xml').read_text()
m=re.search(r'<style name="AppTheme.NoActionBar" parent="([^"]+)">(.*?)</style>',st,re.S)
check(m and 'DayNight' not in m.group(1) and 'Light' not in m.group(1),'APK theme is dark ('+(m.group(1) if m else '?')+')')
check(m and 'android:background"' not in m.group(2),'APK theme does not force a background on every view')
JS="""(()=>{const lum=c=>{const m=c.match(/[\\d.]+/g);const [r,g,b]=m.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*r+.7152*g+.0722*b};
 const bad=[];let n=0;document.querySelectorAll('select option').forEach(o=>{const cs=getComputedStyle(o),bg=cs.backgroundColor,a=(bg.match(/[\\d.]+/g)||[]);n++;
  if(a.length>3&&+a[3]<.5){bad.push((o.parentElement.id||'?')+': transparent');return}const cr=(Math.max(lum(cs.color),lum(bg))+.05)/(Math.min(lum(cs.color),lum(bg))+.05);if(cr<7)bad.push((o.parentElement.id||'?')+': '+cr.toFixed(1))});return{n,bad:[...new Set(bad)]}})()"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=LAUNCH_ARGS);pg=await b.new_page(viewport={'width':1440,'height':900});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
    await pg.goto(URL);await pg.wait_for_timeout(800);await pg.evaluate("window.BC16_splash&&BC16_splash.end()");await pg.wait_for_timeout(1100)
    await pg.evaluate("document.querySelector('[data-w=\"skip\"]')&&document.querySelector('[data-w=\"skip\"]').click()")
    await pg.evaluate("document.querySelector('.gear[data-m=\"td1\"] [data-act=\"demo\"]').click()");await pg.wait_for_selector('#smartCard',timeout=300000)
    r=await pg.evaluate(JS);print(r['n'],'options')
    check(r['n']>50,'options found')
    check(not r['bad'],'every option is light on dark (contrast 7:1 or more) '+str(r['bad'][:8]))
    print('errors:',errs);check(not errs,'no page errors')
    await b.close()
  print('PASS' if not FAILS else 'FAIL',len(FAILS),'failures')
asyncio.run(main())
