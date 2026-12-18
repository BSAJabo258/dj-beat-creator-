/* BC-16 LOOP-TIGHT SLICING
   Sits on top of the engine's slicer (engine.js keeps its ids and globals; this only wraps grid() and rebuild()).
   1. TEMPO LOCK  — after the tempo guess, a least-squares fit of the strong hits to the beat grid fixes the exact
                    beat length and phase, so the grid stays on the beat from the first bar to the last.
   2. DEAD ENDS   — silence before the music starts and after it ends is cut off. Bar 1 starts on the first downbeat
                    with sound, and the loop length is a whole number of bars.
   3. ON THE HIT  — every cut starts at the attack of its hit on a zero crossing (no clicks). In GRID / BEAT / BAR modes,
                    a grid cut that lands near a real hit moves onto that hit's attack instead of cutting into it.
   4. LOOP CHECK  — a readout on the sampler: tempo, how tight the grid fits, what was trimmed, how many bars loop. */
(()=>{
"use strict";
if(typeof window.rebuild!=='function'||typeof window.grid!=='function'){console.warn('slicesmart: engine not found');return}
const $=id=>document.getElementById(id);
const LS=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const S={on:LS('bc16:tight')!=='0',fit:null,head:0,tail:0,cutHead:0,cutTail:0,loopBars:0,dev:0,offGrid:0,moved:0};
window.BC16_LOOP=S;

/* ---- 1. tempo lock: fit t = a + n·b over strong hits near the grid ---- */
const G0=window.grid;
window.grid=function(){let beat=G0();if(!S.on)return beat;
 try{const strong=on.filter(o=>o.r>=1);if(strong.length<8)return beat;
  let b=beat,a=phase;for(let it=0;it<3;it++){let n0=0,n1=0,sx=0,sy=0,sxx=0,sxy=0,c=0;
   for(const o of strong){const n=Math.round((o.t-a)/b),e=o.t-(a+n*b);if(Math.abs(e)>(it?0.025:0.04))continue;const w=Math.min(o.r,4);sx+=w*n;sy+=w*o.t;sxx+=w*n*n;sxy+=w*n*o.t;c+=w;n0=Math.min(n0,n);n1=Math.max(n1,n)}
   if(c<6||n1-n0<8)break;const d=c*sxx-sx*sx;if(Math.abs(d)<1e-9)break;const nb=(c*sxy-sx*sy)/d,na=(sy-nb*sx)/c;
   if(!(nb>0)||Math.abs(nb-beat)/beat>.015)break;b=nb;a=na}
  if(Math.abs(b-beat)>1e-6){const dur=y.length/sr;a=((a%b)+b)%b;const j=Math.round(((barPhase-phase)/beat))%4;
   phase=a;barPhase=a+((j%4)+4)%4*b;$('bpm').value=(60/b).toFixed(2);beat=b}
  /* how tight is the fit */
  let s=0,c=0;for(const o of strong){const n=Math.round((o.t-phase)/beat),e=o.t-(phase+n*beat);if(Math.abs(e)<.04){s+=Math.abs(e);c++}}S.fit=c?s/c:null;
 }catch(e){console.warn(e)}
 return beat};

/* ---- 2–4. after the engine cuts: dead ends, cuts on the hit, loop check ---- */
const R0=window.rebuild;
window.rebuild=function(){
 /* the engine has no beat-locked modes: with LOOP-TIGHT off they cut on the hits / the 16th grid, never fall back to whole bars */
 if(!S.on){const md=$('mode'),v=md&&md.value;if(v==='lock'||v==='lockg'){md.value=v==='lock'?'smart':'grid';try{R0()}finally{md.value=v}}else R0();info();return}
 const real={draw:window.draw,pads:window.pads,reconf:window.reconf};
 window.draw=()=>{};window.pads=()=>{};window.reconf=()=>{};
 try{R0()}finally{Object.assign(window,real)}
 try{tighten()}catch(e){console.warn(e)}
 try{if(slices.length){slices.forEach(classify);kinds()}}catch(e){console.warn(e)}/* tightened cuts are new sounds: sort them */
 const beat=60/+$('bpm').value,bs=beat*4;bars=[];slices.forEach((x,i)=>{const k=Math.max(0,Math.floor((x.t-barPhase+beat*.2)/bs)+1);(bars[k]=bars[k]||[]).push(i)});bars=bars.filter(Boolean);
 $('info').textContent=slices.length+' slices · '+bars.length+' bars · '+manual.add.length+' added / '+manual.del.length+' removed';
 draw($('c1'),y,slices.map(x=>x.s),true);pads();prev=null;$('bk').disabled=true;reconf(true);info()};

function tighten(){
 const dur=y.length/sr,beat=60/+$('bpm').value,bl=beat*4,mode=$('mode').value;
 /* where the sound really starts and ends (−34 dB / −40 dB of the loudest moment) */
 let pk=0;for(let k=0;k<env.length;k++)if(env[k]>pk)pk=env[k];
 const thr=pk*.006;let h=0;while(h<env.length&&env[h]<thr)h++;let t=env.length-1;while(t>h&&env[t]<thr*.5)t--;
 let head=h*blk/sr;const first=on.find(o=>o.t>=head-.03&&o.t<=head+.06);if(first)head=Math.min(head,first.t);
 head=Math.max(0,snapZ(Math.floor(head*sr))/sr);if(head<.012)head=0;
 const tail=Math.min(dur,(t*blk)/sr+.04);
 S.head=head;S.tail=tail;S.cutHead=head;S.cutTail=Math.max(0,dur-tail);
 /* bar 1 = the first downbeat that has sound */
 const lim=head-beat*.5;if(barPhase<lim){barPhase+=Math.ceil((lim-barPhase)/bl)*bl}else if(barPhase-bl>=lim){barPhase-=Math.floor((barPhase-lim)/bl)*bl}
 /* grid-type cuts land on the hit they are next to */
 S.moved=0;
 if(mode==='lock'||mode==='lockg'){lockSlices(head,tail,beat,bl,mode==='lockg')}else{
 if(mode==='grid'||mode==='beat'||mode==='bar'){for(let i=1;i<slices.length;i++){const x=slices[i],tt=x.s/sr;let best=null,bd=.025;for(const o of on){const d=Math.abs(o.t-tt);if(d<bd&&o.r>=.8){bd=d;best=o}}
  if(best){const ns=Math.round(best.t*sr);if(ns>slices[i-1].s+64&&ns<x.e-64&&ns!==x.s){x.s=ns;x.t=best.t;slices[i-1].e=ns;S.moved++}}}}
 /* dead ends off */
 if(head>0){const hs=Math.floor(head*sr);while(slices.length>1&&slices[0].e<=hs+Math.round(sr*.03))slices.shift();const s0=slices[0];if(s0&&s0.s<hs&&s0.e>hs+64){s0.s=hs;s0.t=head}}
 while(slices.length>1&&slices[slices.length-1].s>=tail*sr-64)slices.pop();
 const last=slices[slices.length-1];if(last&&last.e>tail*sr){const e=snapZ(Math.floor(tail*sr));if(e>last.s+64)last.e=e}
 }/* end non-lock */
 /* the loop: whole bars from bar 1 to the end of the sound */
 S.loopBars=Math.max(1,Math.round((tail-barPhase)/bl));S.loopStart=barPhase;S.loopEnd=barPhase+S.loopBars*bl;
 /* timing: how far each cut sits from the 1/16 grid */
 const st=beat/4,tr=beat/6;let s=0,n=0,off=0;for(const x of slices){const g=phase+Math.round((x.t-phase)/st)*st,g3=phase+Math.round((x.t-phase)/tr)*tr,e=Math.min(Math.abs(x.t-g),Math.abs(x.t-g3));if(x.t<head||x.t>tail)continue;n++;if(e<=.02)s+=e;else off++}
 S.dev=n-off?s/(n-off):0;S.offGrid=off;S.n=n}

/* ---- BEAT-LOCK: every cut is on the grid or on the hit's attack, bar lines are always cuts ---- */
function lockSlices(head,tail,beat,bl,strict){
 const dur=y.length/sr,sens=+$('sens').value,thr=2.2-.02*sens,minL=beat*(+$('minl').value||.25),maxLb=Math.max(1,Math.round(+$('maxl').value||4))*beat;
 const ons=on.filter(o=>o.r>=thr&&o.t>=head-.03&&o.t<tail-.01);
 const cands=[[beat,'1/4 beat'],[beat/2,'1/8'],[beat/4,'1/16'],[beat/3,'1/8 triplet'],[beat/6,'1/16 triplet']];
 /* centre the grid on where the hits really sit: median error of hits near the 1/16 grid */
 {const st0=beat/4,er=[];for(const o of ons){const n=Math.round((o.t-phase)/st0),e=o.t-(phase+n*st0);if(Math.abs(e)<.03)er.push(e)}
  if(er.length>12){er.sort((a,c)=>a-c);const md=er[er.length>>1];if(Math.abs(md)>.002&&Math.abs(md)<.03){phase+=md;barPhase+=md;S.shift=md}else S.shift=0}}
 const tol=st=>Math.min(.025,st*.3);
 const frac=st=>{if(!ons.length)return 0;let c=0;for(const o of ons){const n=Math.round((o.t-phase)/st),e=Math.abs(o.t-(phase+n*st));if(e<=tol(st))c++}return c/ons.length};
 const adj=st=>{const f=frac(st),c=Math.min(.95,2*tol(st)/st);return (f-c)/(1-c)};
 let pick=null;for(const c of cands.slice(0,3)){if(adj(c[0])>=.65){pick=c;break}}
 if(!pick)pick=cands.map(c=>({c,s:adj(c[0])})).sort((p,q)=>q.s-p.s)[0].c;
 S.gridScore=adj(pick[0]);
 const st=pick[0],B=new Map();let onGrid=0,onAtk=0;
 const add=(t,k)=>{if(t<head-.001||t>=tail-.002)return;const q=Math.round(t*sr);const had=B.get(q);if(had==='b')return;B.set(q,k)};
 add(head,'h');
 for(const o of ons){const n=Math.round((o.t-phase)/st),g=phase+n*st,e=o.t-g;
  if(Math.abs(e)<=(strict?.035:.006)){add(g,'g');onGrid++}else{add(o.t-.0015,'a');onAtk++}}
 /* bar lines are always cuts, so any bar can be lifted out as a loop */
 for(let t=barPhase-Math.ceil((barPhase-head)/bl)*bl;t<tail;t+=bl)if(t>=head+minL*.5)add(t,'b');
 for(const a of manual.add)add(a,'m');
 let ks=[...B.keys()].sort((a,c)=>a-c);
 /* user-removed cuts stay removed */
 ks=ks.filter(k=>!manual.del.some(d=>Math.abs(k/sr-d)<.012)||B.get(k)==='h'||B.get(k)==='b');
 /* too-short slices: drop the later cut unless it is a bar line or the user's own */
 const keep=[];for(const k of ks){const prev=keep.length?keep[keep.length-1]:null;
  if(prev!==null&&(k-prev)/sr<minL&&B.get(k)!=='b'&&B.get(k)!=='m'){continue}
  if(prev!==null&&(k-prev)/sr<minL&&B.get(prev)!=='b'&&B.get(prev)!=='h'&&B.get(prev)!=='m'){keep[keep.length-1]=k;continue}
  keep.push(k)}
 /* long gaps (held notes, tails): split on the beat so nothing is longer than the Max setting */
 const out=[];for(let i=0;i<keep.length;i++){out.push(keep[i]);const a=keep[i]/sr,e=(i+1<keep.length?keep[i+1]:Math.round(tail*sr))/sr;
  if(e-a>maxLb*1.15){const stp=maxLb;for(let t=phase+Math.ceil((a+minL-phase)/beat)*beat;t<e-minL;t+=stp){const q=Math.round(t*sr);if(q/sr>a+minL&&q/sr<e-minL)out.push(q)}}}
 out.sort((a,c)=>a-c);
 /* snap each cut to a zero crossing (≤1.2 ms) so nothing clicks; timing stays on the grid */
 const zs=out.map(q=>snapZ(q,Math.round(sr*.0012)));const fin=[];for(const q of zs){if(!fin.length||q-fin[fin.length-1]>64)fin.push(q)}
 const endS=Math.min(y.length,Math.round(tail*sr)),res=[];
 for(let i=0;i<fin.length;i++){const s0=fin[i],e0=i+1<fin.length?fin[i+1]:endS;if(e0-s0>64)res.push({s:s0,e:e0,t:s0/sr})}
 slices=res;S.step=pick[1];S.onGridHits=onGrid;S.onAtkHits=onAtk;S.moved=onAtk}

function info(){let box=$('loopChk');const inf=$('info');if(!inf)return;
 if(!box){box=document.createElement('div');box.id='loopChk';box.setAttribute('aria-live','polite');inf.closest('.card')?inf.closest('.card').querySelector('canvas#c1').after(box):inf.after(box);
  box.addEventListener('click',e=>{if(!e.target.closest('#ltOn'))return;S.on=!S.on;try{localStorage.setItem('bc16:tight',S.on?'1':'0')}catch(err){}rebuild();try{window.DBC&&DBC.ensure&&DBC.ensure()}catch(err){}})}
 const ms=v=>Math.round(v*1000);
 if(!S.on){box.innerHTML='<button id="ltOn" class="lt off" data-help="ltOn">LOOP-TIGHT OFF</button><span>Cuts as detected, nothing trimmed.</span>';return}
 const bpm=(+$('bpm').value).toFixed(2),grid=S.n?Math.round((S.n-S.offGrid)/S.n*100):0;
 box.innerHTML='<button id="ltOn" class="lt" data-help="ltOn">LOOP-TIGHT ON</button>'+
  '<span><b>'+bpm+'</b> BPM locked'+(S.fit!=null?' · hits within <b>±'+ms(S.fit)+' ms</b>':'')+'</span>'+
  '<span>front <b>'+(S.cutHead>0?'−'+S.cutHead.toFixed(2)+' s':'clean')+'</b> · end <b>'+(S.cutTail>.05?'−'+S.cutTail.toFixed(2)+' s':'clean')+'</b></span>'+
  '<span>loops <b>'+S.loopBars+' bars</b> from bar 1</span>'+
  '<span>'+grid+'% of cuts on the 1/16 or triplet grid'+(S.offGrid?' · '+S.offGrid+' off it (swing or ghost hits)':'')+(S.moved?' · '+S.moved+' grid cuts moved onto their hit':'')+(S.step&&($('mode').value==='lock'||$('mode').value==='lockg')?' · beat-locked to <b>'+S.step+'</b> ('+Math.round((S.gridScore||0)*100)+'% fit'+(S.shift?', grid centred '+(S.shift*1000).toFixed(0)+' ms':'')+'): '+S.onGridHits+' hits on the grid, '+S.onAtkHits+' cut at their attack, every bar line is a cut':'')+'</span>'}

window.BC16_tight=()=>S;
/* the engine wired its controls to the first rebuild; point them at the current one */
['mode','bpm','sens','minl','maxl'].forEach(i=>{const x=$(i);if(x)x.onchange=()=>rebuild()});
})();
