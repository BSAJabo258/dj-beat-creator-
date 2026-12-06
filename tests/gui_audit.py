"""GUI defect audit (exploratory + gate). For every page at tablet, desktop and phone sizes:
 - every <select> and its <option>s must have readable text (contrast >= 4.5) on a real background;
 - no visible control may be hidden behind something that is not part of it (stacking/clipping);
 - controls the user taps must be at least 30 px (reported, 44 px is the target).
Prints findings; the gate in t16 fails on selects and hidden controls."""
import sys,pathlib,json;sys.path.insert(0,str(pathlib.Path(__file__).parent))
import asyncio
from _common import URL,CHROME,out
from playwright.async_api import async_playwright
JS="""(()=>{
const lum=c=>{const a=c.match(/[\\d.]+/g).map(Number);const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return {l:.2126*f(a[0])+.7152*f(a[1])+.0722*f(a[2]),a:a.length>3?a[3]:1}};
const bgOf=e=>{let p=e;while(p){const c=getComputedStyle(p).backgroundColor;const m=c.match(/[\\d.]+/g);if(m&&(m.length<4||+m[3]>0.5))return c;p=p.parentElement}return 'rgb(255,255,255)'};
const ratio=(a,b)=>{const x=lum(a).l,y=lum(b).l;return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const vis=e=>{const r=e.getBoundingClientRect(),cs=getComputedStyle(e);return r.width>1&&r.height>1&&cs.visibility!=='hidden'&&cs.display!=='none'&&+cs.opacity>0.05&&!e.closest('#bauSplash,[hidden]')};
const res={sel:[],hid:[],small:0,n:0};
document.querySelectorAll('select').forEach(s=>{if(!vis(s))return;res.n++;const cs=getComputedStyle(s),bg=bgOf(s),r=ratio(cs.color,bg);
 const id=(s.id||s.className||'select')+'';let worst=r,why='';
 [...s.options].forEach(o=>{const oc=getComputedStyle(o),ob=(()=>{const c=oc.backgroundColor,m=c.match(/[\\d.]+/g);return (m&&(m.length<4||+m[3]>0.5))?c:bg})();const rr=ratio(oc.color,ob);if(rr<worst){worst=rr;why='option '+JSON.stringify(o.textContent.slice(0,16))+' '+oc.color+' on '+ob}});
 if(worst<4.5||cs.colorScheme==='normal'&&false)res.sel.push(id+' '+worst.toFixed(1)+':1 '+(why||cs.color+' on '+bg))});
document.querySelectorAll('button,select,input:not([type=hidden]):not([type=file]),[role=button],.hwb,.mk,.pp').forEach(e=>{if(!vis(e))return;const r0=e.getBoundingClientRect();
 if(r0.width<30||r0.height<30)res.small++;
 try{e.scrollIntoView({block:'center',inline:'center'})}catch(x){}
 const r=e.getBoundingClientRect();const cx=r.left+r.width/2,cy=r.top+r.height/2;
 if(cx<0||cy<0||cx>=innerWidth||cy>=innerHeight){res.hid.push((e.id||e.className||e.tagName)+' cannot be scrolled into view');return}
 const t=document.elementFromPoint(cx,cy);
 if(t&&t!==e&&!e.contains(t)&&!t.contains(e)){res.hid.push((e.id||e.className||e.tagName)+' still under '+(t.id||t.className||t.tagName)+' after scrolling')}});
res.hid=[...new Set(res.hid)].slice(0,12);res.sel=[...new Set(res.sel)];return res})()"""
async def audit():
  allr={}
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    for n,w,h,m in [('tablet',1024,768,True),('tablet2',1180,820,True),('desktop',1440,900,False),('phone',390,844,True)]:
      ctx=await b.new_context(viewport={'width':w,'height':h},is_mobile=m,has_touch=m);pg=await ctx.new_page()
      await pg.goto(URL);await pg.wait_for_timeout(800);await pg.evaluate("BC16_splash.end()");await pg.wait_for_timeout(1300)
      await pg.evaluate("[...document.querySelectorAll('#welcome button')].find(b=>/LET ME IN/i.test(b.textContent))?.click()");await pg.wait_for_timeout(300)
      await pg.evaluate("document.querySelector('.gear[data-m=\"td1\"] [data-act=\"demo\"]').click()")
      try:await pg.wait_for_selector('#smartCard',timeout=300000)
      except Exception:pass
      await pg.evaluate("document.querySelector('#smartCard .scX')?.click()")
      pages=['floor']+await pg.evaluate("Object.keys(OS.units)")
      for P in pages:
        await pg.evaluate(f"goPage('{P}')");await pg.wait_for_timeout(450)
        r=await pg.evaluate(JS);allr[f'{n}/{P}']=r
      await ctx.close()
    await b.close()
  return allr
if __name__=='__main__':
  R=asyncio.run(audit());bad=0
  for k,r in R.items():
    if r['sel'] or r['hid']:print(k,'selects:',r['sel'][:4],'| hidden:',r['hid'][:6]);bad+=1
  print('pages with findings:',bad,'of',len(R),'| total selects seen:',sum(r['n'] for r in R.values()))
  json.dump(R,open('/tmp/gui_audit.json','w'))
