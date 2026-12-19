/* BC-16 KIT LIBRARY: a carousel of your packs. Works with no song loaded.
   ADD once (zip, folder or loose files) -> sorted and labeled automatically -> kept in the app (IndexedDB) -> browse, hear,
   load a whole pack onto the MPC banks, load one bank, borrow single sounds, or merge sounds from several packs.
   If no song is loaded, a quiet 90 BPM click loop is created as the project so the MPC can run (kit-first start). */
(function(){
'use strict';
const $=id=>document.getElementById(id),A=()=>window.DBC_OS;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const BL='ABCDEFGH',ORDER=['DRUMS','808 / BASS','CHOPS & TONES','DRUM LOOPS','MELODY LOOPS','VOCALS','FX','OTHER'];
const RC={kick:'#e03131',snare:'#4c6ef5',hat:'#f59f00',open:'#fab005',perc:'#ae3ec9',tone:'#ff6b3d',stab:'#9b6bff',loop:'#12b886',long:'#868e96',chain:'#29e3ff',bass:'#ff8a3d',fx:'#868e96'};
const S={open:false,packs:[],sel:null,dest:0,mode:'replace',busy:false,msg:'',q:'',aud:null,exp:null};
/* ---------- storage (same DB as My Kits) ---------- */
function db(){return new Promise((res,rej)=>{try{const r=indexedDB.open('bc16packs',1);r.onupgradeneeded=()=>r.result.createObjectStore('k',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}})}
async function all(){try{const d=await db();return await new Promise(res=>{const q=d.transaction('k','readonly').objectStore('k').getAll();q.onsuccess=()=>res(q.result||[]);q.onerror=()=>res([])})}catch(e){return[]}}
async function del(id){try{const d=await db();await new Promise(res=>{const t=d.transaction('k','readwrite');t.objectStore('k').delete(id);t.oncomplete=res;t.onerror=res})}catch(e){}}
function group(list){const m=new Map();list.forEach(k=>{const i=String(k.name).lastIndexOf(' · '),base=i>0?k.name.slice(0,i):k.name,label=i>0?k.name.slice(i+3):'KIT';let p=m.get(base);if(!p){p={name:base,banks:[],at:0};m.set(base,p)}p.banks.push({id:k.id,label,pads:k.pads||[],at:k.at});p.at=Math.max(p.at,k.at||0)});
 const out=[...m.values()];out.forEach(p=>{p.banks.sort((a,b)=>{const x=ORDER.indexOf(a.label),y=ORDER.indexOf(b.label);return(x<0?99:x)-(y<0?99:y)});p.count=p.banks.reduce((n,b)=>n+b.pads.length,0)});return out.sort((a,b)=>b.at-a.at)}
async function refresh(){S.packs=group(await all());if(S.sel&&!S.packs.find(p=>p.name===S.sel))S.sel=null;if(!S.sel&&S.packs.length)S.sel=S.packs[0].name}
/* ---------- audio (own context, only for hearing) ---------- */
function actx(){if(!S.aud){try{S.aud=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(S.aud&&S.aud.state==='suspended')S.aud.resume();return S.aud}
const FL=[];let flB=0;
async function fill(q){if(!q||q.chs||!q.sid||!window.BC16_unpack)return q;const r=await BC16_unpack.getSnd(q.sid);if(!r||!r.ch||!r.ch[0])return q;q.chs=r.ch.map(BC16_unpack.fromI16);q.sr=q.sr||r.sr;q._b=q.chs.reduce((n,c)=>n+c.length*4,0);FL.push(q);flB+=q._b;
 while(flB>120e6&&FL.length>1){const o=FL.shift();flB-=o._b||0;if(o.sid)delete o.chs}return q}
function hear(q,when){const c=actx();if(!c||!q.chs||!q.chs[0])return 0;const b=c.createBuffer(q.chs.length>1?2:1,q.chs[0].length,q.sr||44100);b.copyToChannel(q.chs[0],0);if(q.chs[1])b.copyToChannel(q.chs[1],1);const s=c.createBufferSource();s.buffer=b;const g=c.createGain();g.gain.value=.85;s.connect(g);g.connect(c.destination);const t=when==null?c.currentTime:when;s.start(t);if(b.duration>3){g.gain.setTargetAtTime(0,t+2.4,.2)}return b.duration}
async function preview(pack){const c0=actx();if(!c0)return;const pads=pack.banks.flatMap(b=>b.pads),by=r=>pads.find(p=>p.role===r&&(!p.bpm)),k=by('kick'),sn=by('snare'),h=by('hat')||by('open'),b8=pads.find(p=>/808|bass|sub/i.test(p.name)&&!p.bpm);
 await Promise.all([k,sn,h,b8].filter(Boolean).map(fill));const c=actx();
 const seq=[[0,k],[0,b8],[.25,h],[.5,sn],[.5,h],[.75,h],[1,k],[1.25,h],[1.5,sn],[1.75,h]];if(!k&&!sn&&!h){const any=pads.filter(p=>!p.bpm).slice(0,4);await Promise.all(any.map(fill));any.forEach((p,i)=>hear(p,c.currentTime+i*.5));msg('Playing the first sounds.');return}
 const t0=c.currentTime+.05;for(let bar=0;bar<2;bar++)seq.forEach(([t,p])=>{if(p)hear(p,t0+bar*2*.667+t*1.334)});msg('Playing a short groove from '+pack.name+'.')}
/* ---------- project (kit-first start) ---------- */
function clickWav(){const sr=44100,bpm=90,bars=8,beat=60/bpm,n=Math.floor(sr*beat*4*bars),d=new Int16Array(n);for(let b=0;b<bars*4;b++){const t0=Math.floor(b*beat*sr),len=Math.floor(sr*.12);for(let i=0;i<len&&t0+i<n;i++){const e=Math.exp(-i/(sr*.03)),v=Math.sin(2*Math.PI*(55+60*Math.exp(-i/(sr*.01)))*i/sr)*e*.55;d[t0+i]+=v*32767}
  const h=t0+Math.floor(beat*sr/2);for(let i=0;i<Math.floor(sr*.02)&&h+i<n;i++)d[h+i]+=(Math.random()*2-1)*Math.exp(-i/(sr*.004))*.18*32767}
 const buf=new ArrayBuffer(44+n*2),v=new DataView(buf),w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.max(-32768,Math.min(32767,d[i])),true);return buf}
async function ensureProject(){const a=A();if(a&&a.ready())return true;if(typeof load!=='function')return false;msg('Starting an empty project (90 BPM)…');
 await load(clickWav(),'Empty_Project.wav');for(let i=0;i<120&&!(a&&a.ready());i++)await new Promise(r=>setTimeout(r,250));if(!(a&&a.ready()))return false;
 /* the placeholder song can bring back an old autosave of this name, and the after-load setup writes kits and parts:
    let that finish, then start truly empty (no kits, no patterns, no song), so PLAY never runs old parts on empty banks */
 try{if(a.quick&&a.quick.settle)await a.quick.settle()}catch(e){}
 const sc=document.getElementById('smartCard');if(sc)sc.remove();
 try{for(let b=0;b<8;b++)a.clearBank(b);const n=a.nPats?a.nPats():8;for(let i=0;i<n;i++){a.selPat(i);a.clearPat()}a.selPat(0);a.songClear();a.setProg('kit');a.setBank(0)}catch(e){console.warn(e)}
 window.BC16_kitFirst=true;return true}
/* ---------- loading ---------- */
function resample(chs,from,to){if(!from||from===to)return chs;const r=to/from;return chs.map(d=>{const n=Math.max(1,Math.round(d.length*r)),o=new Float32Array(n);for(let i=0;i<n;i++){const x=i/r,a=Math.floor(x),f=x-a;o[i]=(d[a]||0)*(1-f)+(d[Math.min(d.length-1,a+1)]||0)*f}return o})}
const toA=async(q,rate)=>{await fill(q);return{name:q.name,role:q.role,col:q.col,mode:q.mode,choke:q.choke,midi:q.midi,bpm:q.bpm,lb:q.lb,chs:resample(q.chs,q.sr,rate),sr:rate}};
async function loadBank(bank,b,mode){if(!(await ensureProject()))return 0;const a=A(),rate=a.rate();
 if(mode==='add'){let n=0;for(const q of bank.pads){const j=a.kit(b).findIndex(x=>!x);if(j<0)break;if(a.putAudio(await toA(q,rate),b,j))n++}return n}
 const lst=[];for(const q of bank.pads){lst.push({j:q.j,a:await toA(q,rate)})}return a.putAudioMany(lst,b)}
async function loadPack(pack){if(S.busy)return;S.busy=true;view();let n=0,b=S.mode==='add'?S.dest:0;try{for(const bank of pack.banks){if(b>7)break;n+=await loadBank(bank,b,S.mode);b++}
  msg('Loaded '+n+' sounds from '+pack.name+' onto banks '+(S.mode==='add'?BL[S.dest]:'A–'+BL[Math.max(0,b-1)])+'. UNDO brings the old ones back.');if(A())A().setBankTo(S.mode==='add'?S.dest:0)}catch(e){msg('Could not load: '+(e.message||e))}S.busy=false;view()}
async function borrow(q){if(!(await ensureProject()))return msg('Could not start a project.');const a=A(),b=S.dest;let j=a.kit(b).findIndex(x=>!x);if(j<0)return msg('Bank '+BL[b]+' is full. Pick another bank or clear a pad.');a.putAudio(await toA(q,a.rate()),b,j);a.setBankTo(b);msg('Put “'+q.name+'” on pad '+(j+1)+' of bank '+BL[b]+'.');view()}
/* Android: the WebView cannot pick folders, so the native FolderPick plugin opens the system folder chooser (starts in Downloads) */
const NFP=(()=>{try{return window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform()&&Capacitor.registerPlugin('FolderPick')}catch(e){return null}})();
const b64=s=>{const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u};
const DONE=()=>{try{return new Set(JSON.parse(localStorage.getItem('bc16:kl:done')||'[]'))}catch(e){return new Set()}},fkey=f=>f.path+'|'+(f.size||0);
const savedTree=()=>{try{return localStorage.getItem('bc16:kl:tree')}catch(e){return null}};
const DLP='/storage/emulated/0/Download';
async function nativeFolder(mode){const auto=mode===true||mode==='auto';if(S.busy||!NFP)return 0;let r;
 try{
  if(mode==='dl'){const g=await NFP.hasAllFiles();
   if(!g.supported){msg('This phone is too old for Downloads scanning. Use + ADD ZIPS and select all your zips at once.');view();return 0}
   if(!g.granted){msg('Next screen: switch ON “Allow access to all files” for BC-16, then come back and press SCAN DOWNLOADS again.');view();try{await NFP.askAllFiles()}catch(e){msg('Could not open that setting: '+(e.message||e))}return 0}
   r=await NFP.scanPath({path:DLP})}
  else if(auto){const t=savedTree();if(!t)return 0;r=await NFP.scan({tree:t})}
  else r=await NFP.pick()}
 catch(e){const m=String(e&&e.message||e);if(auto){try{localStorage.removeItem('bc16:kl:tree')}catch(x){}msg('Your saved kit folder is not reachable any more. Press SCAN DOWNLOADS or + FOLDER to pick it again.');view();return 0}if(!/cancel/i.test(m))msg('Could not open that folder: '+m);view();return 0}
 try{if(r.tree)localStorage.setItem('bc16:kl:tree',r.tree)}catch(e){}
 const seen=DONE(),L=(r.files||[]).filter(f=>!seen.has(fkey(f))),total=L.reduce((n,f)=>n+(f.size||0),0);
 if(!L.length){msg(auto?'Checked “'+r.root+'”: no new kits since last time.':'No zips or sound files were found in that folder.');view();return 0}
 /* Smart unpacking: each zip is listed natively and read ONE SOUND AT A TIME; loose files are read one by one. Nothing big sits in memory. */
 const zips=L.filter(f=>/\.zip$/i.test(f.name)),loose=L.filter(f=>!/\.zip$/i.test(f.name));
 async function readWhole(f){const parts=[];let off=0;const CH=3*1024*1024;for(;;){const c=await NFP.read({uri:f.uri,offset:off,length:CH});const u=b64(c.data);if(u.length)parts.push(u);off+=u.length;if(u.length<CH)break}
  const n=parts.reduce((x,p)=>x+p.length,0),o=new Uint8Array(n);let k=0;parts.forEach(p=>{o.set(p,k);k+=p.length});return o}
 async function zipItems(f,base,depth,ids){const z=await NFP.zipList({uri:f.uri});ids.push(z.id);const out=[];
  for(const e of z.entries){if(/\.zip$/i.test(e.name)){if(depth<1){try{const x=await NFP.zipExtract({id:z.id,name:e.name});out.push(...await zipItems({uri:x.uri},base+'/'+e.name.replace(/\.zip$/i,''),depth+1,ids))}catch(x){}}continue}
   out.push({path:base+'/'+e.name,size:e.size||0,read:async()=>b64((await NFP.zipRead({id:z.id,name:e.name})).data)})}
  return out}
 S.busy=true;view();const tot={kits:0,sounds:0,dups:0,skipped:0,guessed:0,bad:0};let ok=0,fails=[];const mark=files=>{try{const d=DONE();files.forEach(f=>d.add(fkey(f)));localStorage.setItem('bc16:kl:done',JSON.stringify([...d]))}catch(e){}};
 const addR=x=>{for(const k in tot)tot[k]+=x[k]||0};
 msg('Found '+L.length+' new file'+(L.length===1?'':'s')+' ('+Math.round(total/1e6)+' MB) in “'+r.root+'”. Unpacking one sound at a time…');view();
 for(const f of zips){const ids=[];try{const base=f.name.replace(/\.zip$/i,'');const items=await zipItems(f,base,0,ids);
   addR(await BC16_unpack.run(items,{root:base,prog:t=>msg(f.name+': '+t)}));ok++;mark([f])}catch(e){fails.push(f.name+' ('+(e.message||e)+')')}
  for(const id of ids){try{await NFP.zipDone({id})}catch(x){}}await refresh();view()}
 if(loose.length){try{const items=loose.map(f=>({path:f.path,size:f.size||0,read:()=>readWhole(f)}));addR(await BC16_unpack.run(items,{root:r.root,prog:t=>msg(t)}));ok+=loose.length;mark(loose)}catch(e){fails.push('loose files ('+(e.message||e)+')')}}
 S.busy=false;await refresh();
 msg('Unpacked '+tot.sounds+' sounds into '+tot.kits+' pack'+(tot.kits===1?'':'s')+' from '+ok+' file'+(ok===1?'':'s')+'. '+(tot.dups?tot.dups+' duplicates skipped. ':'')+(tot.skipped?tot.skipped+' silent or very long sounds skipped. ':'')+(tot.guessed?tot.guessed+' sounds had no clue in their names and were labeled by listening (best guess). ':'')+(fails.length?'Problems: '+fails.slice(0,3).join('; ')+'.':''));
 view();return ok}
async function rescan(){const n=await nativeFolder(true);if(n&&!S.open)open()}
document.addEventListener('click',e=>{const l=e.target.closest&&e.target.closest('label.klb');if(l&&NFP&&l.querySelector('[data-in=dir]')){e.preventDefault();e.stopPropagation();folderHelp()}},true);
function folderHelp(){if(document.getElementById('klHelp'))return;const d=document.createElement('div');d.id='klHelp';d.setAttribute('role','alertdialog');d.setAttribute('aria-modal','true');
 d.innerHTML='<div class="klHc"><h3>Picking a folder on Android</h3><ol><li>Open the folder that holds your kits. A folder <b>inside</b> Downloads works best.</li><li>Tap <b>USE THIS FOLDER</b> at the bottom of the screen, then <b>ALLOW</b>.</li></ol><p>Android will not let any app use the Downloads folder itself. If it says “Can’t use this folder”, open a folder inside it, or use one of these instead:</p><div class="klHb"><button class="klb pri" data-h="dl">SCAN DOWNLOADS (all of it)</button><button class="klb" data-h="zip">ADD ZIPS (select many)</button><button class="klb" data-h="go">CHOOSE A FOLDER</button><button class="klb" data-h="x">CANCEL</button></div></div>';
 document.body.appendChild(d);d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const h=b.dataset.h;d.remove();if(h==='go')nativeFolder('pick');else if(h==='dl')nativeFolder('dl');else if(h==='zip'){const i=document.querySelector('#klBox [data-in=zip]');if(i)i.click()}})}
/* ---------- UI ---------- */
function msg(t){S.msg=t;const m=$('klMsg');if(m)m.textContent=t}
function mount(){if($('klBox'))return;const d=document.createElement('div');d.id='klBox';d.hidden=true;d.setAttribute('role','dialog');d.setAttribute('aria-label','Kit library');document.body.appendChild(d);
 d.addEventListener('click',onClick);d.addEventListener('change',onChange);d.addEventListener('input',e=>{if(e.target.id==='klQ'){S.q=e.target.value;view(true)}});
 d.addEventListener('dragover',e=>{e.preventDefault()});d.addEventListener('drop',e=>{e.preventDefault();const f=[...(e.dataTransfer&&e.dataTransfer.files||[])];if(f.length)add(f)})}
function dots(p){const pads=p.banks.flatMap(b=>b.pads).slice(0,32);return pads.map(q=>'<i style="background:'+(RC[q.role]||q.col||'#555')+'"></i>').join('')}
function view(keepScroll){const d=$('klBox');if(!d)return;const keep=keepScroll&&$('klCar')?$('klCar').scrollLeft:0,list=S.packs.filter(p=>!S.q||p.name.toLowerCase().includes(S.q.toLowerCase())||p.banks.some(b=>b.label.toLowerCase().includes(S.q.toLowerCase())));
 const sel=S.packs.find(p=>p.name===S.sel);
 let h='<div class="klTop"><button class="klb" data-a="x" aria-label="Close">✕</button><b class="klTitle">KIT LIBRARY</b><input id="klQ" type="search" placeholder="Search packs" value="'+esc(S.q)+'" aria-label="Search packs"><span class="klSp"></span>'+
  '<label class="klb pri">+ ADD ZIP<input type="file" data-in="zip" accept=".zip,application/zip" multiple hidden></label><label class="klb">+ FOLDER<input type="file" data-in="dir" webkitdirectory multiple hidden></label>'+(NFP?'<button class="klb" data-a="scandl">SCAN DOWNLOADS</button>':'')+(NFP&&savedTree()?'<button class="klb" data-a="rescan">↻ RESCAN</button>':'')+'<label class="klb">+ FILES<input type="file" data-in="files" accept="audio/*,.wav,.mp3,.aif,.aiff,.flac,.ogg,.m4a" multiple hidden></label></div>';
 if(!S.packs.length){h+='<div class="klEmpty"><h2>Add your kits once</h2><p>Choose the zip, the folder, or the loose sound files. The app opens them, sorts every sound (drums, 808s, chops, loops, vocals, FX), labels it, and keeps it here. You will not add them again.</p><div class="klBig"><label class="klb pri big">CHOOSE ZIP FILES<input type="file" data-in="zip" accept=".zip,application/zip" multiple hidden></label><label class="klb big">CHOOSE A FOLDER<input type="file" data-in="dir" webkitdirectory multiple hidden></label><label class="klb big">CHOOSE SOUND FILES<input type="file" data-in="files" accept="audio/*,.wav,.mp3,.aif,.aiff,.flac,.ogg,.m4a" multiple hidden></label></div><p class="klNote">The browser cannot scan your phone by itself, so you pick the files one time. If a folder picker is not offered on your device, use ZIP FILES.</p></div>'}
 else{h+='<div class="klCar" id="klCar" role="list">'+list.map(p=>'<button class="klCard'+(p.name===S.sel?' on':'')+'" role="listitem" data-pack="'+esc(p.name)+'"><b>'+esc(p.name)+'</b><small>'+p.count+(p.count===1?' sound':' sounds')+' · '+p.banks.length+' bank'+(p.banks.length>1?'s':'')+'</small><span class="klDots">'+dots(p)+'</span><span class="klChips">'+p.banks.map(b=>'<em>'+esc(b.label)+' '+b.pads.length+'</em>').join('')+'</span></button>').join('')+(list.length?'':'<p class="klNote">No pack matches “'+esc(S.q)+'”.</p>')+'</div>';
  if(sel){h+='<div class="klDetail"><div class="klAct"><b>'+esc(sel.name)+'</b><button class="klb" data-a="prev">▶ PREVIEW</button><span class="klSp"></span><span class="klLb">LOAD TO</span><span class="klDest">'+[0,1,2,3,4,5,6,7].map(i=>'<button data-d="'+i+'" class="'+(S.dest===i?'on':'')+'" aria-label="Bank '+BL[i]+'">'+BL[i]+'</button>').join('')+'</span><button class="klb tgl" data-a="mode">'+(S.mode==='add'?'ADD TO BANK':'REPLACE BANK')+'</button><button class="klb pri" data-a="pack"'+(S.busy?' disabled':'')+'>LOAD WHOLE PACK</button><button class="klb dng" data-a="del">DELETE</button></div>'+
   '<div class="klBanks">'+sel.banks.map((bk,bi)=>{const open=S.exp===bk.id;return'<div class="klBank"><div class="klBh"><b>'+esc(bk.label)+'</b><small>'+bk.pads.length+(bk.pads.length===1?' sound':' sounds')+'</small><span class="klDots">'+bk.pads.slice(0,16).map(q=>'<i style="background:'+(RC[q.role]||q.col||'#555')+'"></i>').join('')+'</span><button class="klb sm" data-a="lb" data-b="'+bi+'">'+(S.mode==='add'?'ADD':'LOAD')+' → '+BL[S.dest]+'</button><button class="klb sm" data-a="exp" data-id="'+esc(bk.id)+'">'+(open?'HIDE':'SOUNDS')+'</button></div>'+
    (open?'<div class="klSnd">'+bk.pads.map((q,qi)=>'<div class="klS"><i style="background:'+(RC[q.role]||q.col||'#555')+'"></i><span>'+esc(q.name)+'</span><small>'+esc(q.role||'')+(q.bpm?' · '+q.bpm+' bpm':'')+'</small><button class="klb sm" data-a="snd" data-b="'+bi+'" data-q="'+qi+'" aria-label="Hear">▶</button><button class="klb sm" data-a="brw" data-b="'+bi+'" data-q="'+qi+'">+ '+BL[S.dest]+'</button></div>').join('')+'</div>':'')+'</div>'}).join('')+'</div></div>'}}
 h+='<div class="klFoot" id="klMsg" role="status">'+esc(S.msg)+'</div>';d.innerHTML=h;if(keep&&$('klCar'))$('klCar').scrollLeft=keep;
 const on=d.querySelector('.klCard.on');if(on&&!keepScroll&&on.scrollIntoView)try{on.scrollIntoView({inline:'center',block:'nearest'})}catch(e){}}
async function add(files){if(S.busy)return;S.busy=true;msg('Reading files…');view();try{const r=await BC16_unpack.fromFiles(files,t=>msg(t));await refresh();msg('Unpacked '+r.sounds+' sounds into '+r.kits+' pack'+(r.kits===1?'':'s')+'. '+(r.dups?r.dups+' duplicates skipped. ':'')+(r.skipped?r.skipped+' silent or very long sounds skipped. ':'')+(r.guessed?r.guessed+' labeled by listening (best guess). ':'')+(r.bad?r.bad+' files could not be read. ':'')+(r.big?'Over 400 MB, skipped (use SCAN DOWNLOADS on the phone): '+r.big.join(', ')+'. ':'')+'Tap a pack, then LOAD.');if(r.names[0])S.sel=r.names[0].toUpperCase()}catch(e){msg('Could not add: '+(e.message||e))}S.busy=false;view()}
async function onChange(e){const i=e.target;if(i.type==='file'&&i.dataset.in){const f=[...i.files];i.value='';if(f.length)add(f)}}
async function onClick(e){const b=e.target.closest('button');if(!b)return;const a=b.dataset.a,sel=S.packs.find(p=>p.name===S.sel);if(a==='rescan')return rescan();if(a==='scandl')return nativeFolder('dl');
 if(b.dataset.pack){S.sel=b.dataset.pack;S.exp=null;return view(true)}if(b.dataset.d!=null){S.dest=+b.dataset.d;return view(true)}
 if(a==='x')return close();if(a==='mode'){S.mode=S.mode==='add'?'replace':'add';return view(true)}
 if(!sel)return;if(a==='prev')return preview(sel);if(a==='pack')return loadPack(sel);
 if(a==='lb'){if(S.busy)return;S.busy=true;view(true);try{const n=await loadBank(sel.banks[+b.dataset.b],S.dest,S.mode);msg((S.mode==='add'?'Added ':'Loaded ')+n+' sounds '+(S.mode==='add'?'to':'onto')+' bank '+BL[S.dest]+' from '+sel.banks[+b.dataset.b].label+'. UNDO brings the old ones back.');A().setBankTo(S.dest)}catch(x){msg('Could not load: '+(x.message||x))}S.busy=false;return view(true)}
 if(a==='exp'){S.exp=S.exp===b.dataset.id?null:b.dataset.id;return view(true)}
 if(a==='snd'){const q=sel.banks[+b.dataset.b].pads[+b.dataset.q];if(q){await fill(q);hear(q)}return}
 if(a==='brw'){const q=sel.banks[+b.dataset.b].pads[+b.dataset.q];if(q)await borrow(q);return}
 if(a==='del'){if(!confirm('Delete the pack “'+sel.name+'” from your library? Your projects keep what is already loaded.'))return;for(const bk of sel.banks)await del(bk.id);await refresh();try{await BC16_unpack.gc(S.packs.flatMap(p=>p.banks.flatMap(b=>b.pads.map(q=>q.sid).filter(Boolean))))}catch(e){}msg('Deleted '+sel.name+'.');return view()}}
async function open(){mount();await refresh();S.open=true;S.dest=A()&&A().ready()?A().bank():0;$('klBox').hidden=false;document.body.classList.add('klOpen');view();try{localStorage.setItem('bc16:kl:seen','1')}catch(e){}return true}
function close(){const d=$('klBox');if(d)d.hidden=true;S.open=false;document.body.classList.remove('klOpen')}
addEventListener('keydown',e=>{if(S.open&&e.key==='Escape')close()});
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#hwKits'))open()});
/* first run: the library no longer pops over the instrument. With saved kits and no song, the pipeline
   opens on SOURCE, where MY KITS sits in the stage tools. */
let tries=0;const iv=setInterval(async()=>{if(++tries>60){clearInterval(iv);return}const w=document.getElementById('welcome');if(w&&w.getClientRects().length)return;const sp=document.getElementById('splash');if(sp&&sp.getClientRects().length)return;
 clearInterval(iv);try{if(navigator.webdriver&&!window.BC16_TEST_AUTOKITS)return;if(A()&&A().ready())return;if(sessionStorage.getItem('bc16:kl:auto'))return;sessionStorage.setItem('bc16:kl:auto','1')}catch(e){}
 const n=(await all()).length;if(n&&window.OS)OS.go('start')},1500);
async function putKit(rec){const d=await db();await new Promise(res=>{const t=d.transaction('k','readwrite');t.objectStore('k').put(rec);t.oncomplete=res;t.onerror=res})}
async function list(){await refresh();return S.packs}
async function loadInto(name,bi,dest){const pk=S.packs.find(p=>p.name===name);if(!pk||!pk.banks[bi])return 0;S.busy=true;let n=0;try{n=await loadBank(pk.banks[bi],dest,'replace');if(A())A().setBankTo(dest)}catch(e){}S.busy=false;return n}
async function loadAll(name){const pk=S.packs.find(p=>p.name===name);if(!pk)return 0;const m=S.mode;S.mode='replace';const b0=S.busy;S.busy=false;await loadPack(pk);S.mode=m;return pk.count}
async function saveCustom(name){const a=A();if(!a||!a.ready())return 0;name=String(name||'My Kit').trim().slice(0,40)||'My Kit';let total=0;const at=Date.now();
 for(let b=0;b<8;b++){const pads=[];const K=a.kit(b);for(let j=0;j<K.length;j++){if(!K[j])continue;const x=a.padAudio(b,j);if(!x)continue;const sid='c'+at+'_'+b+'_'+j;await BC16_unpack.putSnd(sid,x.chs.map(BC16_unpack.toI16),x.sr,null);pads.push({j,name:x.name,role:x.role,col:x.col,mode:x.mode,choke:x.choke,midi:x.midi,bpm:x.bpm,lb:x.lb,sr:x.sr,sid})}
  if(pads.length){total+=pads.length;await putKit({id:'custom:'+at+':'+b,name:name+' · BANK '+BL[b],at,pads})}}
 await refresh();return total}
setTimeout(()=>{try{if(NFP&&savedTree()&&!sessionStorage.getItem('bc16:kl:scan')){sessionStorage.setItem('bc16:kl:scan','1');rescan()}}catch(e){}},3000);
const RK=['kick','kick','snare','snare','hat','hat','open','perc','perc','bass','bass','tone','stab','perc','fx','hat'];
function rnd(a){return a[Math.floor(Math.random()*a.length)]}
async function randomKit(bank){await refresh();if(!S.packs.length)return 0;if(!(await ensureProject()))return 0;const a=A(),rate=a.rate(),dest=bank==null?a.bank():bank;
 const pool=S.packs.map(p=>({p,pads:p.banks.flatMap(b=>b.pads).filter(q=>q&&(q.chs||q.sid)&&!q.bpm)}));const all=pool.flatMap(x=>x.pads),home=rnd(pool.filter(x=>x.pads.length>3).length?pool.filter(x=>x.pads.length>3):pool);
 const used=new Set(),list=[];let j=0;for(const role of RK){if(j>15)break;const mine=home.pads.filter(q=>q.role===role&&!used.has(q)),any=all.filter(q=>q.role===role&&!used.has(q));const c=(mine.length&&Math.random()<.75)?mine:any;if(!c.length)continue;const q=rnd(c);used.add(q);list.push({j:j++,a:await toA(q,rate)})}
 if(!list.length)return 0;const n=a.putAudioMany(list,dest);a.setBankTo(dest);msg('Built a random kit from “'+home.p.name+'” and your other packs: '+n+' sounds on bank '+BL[dest]+'. Press again for a new one. UNDO brings the old sounds back.');return n}
window.BC16_kits={randomKit,rescan,list,loadInto,loadAll,saveCustom,open,close,state:()=>({open:S.open,packs:S.packs.map(p=>({name:p.name,count:p.count,banks:p.banks.map(b=>b.label)})),sel:S.sel,dest:S.dest,mode:S.mode}),_add:add,_refresh:refresh,_ensure:ensureProject,_group:group};
})();
