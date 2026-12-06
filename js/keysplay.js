/* BC-16 KEYS PLAY: full-screen, role-aware keyboard.
   Sounds are sorted by what they are. Only pitched sounds go on the piano (BASS, CHORD, LEAD layers);
   drums and one-shots live on a separate DRUM RACK where each key is its own sound and nothing is pitched.
   Playing and recording use DBC_OS.noteOn / noteOff, so notes land in the current pattern like any other take. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const OS_=()=>window.DBC_OS;
const NAMES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const nn=m=>NAMES[((Math.round(m)%12)+12)%12]+(Math.floor(Math.round(m)/12)-1);
const DRUMS=['kick','snare','hat','open','perc'];
const RACK_ORDER=['kick','snare','hat','open','perc','perc','kick','snare'];
const ABBR={kick:'KICK',snare:'SNARE',hat:'HAT',open:'OPEN',perc:'PERC'};
const LAYERDEF=[
 {id:'bass',name:'BASS',col:'#ff6b3d',shift:-24,zone:'low'},
 {id:'chord',name:'CHORD',col:'#9b6bff',shift:0,zone:'all'},
 {id:'lead',name:'LEAD',col:'#29e3ff',shift:12,zone:'high'}];
const ZONES=['all','low','high'];
const K={open:false,base:48,layers:[],rack:[],rackBank:0,lock:true,drawer:true,items:[],sig:'',ons:new Map(),poll:0,measure:{}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- classify: what is each sound for? ---------- */
function items(){
 const A=OS_(),L=[];
 for(let b=0;b<8;b++){const kit=A.kit(b)||[];kit.forEach((p,j)=>{if(!p)return;L.push({src:{k:'kit',b,j},name:p.name||'PAD',role:p.role||'',mode:p.mode||'',midi:p.midi!=null?p.midi:null,from:'kit',bank:b,j})})}
 const n=A.nSlices();
 for(let i=0;i<n;i++){const s=A.slice(i);if(!s)continue;L.push({src:{k:'slice',ci:i},name:'CUT '+s.name,role:s.kind||'',kind:s.kind||'',midi:s.tonal&&s.midi!=null?s.midi:null,tonal:!!s.tonal,dur:s.dur,from:'cut'})}
 L.forEach(it=>{it.cls=classify(it)});
 return L}
function classify(it){
 const r=(it.role||'').toLowerCase();
 if(['loop','chain','long','group'].includes(r)||['loop','latch','cue'].includes(it.mode))return'loop';
 const tonal=it.midi!=null;
 if(!tonal)return DRUMS.includes(r)?'drum':'hit';
 const nm=it.name||'';
 if(/808|bass|sub|log/i.test(nm)||it.midi<=52)return'bass';
 if(/chord|pad|organ|keys|string|rhodes/i.test(nm)||(it.dur&&it.dur>=.6))return'chord';
 return'lead'}
const inKey=(m,root,steps)=>steps.includes((((Math.round(m)-root)%12)+12)%12);
const pitchable=it=>it.midi!=null&&it.cls!=='loop'&&(!DRUMS.includes((it.role||'').toLowerCase())||/808|bass|sub/i.test(it.name||''));
function rank(list,cls,root,steps){
 const sc=it=>(inKey(it.midi,root,steps)?2:0)+(it.from==='kit'?1:0)+(it.cls===cls?10:0);
 return list.filter(pitchable).sort((a,b)=>sc(b)-sc(a))}

/* ---------- smart pick ---------- */
function smart(){
 const A=OS_(),root=A.root(),steps=A.scaleSteps();K.items=items();
 const used=new Set();
 K.layers=LAYERDEF.map(d=>{const list=rank(K.items,d.id,root,steps);let i=list.findIndex(x=>x.cls===d.id&&!used.has(x.name));if(i<0)i=list.findIndex(x=>!used.has(x.name));if(i<0)i=0;if(list[i])used.add(list[i].name);
  return{id:d.id,name:d.name,col:d.col,on:!!list.length,shift:d.shift,zone:d.zone,vol:.85,triad:false,hold:false,list,i}});
 buildRack(bestBank());
 K.sig=sigNow();return summary()}
function bestBank(){const cnt=Array(8).fill(0);K.items.forEach(it=>{if(it.from==='kit'&&it.cls==='drum')cnt[it.bank]++});const cur=OS_().bank();let b=cnt.indexOf(Math.max(...cnt));if(cnt[cur]===cnt[b]&&cnt[cur]>0)b=cur;return b<0?0:b}
function drumBanks(){const s=new Set();K.items.forEach(it=>{if(it.from==='kit'&&(it.cls==='drum'||it.cls==='hit'))s.add(it.bank)});return[...s].sort()}
function buildRack(bank){
 K.rackBank=bank;const used=new Set(),R=[];
 const pads=K.items.filter(it=>it.from==='kit'&&it.bank===bank&&(it.cls==='drum'||it.cls==='hit'));
 const take=(it)=>{if(!it||used.has(it.name+'|'+(it.bank??'c')))return false;used.add(it.name+'|'+(it.bank??'c'));R.push(it);return true};
 for(const r of RACK_ORDER){if(R.length>=8)break;take(pads.find(p=>p.role===r&&!used.has(p.name+'|'+p.bank)))}
 for(const p of pads){if(R.length>=8)break;take(p)}
 for(const r of RACK_ORDER){if(R.length>=8)break;take(K.items.find(it=>it.cls==='drum'&&it.role===r&&!used.has(it.name+'|'+(it.bank??'c'))))}
 for(const it of K.items){if(R.length>=8)break;if(it.cls==='drum'||it.cls==='hit')take(it)}
 K.rack=R}
const sigNow=()=>{const A=OS_();return A.nSlices()+'|'+[0,1,2,3,4,5,6,7].map(b=>A.kit(b).filter(Boolean).length).join(',')};
function summary(){return{layers:K.layers.map(l=>({id:l.id,on:l.on,zone:l.zone,shift:l.shift,sound:l.list[l.i]?l.list[l.i].name:null,cls:l.list[l.i]?l.list[l.i].cls:null,pitched:l.list.every(x=>x.midi!=null)})),rack:K.rack.map(r=>({name:r.name,role:r.role,cls:r.cls,pitched:false})),rackBank:K.rackBank}}

/* ---------- play ---------- */
function zoneOk(l,idx,n){if(l.zone==='all')return true;const half=Math.floor(n/2);return l.zone==='low'?idx<half:idx>=half}
function triad(m,root,steps){const pc=(((m-root)%12)+12)%12,deg=steps.indexOf(pc);if(deg<0)return[m];const t=k=>{const d=deg+k,o=Math.floor(d/steps.length),st=steps[((d%steps.length)+steps.length)%steps.length];return m-pc+st+12*o};return[m,t(2),t(4)]}
function keyOn(id,el,vel){
 const A=OS_();if(!A.ready())return;if(K.ons.has(id))keyOff(id);
 const idx=+el.dataset.i,n=+el.parentNode.dataset.n,m=+el.dataset.m,hs=[],t0=performance.now(),root=A.root(),steps=A.scaleSteps();
 K.layers.forEach(l=>{if(!l.on||!zoneOk(l,idx,n))return;const s=l.list[l.i];if(!s)return;
  const ms=l.triad?triad(m,root,steps):[m];ms.forEach(mm=>{const h=A.noteOn(s.src,mm+l.shift,vel*l.vol,l.hold);if(h)hs.push(h)})});
 el.classList.add('on');K.ons.set(id,{hs,el});
 if(!K.measure.first)K.measure.first=performance.now()-t0}
function rackOn(id,el,vel){
 const A=OS_();if(!A.ready())return;if(K.ons.has(id))keyOff(id);
 const r=K.rack[+el.dataset.r];if(!r)return;const h=A.noteOn(r.src,A.midiOf(r.src)!=null?A.midiOf(r.src):60,vel,false);
 el.classList.add('on');K.ons.set(id,{hs:h?[h]:[],el,rack:true})}
function keyOff(id){const o=K.ons.get(id);if(!o)return;const A=OS_();o.hs.forEach(h=>A.noteOff(h));o.el.classList.remove('on');K.ons.delete(id)}
function allOff(){[...K.ons.keys()].forEach(keyOff)}

/* ---------- build UI ---------- */
function root(){return $('kpFull')}
function mount(){
 if(root())return;
 const d=document.createElement('div');d.id='kpFull';d.setAttribute('role','dialog');d.setAttribute('aria-label','Keys play');d.hidden=true;
 d.innerHTML='<div class="kpTop"><button class="kpb" id="kpExit" title="Back to the studio">✕ EXIT</button>'+
  '<div class="kpTr"><button class="kpb" id="kpPlay">▶ PLAY</button><button class="kpb" id="kpStop">■</button><button class="kpb rec" id="kpRec">● REC</button></div>'+
  '<div class="kpPats" id="kpPats"></div>'+
  '<div class="kpAct"><button class="kpb" id="kpNew" title="Go to the next empty pattern and add it to the song">+ NEW PART</button><button class="kpb" id="kpSong" title="Play the song from the start">▶ SONG</button><button class="kpb" id="kpUndo">↶</button></div></div>'+
  '<div class="kpChain" id="kpChain"></div>'+
  '<div class="kpStage"><div class="kpRack" id="kpRack"></div><div class="kpTools"><button class="kpb sm" id="kpOm">OCT −</button><span id="kpOct">C3</span><button class="kpb sm" id="kpOp">OCT +</button><button class="kpb sm on" id="kpLock">SCALE LOCK</button><button class="kpb sm" id="kpSmart" title="Re-pick every layer and the drum rack from what you loaded">✦ SMART PICK</button><button class="kpb sm" id="kpInst" title="Add built-in synth instruments to this bank">+ INSTRUMENTS</button><button class="kpb sm" id="kpDr">LAYERS ▾</button></div><div class="kpPiano" id="kpPiano"></div></div>'+
  '<div class="kpLayers" id="kpLayers"></div><div class="kpMsg" id="kpMsg"></div>';
 document.body.appendChild(d);wire()}
function msg(t){const m=$('kpMsg');if(m)m.textContent=t}
function renderPiano(){
 const A=OS_(),box=$('kpPiano');if(!box)return;const w=box.clientWidth||window.innerWidth;
 const whites=Math.max(8,Math.min(22,Math.floor(w/46)));const steps=A.scaleSteps(),root=A.root();
 let wi=0,hh='',bl='';let idx=0;const keys=[];
 for(let m=K.base;wi<whites;m++){const pc=((m%12)+12)%12,blk=[1,3,6,8,10].includes(pc);keys.push({m,pc,blk});if(!blk)wi++}
 const total=keys.length;
 keys.forEach((o,i)=>{const ins=inKey(o.m,root,steps),off=K.lock&&!ins;
  if(!o.blk){hh+='<button class="kw'+(ins?' ins':'')+(off?' off':'')+'" data-m="'+o.m+'" data-i="'+i+'" tabindex="-1"><span>'+(o.pc===0?nn(o.m):(ins&&o.pc===((root%12)+12)%12?NAMES[o.pc]:''))+'</span></button>';idx++}
  else bl+='<button class="kb'+(ins?' ins':'')+(off?' off':'')+'" data-m="'+o.m+'" data-i="'+i+'" tabindex="-1" style="left:calc('+((idx)/whites*100)+'% - var(--bw)/2)"></button>'});
 box.dataset.n=total;box.style.setProperty('--wn',whites);box.style.setProperty('--bw',(60/whites).toFixed(2)+'%');box.innerHTML=hh+bl;
 $('kpOct').textContent=nn(K.base)}
function renderRack(){
 const box=$('kpRack');
 box.innerHTML='<div class="kpRh"><b>DRUM RACK</b><span class="kpRs">one sound per key, never pitched</span><button class="kpb sm" data-r="bank-">◀</button><span>BANK '+'ABCDEFGH'[K.rackBank]+'</span><button class="kpb sm" data-r="bank+">▶</button></div><div class="kpRk">'+
  (K.rack.length?K.rack.map((r,i)=>'<button class="kr" data-r="'+i+'" data-role="'+esc(r.role||'perc')+'"><b>'+(ABBR[r.role]||'HIT')+'</b><small>'+esc((r.name||'').replace(/^CUT #\d+\s*/,'').slice(0,14))+'</small><kbd>'+(i+1)+'</kbd></button>').join(''):'<p class="kpEmpty">No drum sounds loaded. Build a kit or load a pack, then press SMART PICK.</p>')+'</div>'}
function renderLayers(){
 const box=$('kpLayers');
 box.innerHTML=K.layers.map((l,i)=>{const s=l.list[l.i];return'<div class="kl'+(l.on?'':' off')+'" data-l="'+i+'" style="--lc:'+l.col+'"><div class="klh"><button class="kpb sm tg'+(l.on?' on':'')+'" data-a="on">'+l.name+'</button><span class="kcls">'+(s?s.cls.toUpperCase():'—')+'</span></div>'+
  '<div class="klcd" title="'+esc(s?s.name:'')+'">'+esc(s?s.name:'NO PITCHED SOUND')+'</div>'+
  '<div class="klr"><button class="kpb sm" data-a="s-">◀</button><button class="kpb sm" data-a="s+">▶</button><button class="kpb sm" data-a="o-">−</button><span>'+(l.shift>0?'+':'')+l.shift/12+' oct</span><button class="kpb sm" data-a="o+">+</button></div>'+
  '<div class="klr"><input type="range" min="0" max="1" step=".01" value="'+l.vol+'" data-a="vol" aria-label="'+l.name+' volume"><button class="kpb sm" data-a="zone">'+l.zone.toUpperCase()+'</button><button class="kpb sm'+(l.triad?' on':'')+'" data-a="triad">TRIAD</button><button class="kpb sm'+(l.hold?' on':'')+'" data-a="hold">HOLD</button></div></div>'}).join('');
 $('kpLayers').classList.toggle('shut',!K.drawer);$('kpDr').textContent='LAYERS '+(K.drawer?'▾':'▴')}
function renderPats(){
 const A=OS_(),meta=A.pats(),cur=A.pat(),q=A.queued(),song=A.song();
 $('kpPats').innerHTML=meta.slice(0,8).map((p,i)=>'<button class="kpb pt'+(i===cur?' on':'')+(q===i?' q':'')+(song.pos>=0&&song.list[song.pos]===i?' play':'')+'" data-p="'+i+'">P'+(i+1)+(p.hits?'<i></i>':'')+'</button>').join('');
 $('kpChain').innerHTML='<span>SONG</span>'+(song.list.length?song.list.map((p,i)=>'<b class="'+(song.pos===i?'now':'')+'">'+(p+1)+'</b>').join('<em>→</em>'):'<small>empty: press + NEW PART after you record a pattern</small>')}
function renderTr(){
 const A=OS_();$('kpRec').classList.toggle('on',!!A.rec());$('kpPlay').classList.toggle('on',!!A.playing())}
const REPAINT=()=>{if(!K.open)return;renderPats();renderTr()};

/* ---------- wiring ---------- */
const ZROW='zsxdcvgbhnjm,l.;/',QROW='q2w3er5t6y7ui9o0p';
function wire(){
 const r=root();
 const vel=(el,y)=>{const b=el.getBoundingClientRect();return Math.max(.35,Math.min(1,.4+.6*(y-b.top)/b.height))};
 const P=new Map(),at=(x,y)=>{const o=document.elementFromPoint(x,y);return o&&o.closest('#kpPiano .kw,#kpPiano .kb,#kpRack .kr')};
 const on=(id,el,v)=>{if(el.classList.contains('kr'))rackOn(id,el,v);else if(!el.classList.contains('off'))keyOn(id,el,v)};
 r.addEventListener('pointerdown',e=>{const el=e.target.closest('#kpPiano .kw,#kpPiano .kb,#kpRack .kr');if(!el)return;e.preventDefault();P.set(e.pointerId,el);on('p'+e.pointerId,el,vel(el,e.clientY))});
 addEventListener('pointermove',e=>{if(!P.has(e.pointerId))return;const el=at(e.clientX,e.clientY),o=P.get(e.pointerId);if(el&&el!==o){keyOff('p'+e.pointerId);P.set(e.pointerId,el);on('p'+e.pointerId,el,vel(el,e.clientY))}});
 const up=e=>{if(!P.has(e.pointerId))return;keyOff('p'+e.pointerId);P.delete(e.pointerId)};addEventListener('pointerup',up);addEventListener('pointercancel',up);
 addEventListener('keydown',e=>{if(!K.open||e.repeat||e.metaKey||e.ctrlKey||e.altKey||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;const k=e.key.toLowerCase();
  if(k==='escape'){close();return}
  if(k===' '){e.preventDefault();$('kpPlay').click();return}
  const d=/^[1-8]$/.test(k)?+k-1:-1;if(d>=0){const el=document.querySelector('#kpRack .kr[data-r="'+d+'"]');if(el){e.preventDefault();rackOn('k'+k,el,.85)}return}
  let o=ZROW.indexOf(k),base=K.base;if(o<0){o=QROW.indexOf(k);base=K.base+12}if(o<0)return;e.preventDefault();
  const m=base+o,el=document.querySelector('#kpPiano [data-m="'+m+'"]');if(el&&!el.classList.contains('off'))keyOn('k'+k,el,.85)});
 addEventListener('keyup',e=>{if(K.ons.has('k'+e.key.toLowerCase()))keyOff('k'+e.key.toLowerCase())});
 r.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const A=OS_();
  if(b.id==='kpExit')return close();
  if(b.id==='kpPlay'){A.playing()?0:document.getElementById('psPlay').click();return setTimeout(REPAINT,50)}
  if(b.id==='kpStop'){document.getElementById('psStop').click();return setTimeout(REPAINT,50)}
  if(b.id==='kpRec'){document.getElementById('psRec').click();setTimeout(REPAINT,50);return msg(A.rec()?'Recording stopped.':'Recording: play the keys over the loop.')}
  if(b.id==='kpUndo'){A.undo();return REPAINT()}
  if(b.id==='kpOm'||b.id==='kpOp'){K.base=Math.max(24,Math.min(84,K.base+(b.id==='kpOp'?12:-12)));return renderPiano()}
  if(b.id==='kpLock'){K.lock=!K.lock;b.classList.toggle('on',K.lock);return renderPiano()}
  if(b.id==='kpInst'){if(window.BC16_inst)BC16_inst.open();return}
  if(b.id==='kpSmart'){const s=smart();renderAll();return msg('Picked: '+s.layers.filter(l=>l.on).map(l=>l.id.toUpperCase()+' '+l.sound).join(' · '))}
  if(b.id==='kpDr'){K.drawer=!K.drawer;try{localStorage.setItem('bc16:kp:drawer',K.drawer?'1':'0')}catch(x){}renderLayers();return renderPiano()}
  if(b.id==='kpNew')return newPart();
  if(b.id==='kpSong'){if(!A.playSong(0))msg('The song is empty. Record a pattern, then press + NEW PART.');return setTimeout(REPAINT,80)}
  if(b.dataset.p!=null){A.selPat(+b.dataset.p);return REPAINT()}
  const rr=b.dataset.r;if(rr==='bank-'||rr==='bank+'){const bs=drumBanks();if(!bs.length)return;let i=bs.indexOf(K.rackBank);i=(i+(rr==='bank+'?1:-1)+bs.length)%bs.length;buildRack(bs[i]);return renderRack()}
  const lc=b.closest('.kl');if(lc){const l=K.layers[+lc.dataset.l],a=b.dataset.a;
   if(a==='on')l.on=!l.on;else if(a==='s-'||a==='s+'){if(!l.list.length)return;l.i=(l.i+(a==='s+'?1:-1)+l.list.length)%l.list.length;A.hear(l.list[l.i].src)}
   else if(a==='o-'||a==='o+')l.shift=Math.max(-36,Math.min(36,l.shift+(a==='o+'?12:-12)));
   else if(a==='zone')l.zone=ZONES[(ZONES.indexOf(l.zone)+1)%3];else if(a==='triad')l.triad=!l.triad;else if(a==='hold')l.hold=!l.hold;
   renderLayers()}});
 r.addEventListener('input',e=>{const lc=e.target.closest('.kl');if(lc&&e.target.dataset.a==='vol')K.layers[+lc.dataset.l].vol=+e.target.value});
 addEventListener('resize',()=>{if(K.open)renderPiano()})}
function newPart(){
 const A=OS_(),meta=A.pats(),cur=A.pat();
 let song=A.song();if(!song.list.length&&meta[cur]&&meta[cur].hits)A.songAdd(cur);
 let t=-1;for(let k=1;k<=meta.length;k++){const j=(cur+k)%meta.length;if(!meta[j].hits){t=j;break}}
 if(t<0){msg('All 8 patterns are used. Clear one to start a new part.');return}
 A.selPat(t);if(!A.song().list.includes(t))A.songAdd(t);msg('Part '+(t+1)+' is ready. Play over it and press REC.');renderPats()}

/* ---------- open / close ---------- */
function renderAll(){renderRack();renderLayers();renderPiano();renderPats();renderTr()}
function open(){
 const A=OS_();if(!A||!A.ready()){return false}
 mount();try{K.drawer=localStorage.getItem('bc16:kp:drawer')!=='0'}catch(e){}
 if(innerHeight<520)K.drawer=false;
 const s=sigNow();if(!K.layers.length||s!==K.sig)smart();
 root().hidden=false;K.open=true;document.body.classList.add('kpOpen');renderAll();
 clearInterval(K.poll);K.poll=setInterval(REPAINT,250);
 msg('Pick a part, press REC, then play. Drums are on the rack, pitched sounds on the keys.');return true}
function close(){const r=root();allOff();if(r)r.hidden=true;K.open=false;document.body.classList.remove('kpOpen');clearInterval(K.poll)}

window.BC16_keys={open,close,isOpen:()=>K.open,smart,state:()=>({open:K.open,base:K.base,lock:K.lock,...summary()}),_classify:classify,_items:items,_layers:()=>K.layers,_rack:()=>K.rack};
})();
