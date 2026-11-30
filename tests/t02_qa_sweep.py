import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).parent))
from _common import URL,DIST_URL,CHROME,out
import asyncio,json
from playwright.async_api import async_playwright
JS="""(()=>{const vw=innerWidth,vh=innerHeight;const out=[];
 const doc=document.documentElement;if(doc.scrollWidth>vw+2)out.push('page scrolls sideways '+doc.scrollWidth+'>'+vw);
 const bad=[];document.querySelectorAll('body *').forEach(e=>{const r=e.getBoundingClientRect();if(r.width<2||r.height<2)return;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none'||+cs.opacity===0)return;
  if(e.closest('#bauSplash'))return;
  if(r.right>vw+3&&r.left<vw&&!e.closest('#machKeys,#tbar,#rail,.tb8,.bb,#scrFoot,.libTabs,.pjlist,[style*=overflow]')){let p=e.parentElement,clip=false;while(p&&p!==document.body){const o=getComputedStyle(p);if(/(auto|scroll|hidden)/.test(o.overflowX)){clip=true;break}p=p.parentElement}if(!clip&&bad.length<6)bad.push((e.id||e.className||e.tagName).toString().slice(0,40)+' r='+Math.round(r.right))}});
 if(bad.length)out.push('overflow: '+bad.join(' | '));
 const small=[...document.querySelectorAll('button,.hwb,.mk,.pp,[role=button]')].filter(e=>{const r=e.getBoundingClientRect(),cs=getComputedStyle(e);return r.width>0&&cs.visibility!=='hidden'&&cs.display!=='none'&&e.offsetParent&&(r.height<30||r.width<30)&&!e.closest('#bauSplash,.kcap')&&r.top<vh&&r.bottom>0}).length;
 if(small>6)out.push(small+' controls smaller than 30px');
 return out})()"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
    for n,w,h,m in [('p',390,844,True),('l',915,412,True),('t1',1024,768,True),('t2',1180,820,True),('t3',1280,800,True),('d',1440,900,False)]:
      ctx=await b.new_context(viewport={'width':w,'height':h},is_mobile=m,has_touch=m);pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append('PAGEERR '+str(e)[:200]));pg.on('console',lambda c:errs.append('CONSOLE '+c.text[:160]) if c.type=='error' and 'fonts.g' not in c.text and 'lame' not in c.text and 'Failed to load resource' not in c.text else None)
      await pg.goto(URL);await pg.wait_for_timeout(800)
      await pg.evaluate("BC16_splash.end()");await pg.wait_for_timeout(1300)
      await pg.evaluate("[...document.querySelectorAll('#welcome button')].find(b=>/LET ME IN/i.test(b.textContent))?.click()");await pg.wait_for_timeout(300)
      await pg.evaluate("document.querySelector('.gear[data-m=\"td1\"] [data-act=\"demo\"]').click()");await pg.wait_for_selector('#smartCard',timeout=300000)
      await pg.evaluate("document.querySelector('#smartCard .scX').click()")
      pages=await pg.evaluate("Object.keys(OS.units)");print(n,'pages',pages)
      for P in ['floor']+pages:
        try:
          await pg.evaluate(f"goPage('{P}')");await pg.wait_for_timeout(450)
          r=await pg.evaluate(JS)
          await pg.screenshot(path=out(f'qa_{n}_{P}.png'))
          if r:print(n,P,r)
        except Exception as e:print(n,P,'ERR',str(e)[:120])
      print(n,'errors:',errs[:8]);await ctx.close()
    await b.close()
asyncio.run(main())
