/* BC-16 WORKSTATION (flagship shell, phase 3-4): one landscape screen with five regions.
   METER BRIDGE  project, bank, tempo, 4/4, bar.beat, play/rec LEDs, real master meters (L/R RMS + peak hold)
   PAD SURFACE   16 pads: tap = play + select, long-press = pad menu, double-tap = assign a sound, bank buttons A-H
   CONTROL BAY   follows the selected pad: ESSENTIAL / ADVANCED / INTELLIGENCE
   ENCODER       touch rotary: turn = change, press = next parameter, hold = reset, double-press = fine / coarse
   TRANSPORT     play, stop, record, undo, pattern chips
   Everything goes through DBC_OS (the engine API). No audio code lives here except reading the master meter. */
(function(){
'use strict';
const $=id=>document.getElementById(id),A=()=>window.DBC_OS;
const BL='ABCDEFGH',ORDER=[12,13,14,15,8,9,10,11,4,5,6,7,0,1,2,3];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const RC={kick:'#e03131',snare:'#4c6ef5',hat:'#f59f00',open:'#fab005',perc:'#ae3ec9',tone:'#ff6b3d',stab:'#9b6bff',loop:'#12b886',long:'#868e96',chain:'#29e3ff'};
const PAR={
 gain:{k:'gain',n:'LEVEL',u:'%',min:0,max:150,def:100,lvl:'ess'},tune:{k:'tune',n:'PITCH',u:' st',min:-24,max:24,def:0,lvl:'ess',sign:1},pan:{k:'pan',n:'PAN',u:'',min:-100,max:100,def:0,lvl:'ess',sign:1},
 att:{k:'att',n:'ATTACK',u:' ms',min:0,max:500,def:0,lvl:'adv'},rel:{k:'rel',n:'RELEASE',u:' ms',min:0,max:2000,def:0,lvl:'adv'},flt:{k:'flt',n:'FILTER',u:'',min:-100,max:100,def:0,lvl:'adv',flt:1},choke:{k:'choke',n:'CUT GROUP',u:'',min:0,max:8,def:0,lvl:'adv'}};
const LV={ess:['gain','tune','pan'],adv:['att','rel','flt','choke']};
const W={open:false,sel:null,lvl:'ess',par:'gain',fine:false,holds:new Map(),last:{j:-1,t:0},raf:0,poll:0,sig:'',ctx:null,m:{clip:0}};

/* ---------- build ---------- */
function mount(){if($('wsFull'))return;const d=document.createElement('div');d.id='wsFull';d.hidden=true;d.setAttribute('role','dialog');d.setAttribute('aria-label','Workstation');
 d.innerHTML=
 '<header class="wsBridge" id="wsBridge"><button class="wsb" id="wsExit" aria-label="Back to the studio">✕</button><button class="wsb" id="wsKits" title="Kit library">KITS</button><button class="wsb" id="wsMix" title="Mixer">MIX</button>'+
 '<div class="wsCell wsProj"><small>PROJECT</small><b id="wsProj">—</b></div><div class="wsCell"><small>BANK</small><b id="wsBank">A</b></div>'+
 '<div class="wsCell"><small>TEMPO</small><b id="wsBpm">—</b></div><div class="wsCell"><small>TIME</small><b>4/4</b></div><div class="wsCell"><small>BAR · BEAT</small><b id="wsClk">–</b></div>'+
 '<div class="wsCell wsLeds"><i id="wsLp" title="Playing">PLAY</i><i id="wsLr" title="Recording">REC</i></div>'+
 '<div class="wsMeter" aria-label="Master level"><canvas id="wsMt" width="320" height="44"></canvas><span id="wsDb">−∞</span><i id="wsClip" title="Clipped"></i></div>'+
 '<label class="wsMast"><small>MASTER</small><input id="wsMv" type="range" min="0" max="120" value="100" aria-label="Master volume"></label></header>'+
 '<main class="wsMain"><section class="wsPads" aria-label="Pad surface"><div class="wsGrid" id="wsGrid"></div><div class="wsBanks" id="wsBanks"></div><div class="wsKs" id="wsKs"><div class="wsKh"><b>KITS</b><span id="wsKm">Tap a kit, then a bank to load it onto the current bank.</span><button class="wsb" id="wsKrnd" title="Fill this bank with a random mix of sounds from all your kits">RANDOM KIT</button><button class="wsb" id="wsKsave">SAVE MY KIT</button></div><div class="wsKc" id="wsKc" role="listbox" aria-label="Kit carousel"></div></div></section>'+
 '<aside class="wsBay" aria-label="Control bay"><div class="wsTabs" id="wsTabs"><button data-l="ess">ESSENTIAL</button><button data-l="adv">ADVANCED</button><button data-l="int">INTELLIGENCE</button></div>'+
 '<div class="wsPadHd" id="wsPadHd"></div><div class="wsBayBody"><div class="wsParams" id="wsParams"></div><div class="wsEnc" id="wsEncBox"><svg id="wsEnc" viewBox="0 0 120 120" aria-label="Rotary encoder"><circle cx="60" cy="60" r="56" class="ro"/><circle cx="60" cy="60" r="44" class="ri"/><line id="wsNd" x1="60" y1="60" x2="60" y2="22"/></svg><div class="wsLcd" id="wsLcd"></div><small class="wsHint">Turn to change · press = next · hold = reset · double-press = fine</small></div></div></aside></main>'+
 '<footer class="wsTr"><button class="wsb" id="wsPlay">▶ PLAY</button><button class="wsb" id="wsStop">■ STOP</button><button class="wsb rec" id="wsRec">● REC</button><button class="wsb" id="wsUndo">↶ UNDO</button><div class="wsPats" id="wsPats"></div><span id="wsMsg" role="status"></span></footer>';
 document.body.appendChild(d);wire(d)}


/* ---------- kit carousel ---------- */
const K={sel:null,busy:false};
async function kits(){const el=$('wsKc');if(!el||!window.BC16_kits)return;let list=[];try{list=await BC16_kits.list()}catch(e){}
 if(!list.length){el.innerHTML='<div class="wsKe">No kits yet. Press KITS to add zips or folders; they are sorted and labeled automatically.</div>';return}
 if(!K.sel||!list.find(p=>p.name===K.sel))K.sel=list[0].name;
 el.innerHTML=list.map(p=>{const on=p.name===K.sel;return'<div class="wsKit'+(on?' on':'')+'" role="option" aria-selected="'+on+'" data-k="'+esc(p.name)+'"><button class="wsKb" data-pick="'+esc(p.name)+'"><b>'+esc(p.name.slice(0,22))+'</b><small>'+p.count+' sounds</small></button>'+
  (on?'<div class="wsKbk">'+p.banks.map((b,i)=>'<button data-load="'+i+'" title="Load onto the current bank">'+esc(String(b.label).replace(/^BANK /,'').slice(0,10))+'</button>').join('')+'<button data-all="1" title="Load every bank of this kit, starting at bank A">ALL</button></div>':'')+'</div>'}).join('')}
function kmsg(t){const m=$('wsKm');if(m)m.textContent=t;try{say(t)}catch(e){}}
async function kitClick(e){const b=e.target.closest('button');if(!b||K.busy)return;
 if(b.dataset.pick){K.sel=b.dataset.pick;kits();return}
 if(b.dataset.load!=null||b.dataset.all){K.busy=true;const a=A(),dest=a.bank();kmsg('Loading…');let n=0;try{n=b.dataset.all?await BC16_kits.loadAll(K.sel):await BC16_kits.loadInto(K.sel,+b.dataset.load,dest)}catch(x){}
  K.busy=false;kmsg(n?'Loaded '+n+' sounds. UNDO brings the old ones back.':'Nothing loaded.');W.sig='';renderGrid();return}}
async function kitRandom(){if(K.busy||!window.BC16_kits)return;K.busy=true;kmsg('Picking sounds…');let n=0;try{n=await BC16_kits.randomKit()}catch(e){}K.busy=false;kmsg(n?'Random kit: '+n+' sounds on this bank. Press again for another, UNDO to go back.':'No kits to pick from yet. Press KITS to add some.');W.sig='';renderGrid()}
async function kitSave(){if(K.busy)return;const dt=new Date(),nm='My Kit '+(dt.getMonth()+1)+'-'+dt.getDate()+' '+String(dt.getHours()).padStart(2,'0')+':'+String(dt.getMinutes()).padStart(2,'0');K.busy=true;const n=await BC16_kits.saveCustom(nm||'My Kit');K.busy=false;kmsg(n?'Saved '+n+' pads as a kit. It is in the carousel.':'No pads to save yet.');if(n)K.sel=String(nm||'My Kit').trim().slice(0,40);kits()}
/* ---------- pad surface ---------- */
function padSig(){const a=A(),b=a.bank();return b+'|'+a.kit(b).map(p=>p?p.name+p.role+p.col:'-').join(',')+'|'+(W.sel?W.sel.b+':'+W.sel.j:'')}
function renderGrid(){const a=A(),b=a.bank(),K=a.kit(b);
 $('wsGrid').innerHTML=ORDER.map(j=>{const p=K[j],c=p?(RC[p.role]||p.col||'#888'):'#3a3d44',sel=W.sel&&W.sel.b===b&&W.sel.j===j;
  return'<button class="wsPad'+(p?'':' empty')+(sel?' sel':'')+'" data-j="'+j+'" style="--pc:'+c+'" aria-label="Pad '+BL[b]+(j+1)+(p?': '+esc(p.name):': empty')+'"><b>'+(p?esc(String(p.name).slice(0,12)):'+')+'</b><small>'+(p?esc(p.role||p.mode||''):'EMPTY')+'</small><em>'+BL[b]+String(j+1).padStart(2,'0')+'</em></button>'}).join('');
 $('wsBanks').innerHTML=[0,1,2,3,4,5,6,7].map(i=>'<button data-bk="'+i+'" class="'+(i===b?'on':'')+'">'+BL[i]+'</button>').join('');
 $('wsBank').textContent=BL[b]}
function selPad(j){const a=A();W.sel={b:a.bank(),j};W.sig='';W.par=LV[W.lvl]?(LV[W.lvl].includes(W.par)?W.par:LV[W.lvl][0]):W.par;renderAll()}

/* ---------- control bay ---------- */
function fmt(P,v){if(P.flt)return v===0?'off':v<0?'LP '+(-v):'HP '+v;return(P.sign&&v>0?'+':'')+v+P.u}
function renderBay(){
 const a=A(),s=W.sel,p=s&&a.padGet(s.b,s.j);
 $('wsTabs').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.l===W.lvl));$('wsEncBox').hidden=(W.lvl==='int');
 const hd=$('wsPadHd'),box=$('wsParams');
 if(!s){hd.innerHTML='<b>No pad selected</b><small>Tap a pad. Its controls appear here.</small>';box.innerHTML='';lcd();return}
 if(!p){hd.innerHTML='<b>'+BL[s.b]+String(s.j+1).padStart(2,'0')+' · EMPTY</b><small>Double-tap this pad, or press ASSIGN, to choose a sound.</small>';box.innerHTML='<button class="wsBig" data-a="assign">ASSIGN A SOUND</button>';lcd();return}
 hd.innerHTML='<b style="color:'+(RC[p.role]||p.col||'#ddd')+'">'+BL[s.b]+String(s.j+1).padStart(2,'0')+' · '+esc(p.name)+'</b><small>'+esc(p.role||'pad')+' · '+esc(p.mode||'one')+(p.lay?' · '+p.lay+' layer'+(p.lay>1?'s':''):'')+'</small>';
 if(W.lvl==='int'){box.innerHTML=intel(p,s);lcd();return}
 let h=LV[W.lvl].map(k=>{const P=PAR[k];return'<button class="wsPar'+(W.par===k?' on':'')+'" data-p="'+k+'"><small>'+P.n+'</small><b>'+fmt(P,p[k])+'</b></button>'}).join('');
 if(W.lvl==='ess')h+='<button class="wsPar tgl" data-a="mode"><small>MODE</small><b>'+esc(({one:'ONE-SHOT',gate:'GATE',loop:'LOOP HELD',latch:'LOOP TOGGLE',cue:'HOT CUE'})[p.mode]||'ONE-SHOT')+'</b></button>';
 else h+='<button class="wsPar tgl'+(p.rev?' on':'')+'" data-a="rev"><small>REVERSE</small><b>'+(p.rev?'ON':'OFF')+'</b></button><button class="wsPar tgl'+(p.mono?' on':'')+'" data-a="mono"><small>MONO</small><b>'+(p.mono?'ON':'OFF')+'</b></button>';
 box.innerHTML=h;lcd()}
function intel(p,s){const a=A(),out=[];
 out.push('<div class="wsI"><small>WHAT IT IS</small><b>'+esc(p.role?p.role.toUpperCase():'UNSORTED')+'</b><span>'+(p.role?'Role comes from the sound\'s name, pitch and the folder it was imported from.':'No role set. Pick one in the old editor, or re-import the kit.')+'</span></div>');
 if(p.midi!=null){const steps=a.scaleSteps(),root=a.root(),pit=Math.round(p.midi+p.tune),pc=(((pit-root)%12)+12)%12;
  if(steps.includes(pc))out.push('<div class="wsI ok"><small>KEY</small><b>IN KEY</b><span>This pitch fits the song\'s key.</span></div>');
  else{let fix=0;for(let t=1;t<=6;t++){if(steps.includes((((pit+t-root)%12)+12)%12)){fix=t;break}if(steps.includes((((pit-t-root)%12)+12)%12)){fix=-t;break}}
   out.push('<div class="wsI warn"><small>KEY</small><b>OUTSIDE THE KEY</b><span>Nearest fit: tune '+(fix>0?'+':'')+fix+'.</span><button class="wsMini" data-a="fix" data-v="'+(p.tune+fix)+'">TUNE '+(fix>0?'+':'')+fix+'</button></div>')}}
 const dups=[];for(let b=0;b<8;b++){const K=a.kit(b);K.forEach((q,j)=>{if(q&&!(b===s.b&&j===s.j)){const g=a.padGet(b,j);if(g&&g.src===p.src&&g.seg===p.seg)dups.push(BL[b]+String(j+1).padStart(2,'0'))}})}
 out.push(dups.length?'<div class="wsI warn"><small>DUPLICATE</small><b>SAME SOUND ON '+dups.slice(0,4).join(', ')+'</b><span>Free the pad for something new.</span><button class="wsMini" data-a="clear">CLEAR THIS PAD</button></div>':'<div class="wsI ok"><small>DUPLICATE</small><b>UNIQUE</b><span>No other pad plays this same cut.</span></div>');
 const K=a.kit(s.b),empty=K.filter(x=>!x).length;
 out.push('<div class="wsI"><small>FILL</small><b>'+empty+' EMPTY PAD'+(empty===1?'':'S')+' IN BANK '+BL[s.b]+'</b><button class="wsMini" data-a="fill">FILL NEXT EMPTY</button></div>');
 return out.join('')}
function lcd(){const l=$('wsLcd'),a=A(),s=W.sel,p=s&&a.padGet(s.b,s.j);if(!p||W.lvl==='int'){l.innerHTML='<span>—</span>';needle(0);return}
 const P=PAR[W.par]&&LV[W.lvl].includes(W.par)?PAR[W.par]:PAR[LV[W.lvl][0]];W.par=P.k;const v=p[P.k];
 l.innerHTML='<b>'+P.n+'</b><strong>'+fmt(P,v)+'</strong><small>range '+P.min+' to '+P.max+' · '+(W.fine?'FINE':'COARSE')+'</small>';needle((v-P.min)/(P.max-P.min))}
function needle(t){const n=$('wsNd');if(!n)return;const ang=(-135+270*Math.max(0,Math.min(1,t)))*Math.PI/180;n.setAttribute('x2',60+38*Math.sin(ang));n.setAttribute('y2',60-38*Math.cos(ang))}
function setVal(v,begin){const s=W.sel;if(!s)return;const P=PAR[W.par];v=Math.max(P.min,Math.min(P.max,P.k==='choke'||P.k==='tune'||P.k==='att'||P.k==='rel'||P.k==='flt'||P.k==='pan'||P.k==='gain'?Math.round(v):v));A().padParam(s.b,s.j,P.k,v,begin);renderBay()}

/* ---------- encoder ---------- */
function encoder(){const el=$('wsEnc'),st={on:false,ang:0,acc:0,t:0,moved:false,tm:0,tap:0,tapT:0,begun:false};
 const angle=e=>{const r=el.getBoundingClientRect();return Math.atan2(e.clientY-(r.top+r.height/2),e.clientX-(r.left+r.width/2))};
 el.addEventListener('pointerdown',e=>{if(!W.sel||W.lvl==='int')return;e.preventDefault();el.setPointerCapture(e.pointerId);st.on=true;st.ang=angle(e);st.acc=0;st.t=performance.now();st.moved=false;st.begun=false;st.hold=false;
  clearTimeout(st.tm);st.tm=setTimeout(()=>{if(st.on&&!st.moved){st.hold=true;const P=PAR[W.par];setVal(P.def,true);W.m.msg=P.n+' reset';say(P.n+' reset to '+fmt(P,P.def)+'.')}},550)});
 el.addEventListener('pointermove',e=>{if(!st.on)return;let d=angle(e)-st.ang;if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI;st.ang=angle(e);st.acc+=Math.abs(d);if(st.acc>.12){st.moved=true;clearTimeout(st.tm)}
  if(!st.moved||st.hold)return;const a=A(),s=W.sel,p=a.padGet(s.b,s.j),P=PAR[W.par];if(!p)return;const per=(P.max-P.min)*(W.fine?.04:.5);W.carry=(W.carry||0)+d/(2*Math.PI)*per;
  const step=Math.trunc(W.carry);if(step){W.carry-=step;setVal(p[P.k]+step,!st.begun);st.begun=true}});
 const up=e=>{if(!st.on)return;st.on=false;clearTimeout(st.tm);W.carry=0;if(st.moved||st.hold)return;
  const now=performance.now();if(now-st.tapT<340){clearTimeout(st.tap);st.tapT=0;W.fine=!W.fine;say('Encoder: '+(W.fine?'FINE':'COARSE')+'.');lcd()}
  else{st.tapT=now;st.tap=setTimeout(()=>{st.tapT=0;nextPar()},340)}};
 el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
 el.addEventListener('wheel',e=>{if(!W.sel||W.lvl==='int')return;e.preventDefault();const a=A(),s=W.sel,p=a.padGet(s.b,s.j),P=PAR[W.par];if(!p)return;const per=(P.max-P.min)*(W.fine?.01:.05);setVal(p[P.k]+(e.deltaY<0?1:-1)*Math.max(1,Math.round(per)),true)},{passive:false});
 el.tabIndex=0;el.addEventListener('keydown',e=>{if(!W.sel)return;if(e.key==='ArrowUp'||e.key==='ArrowRight'||e.key==='ArrowDown'||e.key==='ArrowLeft'){e.preventDefault();const p=A().padGet(W.sel.b,W.sel.j),P=PAR[W.par],d=(e.key==='ArrowUp'||e.key==='ArrowRight')?1:-1;setVal(p[P.k]+d*(W.fine?1:Math.max(1,Math.round((P.max-P.min)/20))),true)}else if(e.key==='Enter')nextPar()})}
function nextPar(){const L=LV[W.lvl];if(!L)return;W.par=L[(L.indexOf(W.par)+1)%L.length];renderBay();say('Encoder now controls '+PAR[W.par].n+'.')}

/* ---------- transport + messages ---------- */
function say(t){const m=$('wsMsg');if(m)m.textContent=t}
function renderPats(){const a=A(),meta=a.pats(),cur=a.pat(),q=a.queued();$('wsPats').innerHTML=meta.slice(0,8).map((p,i)=>'<button class="wsb pt'+(i===cur?' on':'')+(q===i?' q':'')+'" data-pt="'+i+'">P'+(i+1)+(p.hits?'<i></i>':'')+'</button>').join('')}
function renderTr(){const a=A();$('wsPlay').classList.toggle('on',!!a.playing());$('wsRec').classList.toggle('on',!!a.rec());$('wsLp').classList.toggle('on',!!a.playing());$('wsLr').classList.toggle('on',!!a.rec());
 const c=a.clock();$('wsClk').textContent=c?c.bar+'.'+c.beat:'–';$('wsBpm').textContent=Math.round(a.tempo())+' BPM';$('wsProj').textContent=String(a.projectName()).slice(0,28)}

/* ---------- meter ---------- */
function db(x){return x>1e-5?20*Math.log10(x):-99}
function drawMeter(){if(!W.open)return;W.raf=requestAnimationFrame(drawMeter);const a=A(),c=$('wsMt');if(!c)return;const m=a.meter(),g=c.getContext('2d'),w=c.width,h=c.height;g.clearRect(0,0,w,h);
 const bar=(y,rms,pk)=>{const f=v=>Math.max(0,Math.min(1,(db(v)+60)/60));g.fillStyle='#0b0c0e';g.fillRect(0,y,w,16);const x=f(rms)*w,grd=g.createLinearGradient(0,0,w,0);grd.addColorStop(0,'#12b886');grd.addColorStop(.75,'#f5c542');grd.addColorStop(1,'#e8213a');g.fillStyle=grd;g.fillRect(0,y,x,16);if(pk>1e-4){g.fillStyle='#fff';g.fillRect(Math.min(w-2,f(pk)*w),y,2,16)}};
 bar(4,m.l,m.hl||0);bar(24,m.r,m.hr||0);const pk=Math.max(m.pl||0,m.pr||0);$('wsDb').textContent=pk>1e-5?db(Math.max(m.hl||0,m.hr||0)).toFixed(1)+' dB':'−∞';
 if(pk>=.99)W.m.clip=performance.now();$('wsClip').classList.toggle('on',performance.now()-W.m.clip<1500);W.m.last={l:m.l,r:m.r,pl:m.pl,pr:m.pr}}

/* ---------- pad gestures ---------- */
function ctxMenu(j,x,y){closeCtx();const a=A(),b=a.bank(),p=a.padGet(b,j),d=document.createElement('div');d.className='wsCtx';d.id='wsCtx';
 d.innerHTML=p?'<button data-c="edit">EDIT (ADVANCED)</button><button data-c="rev">'+(p.rev?'UNREVERSE':'REVERSE')+'</button><button data-c="assign">REPLACE SOUND</button><button data-c="clear">CLEAR PAD</button><button data-c="x">CLOSE</button>':'<button data-c="assign">ASSIGN A SOUND</button><button data-c="x">CLOSE</button>';
 d.dataset.j=j;$('wsFull').appendChild(d);const r=$('wsFull').getBoundingClientRect();d.style.left=Math.max(6,Math.min(r.width-190,x-r.left-90))+'px';d.style.top=Math.max(6,Math.min(r.height-220,y-r.top-20))+'px';W.ctx=d}
function closeCtx(){const d=$('wsCtx');if(d)d.remove();W.ctx=null}
function padGestures(){const g=$('wsGrid');
 g.addEventListener('pointerdown',e=>{const el=e.target.closest('.wsPad');if(!el)return;e.preventDefault();closeCtx();const a=A(),j=+el.dataset.j,b=a.bank(),now=performance.now();
  const dbl=W.last.j===j&&now-W.last.t<320;W.last={j,t:now};selPad(j);
  const h=(a.padGet(b,j)||(a.lv&&a.lv()))?a.padHit(b,j,Math.max(.4,Math.min(1,.45+.55*(e.clientY-el.getBoundingClientRect().top)/el.getBoundingClientRect().height))):null;
  const rec={h,el:g.querySelector('[data-j="'+j+'"]'),x:e.clientX,y:e.clientY,moved:false};W.holds.set(e.pointerId,rec);
  const eln=g.querySelector('[data-j="'+j+'"]');if(eln)eln.classList.add('hit');
  if(dbl){a.padRelease(h);W.holds.delete(e.pointerId);W.last={j:-1,t:0};assign(b,j);return}
  rec.tm=setTimeout(()=>{if(W.holds.has(e.pointerId)&&!rec.moved){rec.long=true;ctxMenu(j,e.clientX,e.clientY)}},560)});
 addEventListener('pointermove',e=>{const r=W.holds.get(e.pointerId);if(r&&Math.hypot(e.clientX-r.x,e.clientY-r.y)>12)r.moved=true});
 const up=e=>{const r=W.holds.get(e.pointerId);if(!r)return;clearTimeout(r.tm);A().padRelease(r.h);W.holds.delete(e.pointerId);const el=$('wsGrid').querySelector('.hit');$('wsGrid').querySelectorAll('.hit').forEach(x=>x.classList.remove('hit'))};
 addEventListener('pointerup',up);addEventListener('pointercancel',up)}
function assign(b,j){if(!window.BC16_pack){say('The Pack Bar is not loaded.');return}closeCtx();BC16_pack.assign(b,j);say('Pick a sound in the Pack Bar for '+BL[b]+String(j+1).padStart(2,'0')+'.')}

/* ---------- wiring ---------- */
function wire(d){
 d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b){if(W.ctx&&!e.target.closest('#wsCtx'))closeCtx();return}if(b.closest('#mpcBay,#mpcPerf,#mpcKeys')&&!b.closest('#wsKs'))return;const a=A();
  if(b.id==='wsKsave')return kitSave();if(b.id==='wsKrnd')return kitRandom();if(b.closest('#wsKc'))return kitClick(e);
  if(b.id==='wsExit')return close();
  if(b.id==='wsKits'){if(window.BC16_kits)BC16_kits.open();return}
  if(b.id==='wsPlay'){if(!a.playing())document.getElementById('psPlay').click();return setTimeout(renderTr,60)}
  if(b.id==='wsStop'){document.getElementById('psStop').click();return setTimeout(renderTr,60)}
  if(b.id==='wsRec'){document.getElementById('psRec').click();return setTimeout(renderTr,60)}
  if(b.id==='wsUndo'){a.undo();W.sig='';return renderAll()}
  if(b.dataset.pt!=null){a.selPat(+b.dataset.pt);return renderPats()}
  if(b.dataset.bk!=null){a.setBankTo(+b.dataset.bk);W.sel=null;W.sig='';return renderAll()}
  if(b.dataset.l){W.lvl=b.dataset.l;if(LV[W.lvl]&&!LV[W.lvl].includes(W.par))W.par=LV[W.lvl][0];return renderBay()}
  if(b.dataset.p){W.par=b.dataset.p;return renderBay()}
  const s=W.sel,act=b.dataset.a,c=b.dataset.c;
  if(c){const j=+($('wsCtx')&&$('wsCtx').dataset.j);const bk=a.bank();closeCtx();if(c==='edit'){selPad(j);W.lvl='adv';W.par='att';renderBay()}else if(c==='rev'){a.padParam(bk,j,'rev',!a.padGet(bk,j).rev,true);renderAll()}else if(c==='assign')assign(bk,j);else if(c==='clear'){const r=a.padOp('clear',null,{b:bk,j});say(r.msg);W.sig='';renderAll()}return}
  if(!s)return;
  if(act==='assign')return assign(s.b,s.j);
  if(act==='mode'){const M=['one','gate','loop','latch','cue'],p=a.padGet(s.b,s.j);a.padParam(s.b,s.j,'mode',M[(M.indexOf(p.mode||'one')+1)%M.length],true);return renderBay()}
  if(act==='rev'||act==='mono'){const p=a.padGet(s.b,s.j);a.padParam(s.b,s.j,act,!p[act],true);return renderBay()}
  if(act==='fix'){a.padParam(s.b,s.j,'tune',+b.dataset.v,true);return renderBay()}
  if(act==='clear'){const r=a.padOp('clear',null,{b:s.b,j:s.j});say(r.msg);W.sig='';return renderAll()}
  if(act==='fill'){const K=a.kit(s.b),j=K.findIndex(x=>!x);if(j<0)return say('Bank '+BL[s.b]+' is full.');selPad(j);assign(s.b,j)}});
 $('wsMv').addEventListener('input',e=>{if(window.DBC_HW&&DBC_HW.master)DBC_HW.master(+e.target.value)});
 padGestures();encoder();
 addEventListener('keydown',e=>{if(!W.open)return;if(e.key==='Escape'){if(W.ctx)closeCtx();else close()}})}
function renderAll(){renderGrid();renderBay();renderPats();renderTr()}
function open(force){const a=A();if(!a||(!a.ready()&&!force))return false;mount();W.open=true;$('wsFull').hidden=false;document.body.classList.add('wsOpen');W.sig='';W.sel=null;renderAll();kits();
 const m=document.getElementById('masterVol')||null;cancelAnimationFrame(W.raf);drawMeter();clearInterval(W.poll);W.poll=setInterval(()=>{if(!W.open)return;renderTr();renderPats();const s=padSig();if(s!==W.sig){W.sig=s;renderGrid();renderBay()}},250);
 say('Tap a pad to play and select it. Hold for the pad menu. Double-tap to assign a sound.');return true}
function close(){const d=$('wsFull');W.holds.forEach(r=>{try{A().padRelease(r.h)}catch(e){}});W.holds.clear();closeCtx();if(d)d.hidden=true;W.open=false;document.body.classList.remove('wsOpen');cancelAnimationFrame(W.raf);clearInterval(W.poll)}
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#hwWs')){if(!open()){const m=document.getElementById('msg');}}});
window.BC16_ws={select:j=>{if(W.open)selPad(j)},refresh:()=>{W.sig='';if(W.open)renderAll()},open,close,isOpen:()=>W.open,kitsRefresh:kits,state:()=>({lvl:W.lvl,par:W.par,fine:W.fine,sel:W.sel&&{...W.sel},meter:W.m.last||null})};
})();
