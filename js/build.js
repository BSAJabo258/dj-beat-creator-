/* BC-16 BUILD — two stacked pad grids. LOADED pads on top, CUSTOM pads below.
   Tap a loaded pad (it lights up), tap a custom pad (the sound lands there). Repeat. SAVE KIT. REC any time.
   Uses only the public studio API (window.DBC_OS); the sources are copied, never moved or changed. */
(()=>{
"use strict";
const $=id=>document.getElementById(id),BL='ABCDEFGH';
const A=()=>window.DBC_OS;
let el=null,open=false;
const B={src:0,cust:4,sel:null,selC:null,auto:false,pulse:null,kitName:''};
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const kit=b=>{try{return A().kit(b)}catch(e){return Array(16).fill(null)}};
const count=b=>kit(b).filter(Boolean).length;
const say=t=>{const g=$('bldSay');if(g)g.textContent=t};
const toast=(t,btns)=>{const x=$('bldToast');if(!x)return;x.textContent='';const s=document.createElement('span');s.textContent=t;x.appendChild(s);(btns||[]).forEach(([l,f])=>{const b=document.createElement('button');b.textContent=l;b.onclick=()=>{f();x.hidden=true};x.appendChild(b)});x.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>{x.hidden=true},6500)};

function pickBanks(){
 const cur=A().bank(),has=b=>count(b)>0;
 B.src=has(cur)?cur:[0,1,2,3,4,5,6,7].find(has)??0;
 const emp=[4,5,6,7,3,2,1,0].filter(b=>b!==B.src);
 B.cust=emp.find(b=>count(b)===0)??emp[0];B.sel=null;B.selC=null}

function tabs(side){const cur=side==='src'?B.src:B.cust;let h='';
 for(let b=0;b<8;b++){const n=count(b);h+='<button class="bt'+(b===cur?' on':'')+(n?'':' z')+'" data-bank="'+b+'" data-side="'+side+'" aria-label="Bank '+BL[b]+', '+n+' pads"><b>'+BL[b]+'</b><small>'+n+'</small></button>'}return h}
function pads(side){const b=side==='src'?B.src:B.cust,k=kit(b);let h='';
 for(let j=0;j<16;j++){const p=k[j],sel=side==='src'?B.sel===j:B.selC===j,pl=B.pulse&&B.pulse.b===b&&B.pulse.j===j&&side==='cust';
  h+='<button class="bp'+(p?'':' e')+(sel?' sel':'')+(pl?' pl':'')+'" data-side="'+side+'" data-j="'+j+'" style="--pc:'+esc(p?p.col:'#6b7380')+'"><i>'+BL[b]+String(j+1).padStart(2,'0')+'</i><span>'+(p?esc(p.name):'—')+'</span></button>'}return h}
function render(){if(!el)return;
 el.querySelector('#bldSrcT').innerHTML=tabs('src');el.querySelector('#bldSrcP').innerHTML=pads('src');
 el.querySelector('#bldCuT').innerHTML=tabs('cust');el.querySelector('#bldCuP').innerHTML=pads('cust');
 el.querySelector('#bldSrcL').textContent='LOADED · bank '+BL[B.src]+' · '+count(B.src)+' pads';
 el.querySelector('#bldCuL').textContent='CUSTOM · bank '+BL[B.cust]+' · '+count(B.cust)+' of 16';
 el.querySelector('#bldAuto').classList.toggle('on',B.auto);
 el.querySelector('#bldClr').disabled=B.selC==null||!kit(B.cust)[B.selC];el.querySelector('#bldTw').disabled=B.selC==null||!kit(B.cust)[B.selC];
 const sp=B.sel!=null&&kit(B.src)[B.sel];
 say(sp?'“'+sp.name+'” is lit. Tap a custom pad to put it there.':count(B.src)?'Tap a loaded pad (bottom) to light it, then tap the blank pad (top) where it should go.':'Bank '+BL[B.src]+' has no sounds. Pick another bank above.')}
function flash(j){B.pulse={b:B.cust,j};render();setTimeout(()=>{B.pulse=null;render()},520)}
function nextSrc(from){const k=kit(B.src);for(let i=1;i<=16;i++){const j=(from+i)%16;if(k[j])return j}return from}

function tapSrc(j){const p=kit(B.src)[j];if(!p){say('That loaded pad is empty. Pick one with a sound.');return}B.sel=j;A().hear({k:'pad',b:B.src,j});render()}
function put(j){const sp=kit(B.src)[B.sel];if(!sp)return;const was=kit(B.cust)[j];
 if(!A().putPad(B.src,B.sel,B.cust,j)){toast('Could not place that sound.');return}
 B.selC=j;flash(j);toast('“'+sp.name+'” → '+BL[B.cust]+String(j+1).padStart(2,'0')+(was?' (replaced '+was.name+')':''),[['↩ Undo',()=>{A().undo();render()}]]);
 if(B.auto){B.sel=nextSrc(B.sel);render()}}
function tapCust(j){
 if(B.sel!=null&&kit(B.src)[B.sel]){put(j);return}
 const p=kit(B.cust)[j];B.selC=j;if(p)A().hear({k:'pad',b:B.cust,j});render();
 if(!p)say('Empty slot '+BL[B.cust]+String(j+1).padStart(2,'0')+'. Light a loaded pad below, then tap here.')}
function fill(){const s=kit(B.src),c=kit(B.cust);let from=B.sel==null?-1:B.sel,n=0;const todo=[];
 for(let j=0;j<16;j++)if(!c[j])todo.push(j);if(!todo.length){toast('Every custom slot is already filled.');return}
 if(!s.some(Boolean)){toast('Bank '+BL[B.src]+' has no sounds to copy.');return}
 for(const j of todo){const k=(()=>{for(let i=1;i<=16;i++){const q=(from+i+16)%16;if(s[q])return q}return -1})();if(k<0)break;if(A().putPad(B.src,k,B.cust,j)){n++;from=k}}
 B.sel=null;render();toast('Filled '+n+' empty slot'+(n===1?'':'s')+' in order.',[['↩ Undo all',()=>{for(let i=0;i<n;i++)A().undo();render()}]])}
function same(){const s=kit(B.src),c=kit(B.cust);let n=0;for(let j=0;j<16;j++)if(s[j]&&!c[j]&&A().putPad(B.src,j,B.cust,j))n++;render();toast(n?'Copied '+n+' pad'+(n===1?'':'s')+' into the same slots.':'Nothing to copy: the empty slots have no matching loaded pad.',n?[['↩ Undo all',()=>{for(let i=0;i<n;i++)A().undo();render()}]]:[])}
function clear(){if(B.selC==null)return;const p=kit(B.cust)[B.selC];if(!p)return;A().clear(B.cust,B.selC);render();toast('Cleared '+BL[B.cust]+String(B.selC+1).padStart(2,'0')+'.',[['↩ Undo',()=>{A().undo();render()}]])}
function save(){const n=($('bldName').value.trim())||('Kit '+BL[B.cust]+' '+new Date().toLocaleDateString());
 if(!count(B.cust)){toast('Bank '+BL[B.cust]+' is empty. Put a few sounds in first.');return}
 A().saveKit(n,B.cust);try{A().save()}catch(e){}
 const safe=n.replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'_')||'kit',cnt=count(B.cust);
 (async()=>{try{if(window.OS&&OS.saveVersion)await OS.saveVersion('Kit: '+n);const r=window.OS&&OS.projBlob?await OS.projBlob():null;
  if(r&&window.BC16_lib){await BC16_lib.add('project',safe+'.bc16',r.blob,{note:'original track + '+cnt+' custom pads'});toast('Saved “'+n+'”: the original track and your '+cnt+' custom pads, in SAVED FILES.',[['OPEN SAVED FILES',()=>BC16_lib.open()],['⬇ SAVE FILE',async()=>{const l=(await BC16_lib.list()).find(x=>x.name===safe+'.bc16');if(l)BC16_lib.exportItem(l)}]])}
  else toast('Saved “'+n+'” ('+cnt+' pads). The original track is stored with the project.')}catch(e){toast('Saved the kit “'+n+'”, but the project file could not be packed: '+(e&&e.message||e))}})()}
function rec(){const g=$('gRec');if(g)g.click()}
function recSync(){const g=$('gRec'),b=$('bldRec');if(!b||!g)return;const on=g.classList.contains('on');b.classList.toggle('on',on);b.textContent=on?'⏹ STOP':'⏺ REC'}
function tweak(){if(B.selC==null)return;const b=B.cust,j=B.selC;close();try{A().tweak(b,j)}catch(e){}}

function build(){
 el=document.createElement('div');el.id='bld';el.setAttribute('role','dialog');el.setAttribute('aria-label','Build a custom pad bank');
 el.innerHTML=
 '<div class="bh"><b class="bt1">BUILD <em>CUSTOM KIT</em></b><p id="bldSay" aria-live="polite"></p>'+
 '<div class="bb"><button id="bldUndo" class="hb">↩ UNDO</button><button id="bldFill" class="hb" title="Fill every empty custom slot, in order, from the loaded bank">FILL EMPTY</button><button id="bldSame" class="hb" title="Copy loaded pads into the same slot numbers">COPY SAME SLOTS</button>'+
 '<button id="bldAuto" class="hb" title="After each placement, light the next loaded pad">AUTO-NEXT</button><button id="bldTw" class="hb">✎ TWEAK</button><button id="bldClr" class="hb">CLEAR</button>'+
 '<input id="bldName" placeholder="Kit name" maxlength="32" aria-label="Kit name"><button id="bldSave" class="hb p">SAVE KIT</button><button id="bldRec" class="hb r">⏺ REC</button><button id="bldLib" class="hb">SAVED FILES</button><button id="bldX" class="hb x" aria-label="Close">✕</button></div></div>'+
 '<section class="bs c"><div class="bl"><span id="bldCuL"></span><div id="bldCuT" class="tb8"></div></div><div id="bldCuP" class="bg"></div></section>'+
 '<div class="barr" aria-hidden="true"><i></i>1 · tap a loaded pad below · 2 · tap a blank pad above<i></i></div>'+
 '<section class="bs"><div class="bl"><span id="bldSrcL"></span><div id="bldSrcT" class="tb8"></div></div><div id="bldSrcP" class="bg"></div></section>'+
 '<div id="bldToast" class="bto" hidden></div>';
 document.body.appendChild(el);
 el.addEventListener('pointerdown',e=>{const t=e.target.closest('[data-j]');if(!t)return;e.preventDefault();const j=+t.dataset.j;t.dataset.side==='src'?tapSrc(j):tapCust(j)});
 el.addEventListener('click',e=>{const t=e.target.closest('[data-bank]');if(!t)return;const b=+t.dataset.bank;
  if(t.dataset.side==='src'){B.src=b;if(B.cust===b)B.cust=[4,5,6,7,3,2,1,0].find(x=>x!==b);B.sel=null}else{B.cust=b;if(B.src===b)B.src=[0,1,2,3,4,5,6,7].find(x=>x!==b&&count(x)>0)??[0,1,2,3].find(x=>x!==b);B.sel=null;B.selC=null}
  render()});
 $('bldUndo').onclick=()=>{A().undo();render()};$('bldFill').onclick=fill;$('bldSame').onclick=same;$('bldClr').onclick=clear;$('bldTw').onclick=tweak;$('bldSave').onclick=save;$('bldRec').onclick=rec;$('bldLib').onclick=()=>window.BC16_lib&&BC16_lib.open();$('bldX').onclick=()=>close();
 $('bldAuto').onclick=()=>{B.auto=!B.auto;render()};
 el.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close()}},true)}
function openB(){if(open)return;const a=A();if(!a||!a.ready||!a.ready()){const m=document.getElementById('gToast');if(window.OS&&OS.say)OS.say('Load a song first, then build a kit.');return}
 if(!el)build();pickBanks();open=true;el.classList.add('open');document.documentElement.classList.add('bldOn');render();try{(window.BC16&&BC16.bus)&&BC16.bus.emit('build.open')}catch(e){}
 const n=$('bldName');if(n&&!n.value)n.value='';el.querySelector('#bldX').focus({preventScroll:true})}
function close(){if(!open)return;open=false;el.classList.remove('open');document.documentElement.classList.remove('bldOn')}
setInterval(recSync,300);
window.BC16_build={open:openB,close,isOpen:()=>open,state:()=>({...B}),tapSrc,tapCust,fill,same,save};
})();
