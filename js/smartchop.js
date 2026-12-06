/* BC-16 SMART CHOP: three ways to cut the song, one tap each. It only sets the slicer's own controls and rebuilds,
   so every existing tool (pads, Kit Forge, undo of manual cuts) keeps working.
   CLASSIC     cut on every hit, the way you would chop on an MPC.
   MUSICAL     cut on the beat grid so each slice is a whole beat (or a whole bar when the song is long): phrases stay in time.
   PERFORMANCE about 16 evenly spread cuts so one bank of pads plays the whole song front to back. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
if(!$('mode')||typeof window.rebuild!=='function')return;
const set=(id,v)=>{const e=$(id);if(e)e.value=v};
const count=()=>{try{return DBC_OS.nSlices()}catch(e){return 0}};
const S={last:null};
function durBeats(){const b=60/+$('bpm').value;let n=0;try{const a=DBC_OS.nSlices();if(a){const s0=DBC_OS.slice(0),sN=DBC_OS.slice(a-1);n=(sN.e-s0.s)/DBC_OS.rate()/b}}catch(e){}return n}
function run(kind){
 if(!count()){msg('Load a song first.');return null}
 const was=count(),beats=durBeats();let mode,txt;
 if(kind==='classic'){mode='lock';set('mode',mode);set('minl',.25);set('maxl',0);set('sens',50);window.rebuild();txt='CLASSIC: one cut on every hit.'}
 else if(kind==='musical'){set('mode','beat');window.rebuild();if(count()>128){set('mode','bar');window.rebuild();txt='MUSICAL: one cut per bar (the song is long).'}else txt='MUSICAL: one cut per beat, on the grid.'}
 else if(kind==='performance'){set('mode','bar');set('sens',50);try{manual.add=[];manual.del=[]}catch(e){}window.rebuild();let n0=count();
  if(n0>20){const k=Math.ceil(n0/16),del=[];for(let i=1;i<n0;i++)if(i%k!==0){const t=slices[i].t;del.push(t-.02,t-.01,t,t+.01,t+.02)}manual.del=del;window.rebuild();txt='PERFORMANCE: one cut every '+k+' bars so 16 pads play the song front to back.'}else txt='PERFORMANCE: one cut per bar, so the pads play the song front to back.'}
 else return null;
 const n=count();S.last={kind,n,was};
 msg(txt+' '+n+' slices'+(n>16?' ('+Math.ceil(n/16)+' pad pages).':'.')+' Tap another mode any time.');return S.last}
function msg(t){const m=$('scMsg');if(m)m.textContent=t}
const box=document.createElement('div');box.id='scBox';
box.innerHTML='<span class="scl">SMART CHOP</span><button type="button" data-k="classic" title="Cut on every hit">CLASSIC</button><button type="button" data-k="musical" title="Cut on the beat grid">MUSICAL</button><button type="button" data-k="performance" title="About 16 cuts across the whole song">PERFORMANCE</button><span id="scMsg" role="status">Pick a way to cut: hits, the beat grid, or 16 pads across the song.</span>';
box.addEventListener('click',e=>{const b=e.target.closest('button');if(b)run(b.dataset.k)});
const lab=$('mode').closest('label');lab.parentNode.insertBefore(box,lab);
window.BC16_chop={run,last:()=>S.last};
})();
