/* BC-16 PACK BAR: find a sound and put it on a pad without leaving the drum machine.
   Cartridges: FAVORITES, CUTS (this song's slices), KIT PADS (what is on the pads now), MY KITS (saved on this device, any project), TAKES (your saved recordings).
   Tap a sound to hear it. Choose a destination pad (tap it) and press PUT ON PAD, or press PUT ON PAD first and tap the pad.
   AUTO-NEXT moves the destination to the next empty pad. Nothing here needs a drag. */
(()=>{
"use strict";
const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const API=()=>window.DBC_OS,BL='ABCDEFGH';
const NN=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'],nname=m=>m==null?'':NN[((Math.round(m)%12)+12)%12]+(Math.floor(Math.round(m)/12)-1);
const ROLES=[['all','ALL'],['kick','KICK'],['snare','SNARE'],['hat','HAT'],['bass','808 / BASS'],['tone','TONE'],['perc','PERC'],['loop','LOOP']];
const CARTS=[['fav','FAVORITES'],['cuts','CUTS'],['pads','KIT PADS'],['kits','MY KITS'],['takes','TAKES']];
const PK={open:false,min:false,cart:'cuts',role:'all',q:'',sel:null,dest:null,armed:false,auto:true,kit:null,items:[],busy:false,fav:new Set()};
try{JSON.parse(localStorage.getItem('bc16:pack:fav')||'[]').forEach(x=>PK.fav.add(x))}catch(e){}
const saveFav=()=>{try{localStorage.setItem('bc16:pack:fav',JSON.stringify([...PK.fav]))}catch(e){}};
const normRole=r=>{r=(r||'').toLowerCase();if(r==='open')return'hat';if(r==='stab')return'tone';if(['chain','group','long','cue'].includes(r))return'loop';return r};
const isBass=(name,role,midi)=>/808|bass|sub/i.test(name||'')||(role==='tone'&&midi!=null&&midi<52);
/* ---------- global My Kits (IndexedDB, sounds stored as audio so any project can use them) ---------- */
let DB=null;const idb=()=>DB||(DB=new Promise((res,rej)=>{try{const r=indexedDB.open('bc16packs',1);r.onupgradeneeded=()=>r.result.createObjectStore('k',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}}));
const MEMK=[];
async function kTx(m,fn){const d=await idb();return new Promise((res,rej)=>{const t=d.transaction('k',m),s=t.objectStore('k');let o;const r=fn(s);if(r)r.onsuccess=()=>{o=r.result};t.oncomplete=()=>res(o);t.onerror=()=>rej(t.error)})}
async function kitList(){let a=[];try{a=await kTx('readonly',s=>s.getAll())||[]}catch(e){}return a.concat(MEMK).sort((x,y)=>y.at-x.at)}
async function kitPut(k){try{await kTx('readwrite',s=>s.put(k))}catch(e){MEMK.push(k)}}
async function kitDel(id){try{await kTx('readwrite',s=>s.delete(id))}catch(e){}const i=MEMK.findIndex(x=>x.id===id);if(i>=0)MEMK.splice(i,1)}
function resample(chs,from,to){if(!from||from===to)return chs;const r=to/from;return chs.map(d=>{const n=Math.max(1,Math.round(d.length*r)),o=new Float32Array(n);for(let i=0;i<n;i++){const x=i/r,a=Math.floor(x),f=x-a;o[i]=(d[a]||0)*(1-f)+(d[Math.min(d.length-1,a+1)]||0)*f}return o})}
/* ---------- item lists ---------- */
function role4(it){return it.role}
async function build(){
 const A=API();if(!A||!A.ready||!A.ready()){PK.items=[];return}
 const main=A.mainSrc?A.mainSrc():'song',cuts=[],pads=[];
 const n=A.nSlices?A.nSlices():0;
 for(let i=0;i<n;i++){const s=A.slice(i);if(!s)continue;const r=normRole(s.kind),role=isBass(s.name,r,s.midi)&&r==='tone'?'bass':r;
  cuts.push({id:'cut:'+main+':'+i,cart:'cuts',name:s.name,role,key:s.midi!=null?nname(s.midi):'',dur:s.dur,ci:i,col:s.col})}
 for(let b=0;b<8;b++){const K=A.kit(b);K.forEach((p,j)=>{if(!p)return;const r=normRole(p.role),role=isBass(p.name,r,p.midi)&&(r==='tone'||r==='')?'bass':r;pads.push({id:'pad:'+main+':'+b+':'+j,cart:'pads',name:p.name,role,key:p.midi!=null?nname(p.midi):'',sub:BL[b]+String(j+1).padStart(2,'0'),pb:b,pj:j,col:p.col})})}
 let kits=[],takes=[];
 const KL=await kitList();KL.forEach(k=>{if(PK.kit&&k.id!==PK.kit&&PK.cart==='kits')return;k.pads.forEach(q=>kits.push({id:'gk:'+k.id+':'+q.j,cart:'kits',name:q.name,role:isBass(q.name,normRole(q.role),q.midi)&&['tone',''].includes(normRole(q.role))?'bass':normRole(q.role),key:q.midi!=null?nname(q.midi):'',sub:k.name,kid:k.id,kj:q.j,q,col:q.col,dur:q.chs&&q.chs[0]?q.chs[0].length/(q.sr||44100):0}))});
 if(window.BC16_lib){try{(await BC16_lib.list()).filter(x=>x.kind==='take'||x.kind==='print').forEach(x=>takes.push({id:'take:'+x.id,cart:'takes',name:x.name.replace(/\.(wav|mp3)$/i,''),role:'',key:'',sub:x.meta&&x.meta.note||'',tid:x.id,blob:x.blob}))}catch(e){}}
 const all=[...cuts,...pads,...kits,...takes];PK.all=all;
 PK.items=PK.cart==='fav'?all.filter(x=>PK.fav.has(x.id)):all.filter(x=>x.cart===PK.cart)}
/* ---------- ranking and filtering ---------- */
function wantRole(){const d=PK.dest;if(!d)return'';const p=API().pad&&API().pad(d.b,d.j);if(!p)return'';const r=normRole(p.role);if(isBass(p.name,r,p.midi))return'bass';return['kick','snare','hat','tone','perc','loop'].includes(r)?r:''}
function shown(){let L=PK.items.slice();if(PK.role!=='all')L=L.filter(x=>x.role===PK.role);
 const q=PK.q.trim().toLowerCase();if(q)L=L.filter(x=>(x.name+' '+x.role+' '+x.key+' '+(x.sub||'')).toLowerCase().includes(q));
 const w=wantRole();if(w){const hit=L.filter(x=>x.role===w),rest=L.filter(x=>x.role!==w);L=hit.concat(rest);PK.ranked=w;PK.nRanked=hit.length}else{PK.ranked='';PK.nRanked=0}return L}
/* ---------- audio for audition / put ---------- */
let CTX=null;
async function audioOf(it){
 if(it.audio)return it.audio;
 if(it.cart==='kits'||it.kid){const q=it.q,to=API().rate();return it.audio={name:q.name,role:q.role,col:q.col,mode:q.mode,choke:q.choke,midi:q.midi,chs:resample(q.chs,q.sr,to),sr:to}}
 if(it.cart==='takes'){const ab=await it.blob.arrayBuffer();CTX=CTX||new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,1,44100);const buf=await new Promise((res,rej)=>CTX.decodeAudioData(ab,res,rej));
  let chs=[];for(let c=0;c<Math.min(2,buf.numberOfChannels);c++)chs.push(buf.getChannelData(c).slice(0,Math.min(buf.length,Math.round(buf.sampleRate*60))));const to=API().rate();return it.audio={name:it.name.slice(0,28),role:'',chs:resample(chs,buf.sampleRate,to),sr:to,why:'Picked from your saved recordings'}}
 return null}
async function hear(it){const A=API();
 if(it.cart==='cuts'||it.ci!=null&&it.cart!=='fav'){A.hear({k:'slice',ci:it.ci});return}
 if(it.pb!=null){A.hear({b:it.pb,j:it.pj});return}
 try{const a=await audioOf(it);if(a)A.hearAudio(a)}catch(e){say('Could not play that one.')}}
async function putIt(it,d){const A=API();let ok=false;
 if(it.ci!=null)ok=A.put(it.ci,d.b,d.j,{role:it.role==='bass'?'tone':it.role||undefined,why:'Picked from the Pack Bar (cut '+(it.ci+1)+')'});
 else if(it.pb!=null)ok=A.putPad(it.pb,it.pj,d.b,d.j);
 else{try{const a=await audioOf(it);ok=a?A.putAudio(a,d.b,d.j):false}catch(e){ok=false}}
 return ok}
function nextEmpty(d){const A=API(),K=A.kit(d.b);for(let k=1;k<=16;k++){const j=(d.j+k)%16;if(!K[j])return{b:d.b,j}}return null}
const lbl=d=>BL[d.b]+String(d.j+1).padStart(2,'0');
/* ---------- UI ---------- */
function say(t){const e=$('pkMsg');if(e)e.textContent=t||'';if(window.OS&&OS.say&&t&&false)OS.say(t)}
function setDest(d,quiet){PK.dest=d?{b:d.b,j:d.j}:null;API().packDest(PK.dest);head();if(!quiet)list()}
function head(){const e=$('pkDest');if(!e)return;e.textContent=PK.dest?'DESTINATION '+lbl(PK.dest):'NO DESTINATION YET';
 const put=$('pkPut');if(put){put.disabled=!PK.sel;put.textContent=PK.armed?'TAP A PAD…':'PUT ON PAD'}
 const au=$('pkAuto');if(au)au.classList.toggle('on',PK.auto);const bx=$('pkBox');if(bx)bx.classList.toggle('min',PK.min)}
async function render(){if(!PK.open)return;await build();chrome();list()}
function chrome(){const bx=$('pkBox');if(!bx)return;
 bx.querySelector('.pkCarts').innerHTML=CARTS.map(([k,l])=>'<button data-c="'+k+'" class="'+(PK.cart===k?'on':'')+'">'+l+'</button>').join('');
 bx.querySelector('.pkRoles').innerHTML=ROLES.map(([k,l])=>'<button data-r="'+k+'" class="'+(PK.role===k?'on':'')+'">'+l+'</button>').join('');
 const kb=$('pkKits');kb.hidden=PK.cart!=='kits';if(PK.cart==='kits')kitBar();head()}
async function kitBar(){const L=await kitList(),kb=$('pkKits');
 kb.innerHTML='<div class="pkKrow">'+(L.length?L.map(k=>'<button data-k="'+esc(k.id)+'" class="'+(PK.kit===k.id?'on':'')+'">'+esc(k.name)+' <small>'+k.pads.length+'</small></button>').join(''):'<span class="pkNone">No saved kits yet. Fill a bank, then press SAVE BANK AS KIT.</span>')+'</div>'+
  (PK.kit&&L.find(k=>k.id===PK.kit)?'<div class="pkKact"><button data-a="load">LOAD KIT TO BANK '+BL[API().curBank()]+'</button><button data-a="del">DELETE KIT</button></div>':'')}
function list(){const box=$('pkList');if(!box)return;const L=shown();PK.shown=L;
 let h='';if(PK.ranked&&PK.nRanked)h+='<p class="pkRank">'+PK.ranked.toUpperCase()+' sounds first, for the pad you chose.</p>';
 if(!L.length){const A=API();h+='<p class="pkEmpty">'+(!A||!A.ready()?'Load a song first. Its cuts and your kit pads show up here.':PK.cart==='fav'?'No favorites yet. Tap the star on any sound.':PK.cart==='kits'?'Your saved kits show up here and work in any project.':PK.cart==='takes'?'Your recordings show up here after you save one.':'Nothing matches. Clear the search or pick ALL.')+'</p>'}
 else h+=L.slice(0,400).map(x=>'<div class="pkRow'+(PK.sel&&PK.sel.id===x.id?' sel':'')+'" data-id="'+esc(x.id)+'"><button class="pkMain" data-id="'+esc(x.id)+'" type="button"><i style="background:'+esc(x.col||'#7d8b98')+'"></i><span><b>'+esc(x.name)+'</b><small>'+[x.role&&x.role.toUpperCase(),x.key,x.sub,x.dur?x.dur.toFixed(2)+' s':''].filter(Boolean).join(' · ')+'</small></span></button><button class="pkStar'+(PK.fav.has(x.id)?' on':'')+'" data-star="'+esc(x.id)+'" type="button" aria-label="Favorite">'+(PK.fav.has(x.id)?'★':'☆')+'</button></div>').join('')+(L.length>400?'<p class="pkEmpty">Showing the first 400. Search to narrow it down.</p>':'');
 box.innerHTML=h}
function find(id){return (PK.all||[]).find(x=>x.id===id)}
async function doPut(){
 if(!PK.sel){say('Tap a sound first.');return}
 if(!PK.dest){PK.armed=true;PK.min=true;head();say('Tap the pad where '+PK.sel.name+' should go.');return}
 await commit(PK.dest)}
async function commit(d){const it=PK.sel;if(!it)return;const had=API().pad(d.b,d.j);const ok=await putIt(it,d);
 if(!ok){say('Could not put '+it.name+' on '+lbl(d)+'.');return}
 PK.armed=false;PK.min=false;const m=it.name+' is on '+lbl(d)+(had?' (replaced '+had.name+'). UNDO brings it back.':'.');
 if(PK.auto){const n=nextEmpty(d);if(n){PK.dest=n;API().packDest(n);say(m+' Next: '+lbl(n)+'.')}else{say(m+' No more empty pads in this bank.')}}else say(m);
 head();chrome();render()}
function onPad(b,j){ // called for every pad tap while the Pack Bar is open
 if(PK.armed&&PK.sel){setDest({b,j},true);commit({b,j});return true}
 setDest({b,j});return false}
function open(){if(PK.open){close();return}
 if(window.DBC_OS&&DBC_OS.custOff)try{DBC_OS.custOff()}catch(e){}
 try{if(typeof goPage==='function'&&document.body.dataset.page!=='pads'&&!$('padsSlot'))goPage('pads')}catch(e){}
 const bx=document.createElement('div');bx.id='pkBox';bx.setAttribute('role','dialog');bx.setAttribute('aria-label','Pack Bar');
 bx.innerHTML='<div class="pkHead"><b>PACK BAR</b><span id="pkDest"></span><button id="pkMin" type="button" aria-label="Shrink or expand">▾</button><button id="pkX" type="button" aria-label="Close">✕</button></div>'+
  '<div class="pkBody"><div class="pkCarts"></div><div class="pkTools"><input id="pkQ" type="search" placeholder="Search name, role or key (C#, kick…)" autocomplete="off"><div class="pkRoles"></div></div><div id="pkKits" hidden></div><div id="pkList" class="pkList"></div>'+
  '<div class="pkFoot"><button id="pkPut" class="pri" type="button" disabled>PUT ON PAD</button><button id="pkAuto" type="button" class="on">AUTO-NEXT</button><button id="pkSave" type="button">SAVE BANK AS KIT</button><button id="pkImp" type="button">IMPORT KIT</button></div><p id="pkMsg" role="status"></p></div>';
 document.body.appendChild(bx);PK.open=true;PK.min=false;document.body.classList.add('pkOn');
 API().packHook(onPad);
 bx.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='pkX'){close();return}if(b.id==='pkMin'){PK.min=!PK.min;head();return}
  if(b.dataset.c){PK.cart=b.dataset.c;PK.sel=null;await render();return}
  if(b.dataset.r){PK.role=b.dataset.r;chrome();list();return}
  if(b.dataset.star){const id=b.dataset.star;PK.fav.has(id)?PK.fav.delete(id):PK.fav.add(id);saveFav();if(PK.cart==='fav'){await build();}list();return}
  if(b.dataset.id&&b.classList.contains('pkMain')){const it=find(b.dataset.id);if(!it)return;PK.sel=it;PK.armed=false;list();head();say(it.name+' selected. '+(PK.dest?'Press PUT ON PAD to put it on '+lbl(PK.dest)+'.':'Press PUT ON PAD, then tap a pad. Or tap a pad first.'));hear(it);return}
  if(b.id==='pkPut'){doPut();return}
  if(b.id==='pkAuto'){PK.auto=!PK.auto;head();return}
  if(b.id==='pkSave'){saveBank();return}if(b.id==='pkImp'){if(window.BC16_import)BC16_import.open();return}
  if(b.dataset.k){PK.kit=PK.kit===b.dataset.k?null:b.dataset.k;await render();return}
  if(b.dataset.a==='load'){loadKit();return}if(b.dataset.a==='del'){delKit();return}});
 $('pkQ').addEventListener('input',e=>{PK.q=e.target.value;list()});
 document.addEventListener('keydown',function k(e){if(!PK.open){document.removeEventListener('keydown',k);return}if(e.key==='Escape'&&document.activeElement&&document.activeElement.id==='pkQ'){e.stopPropagation();$('pkQ').blur()}},true);
 const A=API();if(A&&A.ready&&A.ready()){const cb=A.curBank();const K=A.kit(cb);const j=K.findIndex(p=>!p);if(j>=0){PK.dest={b:cb,j};A.packDest(PK.dest)}}
 render()}
function close(){const bx=$('pkBox');if(bx)bx.remove();PK.open=false;PK.armed=false;document.body.classList.remove('pkOn');if(window.DBC_OS){DBC_OS.packHook(null);DBC_OS.packDest(null)}}
async function saveBank(){const A=API();if(!A||!A.ready()){say('Load a song first.');return}const b=A.curBank(),pads=[];
 for(let j=0;j<16;j++){const a=A.padAudio(b,j);if(a)pads.push({j,name:a.name,role:a.role,col:a.col,mode:a.mode,choke:a.choke,midi:a.midi,bpm:a.bpm,lb:a.lb,chs:a.chs,sr:a.sr})}
 if(!pads.length){say('Bank '+BL[b]+' is empty. Put some sounds on it first.');return}
 const name='Kit '+BL[b]+' · '+new Date().toLocaleDateString(undefined,{month:'short',day:'numeric'})+' '+new Date().toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
 const k={id:'k'+Date.now()+Math.random().toString(36).slice(2,5),name,at:Date.now(),pads};await kitPut(k);PK.cart='kits';PK.kit=k.id;say('Saved “'+name+'” ('+pads.length+' sounds). It works in any project. Layers are not saved with it.');await render()}
async function loadKit(){const L=await kitList(),k=L.find(x=>x.id===PK.kit);if(!k)return;const A=API(),b=A.curBank();
 const cur=A.kit(b).filter(Boolean).length;const n=A.putAudioMany(k.pads.map(q=>({j:q.j,a:{name:q.name,role:q.role,col:q.col,mode:q.mode,choke:q.choke,midi:q.midi,bpm:q.bpm,lb:q.lb,chs:resample(q.chs,q.sr,A.rate()),sr:A.rate()}})),b);
 say(n?'Loaded '+n+' sounds into bank '+BL[b]+(cur?' (it had '+cur+'). UNDO brings the old ones back.':'.'):'That kit is empty.');await render()}
async function delKit(){if(!PK.kit)return;const L=await kitList(),k=L.find(x=>x.id===PK.kit);if(!k)return;await kitDel(k.id);PK.kit=null;say('Deleted “'+k.name+'”.');await render()}
function wire(){const bt=$('hwPack');if(bt&&!bt._pk){bt._pk=1;bt.addEventListener('click',open)}}
window.BC16_pack={open,close,assign:(b,j)=>{if(!PK.open)open();setDest({b,j})},isOpen:()=>PK.open,state:()=>({cart:PK.cart,role:PK.role,q:PK.q,sel:PK.sel&&PK.sel.id,dest:PK.dest&&{...PK.dest},armed:PK.armed,auto:PK.auto,n:PK.shown?PK.shown.length:0,ranked:PK.ranked,nRanked:PK.nRanked,first:PK.shown&&PK.shown[0]&&PK.shown[0].role}),
 _kits:kitList,_clear:async()=>{const L=await kitList();for(const k of L)await kitDel(k.id)}};
wire();setTimeout(wire,800);document.addEventListener('DOMContentLoaded',wire);
})();
