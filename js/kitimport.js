/* BC-16 KIT IMPORT: drop a zip (or folder, or files) of sounds and it sorts them onto banks by what they are.
   Folder and file names decide: drums (kick, snare, hats, percs), 808 / bass, soul and melodic chops, drum loops,
   melody loops, vocals, FX. Loops with a BPM in the name are set to follow the project tempo.
   Nothing is guessed from the audio itself: if the names say nothing, a sound lands in OTHER so you can place it yourself. */
(function(){
'use strict';
const $=id=>document.getElementById(id),A=()=>window.DBC_OS;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const BL='ABCDEFGH',AUD=/\.(wav|wave|mp3|aif|aiff|flac|ogg|m4a|aac)$/i;
const NOTE={c:0,'c#':1,db:1,d:2,'d#':3,eb:3,e:4,f:5,'f#':6,gb:6,g:7,'g#':8,ab:8,a:9,'a#':10,bb:10,b:11};
const CATS=[['drums','DRUMS'],['bass','808 / BASS'],['chops','CHOPS & TONES'],['dloops','DRUM LOOPS'],['mloops','MELODY LOOPS'],['vocals','VOCALS'],['fx','FX'],['other','OTHER']];
const CATCOL={kick:'#e03131',snare:'#4c6ef5',hat:'#f59f00',open:'#fab005',perc:'#ae3ec9'};
const STYLES=['soul','trap','drill','boom bap','boombap','rnb','r&b','gospel','jazz','funk','lofi','lo-fi','hip hop','hiphop','detroit','flint','memphis','southern','afro','reggae','dancehall','house','pop'];
const ROLEDIR=/(kick|snare|hat|drum|loop|bass|808|fx|vocal|vox|melod|sample|perc|chop|one.?shot|clap|tom|sound|stem|sfx)/i;
const S={kits:[],busy:false,msg:'',files:[],start:0};

/* ---------- zip reader (stored + deflate, no zip64) ---------- */
async function inflate(u8){if(typeof DecompressionStream==='undefined')throw new Error('This browser cannot open zip files. Use CHOOSE FOLDER instead.');
 const s=new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'));return new Uint8Array(await new Response(s).arrayBuffer())}
async function readZip(buf,prefix,out,depth){
 const u8=buf instanceof Uint8Array?buf:new Uint8Array(buf),dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);
 let e=-1;for(let i=u8.length-22;i>=Math.max(0,u8.length-66000);i--){if(dv.getUint32(i,true)===0x06054b50){e=i;break}}
 if(e<0)throw new Error('That does not look like a zip file.');
 const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);
 if(n===0xffff||p===0xffffffff)throw new Error('This zip is too large (zip64). Unzip it and use CHOOSE FOLDER.');
 const dec=new TextDecoder();
 for(let k=0;k<n;k++){if(dv.getUint32(p,true)!==0x02014b50)break;
  const flag=dv.getUint16(p+8,true),meth=dv.getUint16(p+10,true),cs=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lo=dv.getUint32(p+42,true);
  const name=dec.decode(u8.subarray(p+46,p+46+nl));p+=46+nl+xl+cl;
  if(name.endsWith('/')||/(^|\/)(__MACOSX|\.)/.test(name)||(flag&1))continue;
  const isZip=/\.zip$/i.test(name);if(!AUD.test(name)&&!(isZip&&depth<2))continue;
  const ln=dv.getUint16(lo+26,true),lx=dv.getUint16(lo+28,true),st=lo+30+ln+lx,raw=u8.subarray(st,st+cs);
  let data;try{data=meth===0?raw:meth===8?await inflate(raw):null}catch(er){if(/browser cannot/.test(er.message))throw er;data=null}
  if(!data)continue;
  if(isZip){await readZip(data,prefix+name.replace(/\.zip$/i,'')+'/',out,depth+1)}else out.push({path:prefix+name,bytes:data})}}

/* ---------- read the names ---------- */
const clean=p=>p.replace(/\.[^.\/]+$/,'').split('/').pop().replace(/[_\-]+/g,' ').replace(/\s+/g,' ').trim();
function estDur(f){const b=f.bytes;if(/\.wave?$/i.test(f.path)&&b.length>44){try{const dv=new DataView(b.buffer,b.byteOffset,b.byteLength),ch=dv.getUint16(22,true),sr=dv.getUint32(24,true),bits=dv.getUint16(34,true);if(sr&&ch&&bits)return(b.length-44)/(sr*ch*bits/8)}catch(e){}}
 if(/\.mp3$/i.test(f.path))return b.length/16000;if(/\.(aif|aiff)$/i.test(f.path))return b.length/(44100*4);return b.length/40000}
function tagOf(f){
 const path=f.path.replace(/\\/g,'/'),full=path.toLowerCase().replace(/[_\-\.]+/g,' '),low=path.split('/').slice(-2).join(' ').toLowerCase().replace(/[_\-\.]+/g,' '),file=clean(path).toLowerCase(),dur=f.dur;
 const T={path,file:f,name:clean(path),dur,cat:'other',role:'perc',bpm:null,midi:null,root:null,style:null};
 let m=full.match(/\b(\d{2,3})\s?bpm\b/)||file.match(/(?:^|\s)(\d{2,3})(?:\s|$)/);if(m&&+m[1]>=60&&+m[1]<=200)T.bpm=+m[1];
 m=file.match(/\b([a-g][#b]?)\s?(maj|major|min|minor|m)\b/i);if(m){const k=NOTE[m[1].toLowerCase()];if(k!==undefined)T.root=k}
 m=file.match(/\b([a-g][#b]?)(-?\d)\b/i);if(m){const k=NOTE[m[1].toLowerCase()];if(k!==undefined)T.midi=12*(+m[2]+1)+k}
 for(const s of STYLES)if(full.includes(s)){T.style=s.replace('boombap','boom bap').replace('hiphop','hip hop').replace('lo-fi','lofi');break}
 const has=r=>r.test(low),hasF=r=>r.test(file);
 const loopish=has(/\bloops?\b/)||T.bpm!=null||dur>=3;
 if(has(/\b(fx|sfx|riser|sweep|impact|downlifter|uplifter|noise|transition|crash|reverse|whoosh|texture|ambien|foley)/)){T.cat='fx';T.role='perc';return T}
 if(has(/\b(vox|vocal|vocals|acapella|adlib|ad lib|chant|shout|phrase|speech|voice|spoken)/)){T.cat='vocals';T.role='long';return T}
 const drumWord=has(/\b(kick|kik|bd|bassdrum|snare|snr|clap|rim|rimshot|hat|hh|hihat|hi hat|cymbal|ride|perc|percussion|shaker|tom|toms|conga|bongo|cowbell|tamb|snap|clave|drum|drums|beat|beats)\b/);
 if(loopish&&has(/\bloops?\b|bpm/)||dur>=3){
  if(drumWord&&!has(/\b(melody|melodic|soul|sample|chord|keys|piano|guitar|strings|horn|brass|synth|lead|pad)\b/)){T.cat='dloops';T.role='loop';return T}
  if(has(/\b(808|bass|sub)\b/)&&!drumWord){T.cat='mloops';T.role='loop';return T}
  T.cat='mloops';T.role='loop';return T}
 if(hasF(/\b(kick|kik|bd|bassdrum)\b/)||(has(/\bkicks?\b/)&&!hasF(/\b(snare|hat|clap)\b/))){T.cat='drums';T.role='kick';return T}
 if(hasF(/\b(snare|snr|clap|claps|rim|rimshot|sd)\b/)||(has(/\b(snares?|claps?)\b/)&&!hasF(/\b(hat|kick)\b/))){T.cat='drums';T.role='snare';return T}
 if(hasF(/\b(open hat|open hh|oh|ohat|open)\b/)&&has(/\b(hat|hh|hihat|hi hat|open)\b/)){T.cat='drums';T.role='open';return T}
 if(hasF(/\b(hat|hats|hh|hihat|hi hat|cymbal|ride|chh|closed)\b/)||has(/\b(hi hats?|hats?)\b/)&&!hasF(/\b(kick|snare)\b/)){T.cat='drums';T.role='hat';return T}
 if(hasF(/\b(perc|percussion|shaker|tom|toms|conga|bongo|cowbell|tamb|snap|clave|block|bell)\b/)||has(/\b(percs?|percussion|toms?)\b/)){T.cat='drums';T.role='perc';return T}
 if(has(/\b(808|808s|bass|sub|reese|log drum|logdrum)\b/)){T.cat='bass';T.role='tone';return T}
 if(has(/\b(soul|sample|samples|chop|chops|melody|melodies|keys|piano|rhodes|guitar|strings|horn|horns|brass|pad|lead|synth|chord|chords|stab|stabs|pluck|organ|flute|bell|bells|vibes|harp|one shot|oneshot|tone|tones)\b/)){T.cat='chops';T.role='stab';return T}
 if(has(/\b(drums?|drum hits?|hits?)\b/)){T.cat='drums';T.role='perc';return T}
 if(dur>=1.2){T.cat='chops';T.role='stab'}return T}

/* ---------- group into kits ---------- */
function groupKits(files,rootName){
 const segs=files.map(f=>f.path.replace(/\\/g,'/').split('/').filter(Boolean));
 let strip=0;while(segs.every(s=>s.length>strip+1&&s[strip]===segs[0][strip]))strip++;
 const kitName=strip>0?segs[0][strip-1]:rootName;
 const first=new Set(segs.map(s=>s.length>strip+1?s[strip]:'')),one=[...first].some(n=>n===''||ROLEDIR.test(n));
 const by=new Map();files.forEach((f,i)=>{const s=segs[i],k=one?kitName:(s.length>strip+1?s[strip]:kitName);if(!by.has(k))by.set(k,[]);by.get(k).push(f)});
 return[...by].map(([name,fs])=>({name:name.replace(/[_\-]+/g,' ').trim()||rootName,files:fs}))}
function organize(kit){
 const T=kit.files.map(tagOf),by={};CATS.forEach(([k])=>by[k]=[]);T.forEach(t=>by[t.cat].push(t));
 const ord={kick:0,snare:1,hat:2,open:3,perc:4};
 by.drums.sort((a,b)=>ord[a.role]-ord[b.role]||a.name.localeCompare(b.name));
 ['bass','chops','dloops','mloops','vocals','fx','other'].forEach(k=>by[k].sort((a,b)=>(a.bpm||0)-(b.bpm||0)||a.name.localeCompare(b.name)));
 const banks=[];let dropped=0;
 CATS.forEach(([k,label])=>{const L=by[k];for(let i=0;i<L.length;i+=16){const chunk=L.slice(i,i+16);if(banks.length>=8){dropped+=chunk.length;continue}banks.push({cat:k,label:label+(L.length>16?' '+(i/16+1):''),items:chunk})}});
 const styles=[...new Set(T.map(t=>t.style).filter(Boolean))],bpms=[...new Set(T.map(t=>t.bpm).filter(Boolean))].sort((a,b)=>a-b);
 return{name:kit.name,total:T.length,counts:Object.fromEntries(CATS.map(([k])=>[k,by[k].length])),banks,dropped,styles,bpms}}

/* ---------- decode + place ---------- */
let CTX=null;
async function decode(f,rate){CTX=CTX&&CTX.sampleRate===rate?CTX:new OfflineAudioContext(2,1,rate);
 const ab=await CTX.decodeAudioData(f.bytes.buffer.slice(f.bytes.byteOffset,f.bytes.byteOffset+f.bytes.byteLength));
 const chs=[];for(let c=0;c<Math.min(2,ab.numberOfChannels);c++)chs.push(ab.getChannelData(c).slice());return{chs,dur:ab.duration}}
function lbOf(dur,bpm){if(!bpm)return 0;const b=dur*bpm/60,r=[1,2,3,4,6,8,12,16,24,32].reduce((p,c)=>Math.abs(c-b)<Math.abs(p-b)?c:p);return Math.abs(r-b)/r<.06?r:0}
async function sounds(bank,rate,note){
 const list=[];let j=0;
 for(const t of bank.items){
  const f=t.file;let d;try{d=await decode(f,rate)}catch(e){note.bad++;j++;continue}
  if(!d.chs.length||!d.chs[0].length){j++;continue}
  const a={name:t.name.toUpperCase().slice(0,22),role:t.role,chs:d.chs,sr:rate};
  if(CATCOL[t.role])a.col=CATCOL[t.role];
  if(t.role==='hat'||t.role==='open')a.choke=1;
  if(t.role==='loop'){a.mode='loop';const lb=lbOf(d.dur,t.bpm);if(lb){a.bpm=t.bpm;a.lb=lb}}
  else if(t.role==='long'||t.cat==='fx'||t.cat==='vocals')a.mode='one';
  else if(t.cat==='bass'||t.cat==='chops'){const m=t.midi!=null?t.midi:null;if(m!=null)a.midi=m;a.mode='gate'}
  list.push({j:j++,a})}
 return list}

/* ---------- My Kits store (same DB as the Pack Bar) ---------- */
function kitPut(k){return new Promise(res=>{try{const r=indexedDB.open('bc16packs',1);r.onupgradeneeded=()=>r.result.createObjectStore('k',{keyPath:'id'});r.onsuccess=()=>{const t=r.result.transaction('k','readwrite');t.objectStore('k').put(k);t.oncomplete=()=>res(true);t.onerror=()=>res(false)};r.onerror=()=>res(false)}catch(e){res(false)}})}

/* ---------- UI ---------- */
function box(){return $('kiBox')}
function mount(){if(box())return;const d=document.createElement('div');d.id='kiBox';d.setAttribute('role','dialog');d.setAttribute('aria-label','Import kit');document.body.appendChild(d);d.addEventListener('click',onClick);
 d.addEventListener('change',e=>{if(e.target.matches('input[type=file]'))take([...e.target.files]);if(e.target.id==='kiStart')S.start=+e.target.value});
 d.addEventListener('dragover',e=>{e.preventDefault()});d.addEventListener('drop',e=>{e.preventDefault();take([...e.dataTransfer.files])})}
function view(){const b=box();if(!b)return;
 if(S.busy){b.innerHTML='<div class="kiCard"><h3>IMPORT KIT</h3><p class="kiP">'+esc(S.msg)+'</p></div>';return}
 const head='<div class="kiHead"><h3>IMPORT KIT</h3><button class="kiX" data-a="x" aria-label="Close">✕</button></div>';
 if(!S.kits.length){b.innerHTML='<div class="kiCard">'+head+'<p class="kiP">Pick a zip, a folder, or a few sound files. Folder and file names decide where each sound goes: kick, snare, hats, 808, soul chops, loops, vocals, FX.</p><div class="kiRow"><label class="kiBtn pri">CHOOSE ZIP<input type="file" accept=".zip,application/zip" hidden></label><label class="kiBtn">CHOOSE FOLDER<input type="file" webkitdirectory directory multiple hidden></label><label class="kiBtn">CHOOSE FILES<input type="file" accept="audio/*,.wav,.mp3,.aif,.aiff,.flac,.ogg,.m4a,.zip" multiple hidden></label></div>'+(S.msg?'<p class="kiWarn">'+esc(S.msg)+'</p>':'')+'<p class="kiHint">You can also drop files here.</p></div>';return}
 b.innerHTML='<div class="kiCard">'+head+(S.msg?'<p class="kiWarn">'+esc(S.msg)+'</p>':'')+'<div class="kiList">'+S.kits.map((k,i)=>{const o=k.org;return'<div class="kiKit"><div class="kiKh"><b>'+esc(k.name.toUpperCase())+'</b><span>'+o.total+' sounds'+(o.styles.length?' · '+esc(o.styles.join(', ')):'')+(o.bpms.length?' · '+o.bpms.slice(0,4).join('/')+' BPM':'')+'</span></div>'+
  '<div class="kiBanks">'+o.banks.map((bk,n)=>'<span class="kiChip" data-cat="'+bk.cat+'"><i>'+BL[n]+'</i>'+esc(bk.label)+' <small>'+bk.items.length+'</small></span>').join('')+'</div>'+
  (o.dropped?'<p class="kiWarn">'+o.dropped+' sounds do not fit on 8 banks. SAVE TO MY KITS keeps the ones that fit; split the folder to keep more.</p>':'')+
  '<div class="kiRow"><button class="kiBtn pri" data-a="load" data-k="'+i+'">LOAD ONTO BANKS A–'+BL[Math.max(0,o.banks.length-1)]+'</button><button class="kiBtn" data-a="save" data-k="'+i+'">SAVE TO MY KITS</button></div></div>'}).join('')+'</div>'+
  '<div class="kiRow"><button class="kiBtn" data-a="again">IMPORT ANOTHER</button></div><p class="kiHint">LOAD replaces banks A onward in this project (UNDO brings them back). Loops with a BPM in the name follow your tempo.</p></div>'}
async function take(files){
 if(!files.length)return;if(!A()||!A().ready()){S.msg='Load a song first, then import a kit.';view();return}
 S.busy=true;S.msg='Reading '+files.length+' file'+(files.length>1?'s':'')+'…';view();
 try{const found=[];let root='KIT';
  for(const f of files){const rel=f.webkitRelativePath||f.name;
   if(/\.zip$/i.test(f.name)){if(f.size>400e6)throw new Error('That zip is over 400 MB. Unzip it and use CHOOSE FOLDER.');root=f.name.replace(/\.zip$/i,'');S.msg='Opening '+f.name+'…';view();await readZip(await f.arrayBuffer(),'',found,0)}
   else if(AUD.test(f.name)){found.push({path:rel,bytes:new Uint8Array(await f.arrayBuffer())});if(f.webkitRelativePath)root=f.webkitRelativePath.split('/')[0]}}
  if(!found.length)throw new Error('No sound files found (wav, mp3, aif, flac, ogg, m4a).');
  found.forEach(f=>f.dur=estDur(f));
  const kits=groupKits(found,root).map(k=>{return{name:k.name,org:organize(k)}});
  S.kits=kits;S.msg='';S.files=found;
 }catch(e){S.kits=[];S.msg=e.message||String(e)}
 S.busy=false;view()}
async function onClick(e){const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;
 if(a==='x')return close();if(a==='again'){S.kits=[];S.msg='';return view()}
 const k=S.kits[+b.dataset.k];if(!k)return;
 S.busy=true;S.msg='Decoding sounds…';view();const note={bad:0};let placed=0;const rate=A().rate();
 try{
  if(a==='load'){const start=0;for(let n=0;n<k.org.banks.length;n++){S.msg='Decoding bank '+BL[n]+' · '+k.org.banks[n].label+'…';view();const L=await sounds(k.org.banks[n],rate,note);placed+=A().putAudioMany(L,start+n)}
   S.msg='Loaded '+placed+' sounds onto banks A–'+BL[Math.max(0,k.org.banks.length-1)]+'.'+(note.bad?' '+note.bad+' files could not be decoded.':'')+' Press UNDO to bring the old banks back.'}
  else if(a==='save'){let saved=0;for(let n=0;n<k.org.banks.length;n++){S.msg='Saving '+k.org.banks[n].label+'…';view();const L=await sounds(k.org.banks[n],rate,note);if(!L.length)continue;
    const pads=L.map(({j,a})=>({j,name:a.name,role:a.role,col:a.col,mode:a.mode,choke:a.choke,midi:a.midi,bpm:a.bpm,lb:a.lb,chs:a.chs,sr:a.sr}));
    if(await kitPut({id:'k'+Date.now()+n+Math.random().toString(36).slice(2,5),name:k.name.toUpperCase()+' · '+k.org.banks[n].label,at:Date.now()+n,pads}))saved+=L.length}
   S.msg='Saved '+saved+' sounds to MY KITS in the Pack Bar, one kit per bank. They work in any project.'+(note.bad?' '+note.bad+' files could not be decoded.':'')}
 }catch(er){S.msg='Import failed: '+(er.message||er)}
 S.busy=false;view()}
/* ingest: parse + sort + decode + save to MY KITS (one saved kit per bank). Needs no song. */
async function ingest(files,prog){prog=prog||(()=>{});const out={kits:0,sounds:0,bad:0,names:[]};files=[...files];if(!files.length)return out;
 const found=[];let root='KIT';
 for(const f of files){const rel=f.webkitRelativePath||f.name;
  if(/\.zip$/i.test(f.name)){if(f.size>400e6)throw new Error(f.name+' is over 400 MB. Unzip it and add the folder instead.');prog('Opening '+f.name+'…');await readZip(await f.arrayBuffer(),'',found,0)}
  else if(AUD.test(f.name)){found.push({path:rel,bytes:new Uint8Array(await f.arrayBuffer())});if(f.webkitRelativePath)root=f.webkitRelativePath.split('/')[0]}}
 if(!found.length)throw new Error('No sound files found (wav, mp3, aif, flac, ogg, m4a).');
 found.forEach(f=>f.dur=estDur(f));
 const rate=(A()&&A().ready&&A().ready())?A().rate():44100,note={bad:0},kits=groupKits(found,root).map(k=>({name:k.name,org:organize(k)}));
 for(const k of kits){for(let n=0;n<k.org.banks.length;n++){prog('Sorting '+k.name+' · '+k.org.banks[n].label+'…');const L=await sounds(k.org.banks[n],rate,note);if(!L.length)continue;
   const pads=L.map(({j,a})=>({j,name:a.name,role:a.role,col:a.col,mode:a.mode,choke:a.choke,midi:a.midi,bpm:a.bpm,lb:a.lb,chs:a.chs,sr:a.sr}));
   if(await kitPut({id:'k'+Date.now()+n+Math.random().toString(36).slice(2,5),name:k.name.toUpperCase()+' · '+k.org.banks[n].label,at:Date.now()+n,pads})){out.sounds+=L.length}}
  out.kits++;out.names.push(k.name)}
 out.bad=note.bad;return out}
function open(){mount();S.kits=[];S.msg='';S.busy=false;box().hidden=false;document.body.classList.add('kiOpen');view();return true}
function close(){const b=box();if(b)b.hidden=true;document.body.classList.remove('kiOpen')}
window.BC16_import={open,close,take,ingest,state:()=>S,_tag:tagOf,_group:groupKits,_organize:organize,_readZip:readZip,_est:estDur};
})();
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#kfImp')&&window.BC16_import)BC16_import.open()});
