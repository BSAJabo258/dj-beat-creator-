"""Gate: every select is readable (>=4.5:1) and its options carry explicit colors."""
import sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, __import__('os').path.dirname(__file__))
from _common import URL, CHROME
JS = """()=>{const L=c=>{const m=c.match(/[\\d.]+/g).map(Number);const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2])};
const bad=[];document.querySelectorAll('select').forEach(s=>{const cs=getComputedStyle(s);const a=L(cs.color),b=L(cs.backgroundColor);const r=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
const o=s.options[0];if(o){const oc=getComputedStyle(o);const r2=(Math.max(L(oc.color),L(oc.backgroundColor))+.05)/(Math.min(L(oc.color),L(oc.backgroundColor))+.05);if(r2<4.5)bad.push((s.id||'select')+' option '+r2.toFixed(1))}
if(r<4.5)bad.push((s.id||'select')+' '+r.toFixed(1))});return bad}"""
fails = 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    for w, h in ((1024, 768), (390, 844)):
        pg = b.new_page(viewport={'width': w, 'height': h})
        pg.goto(URL); pg.wait_for_timeout(1500)
        bad = pg.evaluate(JS)
        print(('PASS' if not bad else 'FAIL'), f'selects readable {w}x{h}', bad)
        fails += bool(bad)
    b.close()
sys.exit(1 if fails else 0)
