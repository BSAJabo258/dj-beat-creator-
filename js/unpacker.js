/* BC-16 SMART UNPACKER: opens zips and folders one sound at a time (never the whole thing in memory), listens to each sound,
   labels it by its name AND by how it sounds, skips silence and exact duplicates, and stores it compactly (16-bit, mono when
   both channels match). Packs keep only a small index; the audio itself is fetched when a sound is played or loaded to a pad.
   The listening part is a set of simple measurements (low/high energy, brightness, noisiness, length, pitch). It is a
   best guess for sounds whose names say nothing, so it can be wrong; names always win when they say something. */
(function(){
'use strict';
const A=()=>window.DBC_OS,I=()=>window.BC16_import;
const CATS=[['drums','DRUMS'],['bass','808 / BASS'],['chops','CHOPS & TONES'],['dloops','DRUM LOOPS'],['mloops','MELODY LOOPS'],['vocals','VOCALS'],['fx','FX'],['other','OTHER']];
const CATCOL={kick:'#e03131',snare:'#4c6ef5',hat:'#f59f00',open:'#fab005',perc:'#ae3ec9'};
const SR=44100,MAXDUR=90;
/* ---------- storage ---------- */
let DB=null;
function open(){if(DB)return DB;DB=new Promise((res,rej)=>{try{const r=indexedDB.open('bc16snd',1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('s',{keyPath:'id'});d.createObjectStore('h',{keyPath:'id'})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}});return DB}
const tx=(d,st,mode,fn)=>new Promise((res,rej)=>{const t=d.transaction(st,mode),out=fn(t);t.oncomplete=()=>res(out&&out.result!==undefined?out.result:out);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)});
async function loadHashes(){const d=await open();return new Promise(res=>{const m=new Map(),q=d.transaction('h','readonly').objectStore('h').openCursor();q.onsuccess=()=>{const c=q.result;if(c){m.set(c.value.id,c.value.sid);c.continue()}else res(m)};q.onerror=()=>res(m)})}
async function putSnd(sid,ch,sr,h){const d=await open();await tx(d,['s','h'],'readwrite',t=>{t.objectStore('s').put({id:sid,ch,sr});if(h)t.objectStore('h').put({id:h,sid})})}
async function getSnd(sid){const d=await open();return new Promise(res=>{const q=d.transaction('s','readonly').objectStore('s').get(sid);q.onsuccess=()=>res(q.result||null);q.onerror=()=>res(null)})}
async function gc(refs){const d=await open();const keep=new Set(refs);const dead=[];await new Promise(res=>{const q=d.transaction('s','readonly').objectStore('s').openKeyCursor();q.onsuccess=()=>{const c=q.result;if(c){if(!keep.has(c.key))dead.push(c.key);c.continue()}else res()};q.onerror=()=>res()});
 if(dead.length)await tx(d,['s','h'],'readwrite',t=>{dead.forEach(k=>t.objectStore('s').delete(k));const hs=t.objectStore('h'),q=hs.openCursor();q.onsuccess=()=>{const c=q.result;if(c){if(dead.includes(c.value.sid))c.delete();c.continue()}}});return dead.length}
function toI16(x){const o=new Int16Array(x.length);for(let i=0;i<x.length;i++){const v=x[i];o[i]=v>=1?32767:v<=-1?-32768:Math.round(v*32767)}return o}
function fromI16(a){const o=new Float32Array(a.length);for(let i=0;i<a.length;i++)o[i]=a[i]/32768;return o}
function hashOf(a,n){let h=2166136261>>>0;const step=Math.max(1,Math.floor(a.length/512));for(let i=0;i<a.length;i+=step){h^=a[i]&0xffff;h=Math.imul(h,16777619)>>>0}h^=a.length;h=Math.imul(h,16777619)>>>0;return h.toString(36)+'_'+a.length.toString(36)+'_'+n}
/* ---------- listening ---------- */
function fftMag(x,N){const re=new Float64Array(N),im=new Float64Array(N),L=Math.min(N,x.length);for(let i=0;i<L;i++)re[i]=x[i]*(.5-.5*Math.cos(2*Math.PI*i/(N-1)));
 for(let i=1,j=0;i<N;i++){let b=N>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
 for(let len=2;len<=N;len<<=1){const ang=-2*Math.PI/len,wr=Math.cos(ang),wi=Math.sin(ang),h=len>>1;for(let i=0;i<N;i+=len){let cr=1,ci=0;for(let j=0;j<h;j++){const a=i+j,b=a+h,vr=re[b]*cr-im[b]*ci,vi=re[b]*ci+im[b]*cr;re[b]=re[a]-vr;im[b]=im[a]-vi;re[a]+=vr;im[a]+=vi;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t}}}
 const m=new Float64Array(N>>1);for(let k=0;k<m.length;k++)m[k]=re[k]*re[k]+im[k]*im[k];return m}
function analyze(x,sr){const n=x.length;let pk=0,sq=0;for(let i=0;i<n;i++){const a=Math.abs(x[i]);if(a>pk)pk=a;sq+=x[i]*x[i]}
 let on=0;const th=pk*.1;while(on<n&&Math.abs(x[on])<th)on++;const N=4096,w=x.subarray(on,Math.min(n,on+N)),m=fftMag(w,N);
 let tot=1e-20,cen=0,lo=0,hi=0;for(let k=1;k<m.length;k++){const f=k*sr/N;tot+=m[k];cen+=f*m[k];if(f<150)lo+=m[k];if(f>5000)hi+=m[k]}
 let zc=0;for(let i=1;i<w.length;i++)if((w[i]>=0)!==(w[i-1]>=0))zc++;
 let att=0;for(let i=0;i<n;i++)if(Math.abs(x[i])>=pk*.9){att=i/sr;break}
 const F=Math.max(1,Math.round(sr*.01)),env=[];for(let i=0;i+F<=n;i+=F){let s=0;for(let k=0;k<F;k++)s+=x[i+k]*x[i+k];env.push(Math.sqrt(s/F))}
 let ons=0,last=-9;for(let i=1;i<env.length;i++)if(env[i]>env[i-1]*1.8&&env[i]>pk*.2&&i-last>=4){ons++;last=i}
 return{pk,rms:Math.sqrt(sq/Math.max(1,n)),cen:cen/tot,low:lo/tot,high:hi/tot,zcr:w.length?zc/w.length:0,att,ons,dur:n/sr,on}}
function pitchMidi(x,sr,on){const D=4,n=Math.min(2048,Math.floor((x.length-on)/D));if(n<512)return null;const y=new Float32Array(n);for(let i=0;i<n;i++)y[i]=x[on+200+i*D]||0;const fs=sr/D,minL=Math.floor(fs/1000),maxL=Math.min(n>>1,Math.floor(fs/30));
 let e0=0;for(let i=0;i<n;i++)e0+=y[i]*y[i];if(e0<1e-9)return null;const c=new Float64Array(maxL+2);for(let l=minL;l<=maxL;l++){let s=0;for(let i=0;i+l<n;i++)s+=y[i]*y[i+l];c[l]=s/e0}
 let l=minL;while(l<maxL&&c[l]>=c[l+1])l++;let best=0,bl=0;for(let k=l;k<=maxL;k++)if(c[k]>best){best=c[k];bl=k}
 if(best<.75||!bl)return null;for(let k=Math.max(l,minL+1);k<maxL;k++)if(c[k]>c[k-1]&&c[k]>=c[k+1]&&c[k]>=best*.9){bl=k;break}
 const f=fs/bl;if(f<30||f>1000)return null;return Math.round(69+12*Math.log2(f/440))}
/* decide what an unnamed sound probably is */
function refine(T,F){if(T.cat!=='other')return;const d=F.dur;T.guess=true;
 if(d>=3){T.cat=(F.ons>=d*2&&F.high>.05)?'dloops':'mloops';T.role='loop';return}
 if(F.low>.5&&F.cen<600){if(d<.7){T.cat='drums';T.role='kick'}else{T.cat='bass';T.role='tone'}return}
 if(F.high>.45&&F.cen>5000){T.cat='drums';T.role=d<.22?'hat':'open';return}
 if(F.cen>1200&&F.cen<6000&&F.zcr>.08&&d<1){T.cat='drums';T.role='snare';return}
 if(d<.6){T.cat='drums';T.role='perc';return}
 T.cat='chops';T.role='stab'}
let CTX=null;
async function decode(bytes){CTX=CTX||new OfflineAudioContext(2,1,SR);const ab=await CTX.decodeAudioData(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));const chs=[];for(let c=0;c<Math.min(2,ab.numberOfChannels);c++)chs.push(ab.getChannelData(c).slice());return{chs,dur:ab.duration,sr:ab.sampleRate}}
const lbOf=(dur,bpm)=>{if(!bpm)return 0;const b=dur*bpm/60,r=[1,2,3,4,6,8,12,16,24,32].reduce((p,c)=>Math.abs(c-b)<Math.abs(p-b)?c:p);return Math.abs(r-b)/r<.06?r:0};
const sizeDur=f=>{const s=f.size||0;if(/\.wave?$/i.test(f.path))return s/(44100*4);if(/\.mp3$/i.test(f.path))return s/16000;return s/40000};
/* ---------- the run ---------- */
async function run(items,o){o=o||{};const prog=o.prog||(()=>{}),out={kits:0,sounds:0,bad:0,dups:0,skipped:0,guessed:0,names:[]};items=[...items];if(!items.length||!I())return out;
 items.forEach(f=>{f.dur=sizeDur(f)});const kits=I()._group(items,o.root||'KIT');const hashes=await loadHashes();let done=0;const total=items.length,t0=performance.now();let n=0;
 for(const k of kits){const metas=[],seen=new Set();
  for(const f of k.files){done++;if(done%8===0||done===total){prog('Unpacking “'+k.name+'”: '+done+' of '+total+' sounds'+(out.dups?' · '+out.dups+' duplicates skipped':''));await new Promise(r=>setTimeout(r,0))}
   let bytes,d;try{bytes=await f.read();d=await decode(bytes)}catch(e){out.bad++;continue}finally{bytes=null}
   if(!d||!d.chs.length||!d.chs[0].length||d.dur<.01||d.dur>MAXDUR){out.skipped++;continue}
   const F=analyze(d.chs[0],d.sr);if(F.pk<.002){out.skipped++;continue}
   const T=I()._tag({path:f.path,dur:d.dur}),T0=I()._tag({path:f.path,dur:0});if(T0.cat==='other'){T.cat='other';T.role='perc'}refine(T,F);if(T.guess)out.guessed++;
   let mid=T.midi;if(mid==null&&(T.cat==='bass'||T.cat==='chops')&&d.dur<6){try{const p=pitchMidi(d.chs[0],d.sr,F.on);if(p!=null&&p>=24&&p<=96)mid=p}catch(e){}}
   let chs=d.chs;if(chs.length>1){let mx=0;for(let i=0;i<chs[0].length;i+=7){const v=Math.abs(chs[0][i]-chs[1][i]);if(v>mx)mx=v}if(mx<.002)chs=[chs[0]]}
   const i16=chs.map(toI16),h=hashOf(i16[0],i16.length);if(seen.has(h)){out.dups++;continue}seen.add(h);
   let sid=hashes.get(h);if(!sid){sid='w'+(Date.now().toString(36))+(n++).toString(36)+Math.random().toString(36).slice(2,5);try{await putSnd(sid,i16,d.sr,h);hashes.set(h,sid)}catch(e){out.bad++;if(/quota/i.test(String(e&&e.name||e))){out.full=true;break}continue}}
   const m={name:T.name.toUpperCase().slice(0,22),role:T.role,cat:T.cat,sid,sr:d.sr,dur:d.dur,bpm:null};
   if(CATCOL[T.role])m.col=CATCOL[T.role];if(T.role==='hat'||T.role==='open')m.choke=1;
   if(T.role==='loop'){m.mode='loop';const lb=lbOf(d.dur,T.bpm);if(lb){m.bpm=T.bpm;m.lb=lb}}
   else if(T.role==='long'||T.cat==='fx'||T.cat==='vocals')m.mode='one';
   else if(T.cat==='bass'||T.cat==='chops'){if(mid!=null)m.midi=mid;m.mode='gate'}
   if(!m.bpm)delete m.bpm;metas.push(m)}
  if(!metas.length){continue}
  const ord={kick:0,snare:1,hat:2,open:3,perc:4},by={};CATS.forEach(([c])=>by[c]=[]);metas.forEach(m=>by[m.cat].push(m));
  by.drums.sort((a,b)=>(ord[a.role]??9)-(ord[b.role]??9)||a.name.localeCompare(b.name));['bass','chops','dloops','mloops','vocals','fx','other'].forEach(c=>by[c].sort((a,b)=>(a.bpm||0)-(b.bpm||0)||a.name.localeCompare(b.name)));
  let bi=0;const at=Date.now();for(const[c,label]of CATS){const L=by[c];for(let i=0;i<L.length;i+=16){const chunk=L.slice(i,i+16);chunk.forEach((m,j)=>{m.j=j;delete m.cat});
    await kitPut({id:'k'+at+'_'+(bi++)+Math.random().toString(36).slice(2,5),name:k.name.toUpperCase()+' · '+label+(L.length>16?' '+(i/16+1):''),at:at+bi,pads:chunk});out.sounds+=chunk.length}}
  out.kits++;out.names.push(k.name);if(out.full)break}
 out.seconds=Math.round((performance.now()-t0)/1000);return out}
function kitPut(k){return new Promise(res=>{try{const r=indexedDB.open('bc16packs',1);r.onupgradeneeded=()=>r.result.createObjectStore('k',{keyPath:'id'});r.onsuccess=()=>{const t=r.result.transaction('k','readwrite');t.objectStore('k').put(k);t.oncomplete=()=>res(true);t.onerror=()=>res(false)};r.onerror=()=>res(false)}catch(e){res(false)}})}
/* browser files: zips are opened with the existing reader (one zip at a time), folders and loose files are read lazily */
async function fromFiles(files,prog){files=[...files];const AUD=/\.(wav|wave|mp3|aif|aiff|flac|ogg|m4a|aac)$/i,tot={kits:0,sounds:0,bad:0,dups:0,skipped:0,guessed:0,names:[]};
 const add=r=>{for(const k in tot){if(Array.isArray(tot[k]))tot[k].push(...(r[k]||[]));else tot[k]+=r[k]||0}if(r.full)tot.full=true};
 const loose=[];let root='KIT';
 for(const f of files){if(/\.zip$/i.test(f.name)){if(f.size>400e6){tot.bad++;tot.big=(tot.big||[]).concat(f.name);continue}prog&&prog('Opening '+f.name+'…');const found=[];await I()._readZip(await f.arrayBuffer(),'',found,0);
   add(await run(found.map(x=>({path:x.path,size:x.bytes.length,read:async()=>x.bytes})),{prog,root:f.name.replace(/\.zip$/i,'')}))}
  else if(AUD.test(f.name)){loose.push({path:f.webkitRelativePath||f.name,size:f.size,read:async()=>new Uint8Array(await f.arrayBuffer())});if(f.webkitRelativePath)root=f.webkitRelativePath.split('/')[0]}}
 if(loose.length)add(await run(loose,{prog,root}));return tot}
window.BC16_unpack={run,fromFiles,getSnd,putSnd,gc,fromI16,toI16,_analyze:analyze,_pitch:pitchMidi,_refine:refine,_hash:hashOf};
})();
