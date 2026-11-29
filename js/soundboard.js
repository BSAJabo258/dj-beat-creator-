/* BC-16 DJ SOUNDBOARD (SF-16): 64 live sounds in 4 banks. Everything is synthesized in the app (no samples, no downloads),
   so it works offline, goes through the same master as the pads (REC captures it), and any sound can be sent to the slice bin
   and loaded onto a pad. These are original stand-ins for the sounds people use everywhere today (air horn, fog horn,
   vine-boom hit, scratches, claps, risers, drops), not copies of any recording. */
(()=>{
"use strict";
const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const NB=new WeakMap();
function nbuf(c){let b=NB.get(c);if(!b){b=c.createBuffer(1,c.sampleRate*3,c.sampleRate);const d=b.getChannelData(0);let x=22222;for(let i=0;i<d.length;i++){x=(x*1664525+1013904223)>>>0;d[i]=x/2147483648-1}NB.set(c,b)}return b}
const G=(c,o,t,a,d,v)=>{const g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,v),t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d);g.connect(o);return g};
/* tone: type, start/end frequency, attack, decay (seconds), volume, optional lowpass */
function T(c,o,t,ty,f0,f1,a,d,v,lp,det){const s=c.createOscillator();s.type=ty;s.frequency.setValueAtTime(f0,t);if(f1&&f1!==f0)s.frequency.exponentialRampToValueAtTime(Math.max(15,f1),t+a+d);if(det)s.detune.value=det;
 let dst=G(c,o,t,a,d,v);if(lp){const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=lp;f.connect(dst);dst=f}s.connect(dst);s.start(t);s.stop(t+a+d+.05);return s}
/* noise: filter type, start/end frequency, attack, decay, volume, Q */
function N(c,o,t,ft,f0,f1,a,d,v,q){const s=c.createBufferSource();s.buffer=nbuf(c);s.loop=true;const f=c.createBiquadFilter();f.type=ft;f.frequency.setValueAtTime(f0,t);if(f1)f.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+a+d);f.Q.value=q||1;s.connect(f);f.connect(G(c,o,t,a,d,v));s.start(t,Math.random()*1.5);s.stop(t+a+d+.05)}
/* voice-like: a buzzing source through three vowel resonances */
function V(c,o,t,dur,f0,f1,fm,v,att){const s=c.createOscillator();s.type='sawtooth';s.frequency.setValueAtTime(f0,t);s.frequency.linearRampToValueAtTime(f1,t+dur);const g=G(c,o,t,att||.03,dur,v);fm.forEach((f,i)=>{const b=c.createBiquadFilter();b.type='bandpass';b.frequency.value=f;b.Q.value=7+i*2;const k=c.createGain();k.gain.value=[1,.7,.35][i];s.connect(b);b.connect(k);k.connect(g)});s.start(t);s.stop(t+dur+(att||.03)+.1)}
const clap=(c,o,t,v)=>{v=v||.5;for(let i=0;i<4;i++)N(c,o,t+i*.011,'bandpass',1400+i*120,0,.001,.02,v*.8,1.2);N(c,o,t+.04,'bandpass',1500,900,.002,.16,v*.55,1)};
const snare=(c,o,t,v)=>{v=v||.5;T(c,o,t,'triangle',210,150,.001,.1,v*.7);N(c,o,t,'highpass',1800,0,.001,.16,v*.8)};
const kick=(c,o,t,v,len)=>{T(c,o,t,'sine',160,42,.001,len||.35,v||.9)};
const hat=(c,o,t,d,v)=>N(c,o,t,'highpass',7500,0,.001,d||.05,v||.35);
const scr=(c,o,t,pts,v)=>{const s=c.createOscillator();s.type='sawtooth';let x=t;s.frequency.setValueAtTime(pts[0][1],x);pts.forEach(([dt,f])=>{x+=dt;s.frequency.linearRampToValueAtTime(f,x)});const b=c.createBiquadFilter();b.type='bandpass';b.frequency.value=1700;b.Q.value=2.5;const g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v||.35,t+.02);g.gain.setValueAtTime(v||.35,x-.03);g.gain.linearRampToValueAtTime(.0001,x);s.connect(b);b.connect(g);g.connect(o);s.start(t);s.stop(x+.05);N(c,o,t,'bandpass',2200,3000,.01,x-t,.12,3)};
const D=[];const add=(b,n,tag,dur,fn)=>D.push({b,n,tag,dur,fn});
/* BANK A · VIRAL */
add(0,'AIR HORN','STAB',1.9,(c,o,t)=>{[[0,.3],[.34,.3],[.68,1]].forEach(([dt,l])=>[466,587,698].forEach((f,i)=>{T(c,o,t+dt,'sawtooth',f*1.01,f*.97,.012,l,.16,3200,i*4-4)}))});
add(0,'FOG HORN','LOW',3.2,(c,o,t)=>{[98,147,49].forEach((f,i)=>T(c,o,t,i===2?'sine':'sawtooth',f,f*1.02,.35,2.3,i===2?.4:.2,420));N(c,o,t,'lowpass',300,0,.4,2.2,.08)});
add(0,'BOOM HIT','VINE',1.6,(c,o,t)=>{T(c,o,t,'sine',130,36,.002,.55,.95);T(c,o,t,'sine',62,40,.002,1.1,.6);N(c,o,t,'lowpass',500,80,.002,.4,.35)});
add(0,'SCRATCH','VINYL',.7,(c,o,t)=>scr(c,o,t,[[.12,600],[.1,2400],[.08,300],[.14,2800],[.1,700]]));
add(0,'TAPE STOP','STOP',1.2,(c,o,t)=>{T(c,o,t,'sawtooth',520,28,.005,.95,.3,2000);N(c,o,t,'lowpass',2500,100,.005,.9,.06)});
add(0,'OOF','VOICE',.7,(c,o,t)=>V(c,o,t,.34,210,110,[450,800,2500],.55));
add(0,'BRUH','VOICE',.9,(c,o,t)=>{N(c,o,t,'bandpass',900,0,.002,.05,.25,2);V(c,o,t+.05,.55,150,92,[520,1050,2400],.6)});
add(0,'AYYY','VOICE',.8,(c,o,t)=>{V(c,o,t,.3,200,250,[560,1800,2500],.5);V(c,o,t+.28,.3,250,210,[300,2200,3000],.45)});
add(0,'DUN DUN DUN','TENSION',2.8,(c,o,t)=>{[0,.5,1].forEach((dt,i)=>{T(c,o,t+dt,'sine',65,50,.005,i===2?1.5:.4,.8);T(c,o,t+dt,'sawtooth',130,120,.01,i===2?1.4:.35,.22,700)})});
add(0,'BA-DUM-TSS','RIMSHOT',1.4,(c,o,t)=>{kick(c,o,t,.7);snare(c,o,t+.2,.6);N(c,o,t+.55,'highpass',5000,0,.002,.8,.4)});
add(0,'BRASS HIT','ORCH',1.4,(c,o,t)=>{[110,138,165,220,277].forEach(f=>T(c,o,t,'sawtooth',f,f*.99,.02,.9,.13,1800));N(c,o,t,'lowpass',2500,300,.005,.5,.15)});
add(0,'WRONG BUZZER','FAIL',1.2,(c,o,t)=>{T(c,o,t,'sawtooth',150,150,.005,.9,.35,900);T(c,o,t,'square',155,155,.005,.9,.2,900)});
add(0,'DING!','CORRECT',1.6,(c,o,t)=>{[1318,1976].forEach((f,i)=>T(c,o,t+i*.09,'sine',f,f,.002,1.2,.45))});
add(0,'SAD TROMBONE','FAIL',2.7,(c,o,t)=>{[[0,233,.4],[.5,220,.4],[1,208,.4],[1.5,196,.9]].forEach(([dt,f,l],i)=>T(c,o,t+dt,'sawtooth',f,i===3?f*.82:f,.04,l,.3,900))});
add(0,'LEVEL UP','8-BIT',1.1,(c,o,t)=>{[523,659,784,1047,1319].forEach((f,i)=>T(c,o,t+i*.08,'square',f,f,.003,.12+(i===4?.4:0),.12,4000))});
add(0,'CRICKETS','AWKWARD',2.4,(c,o,t)=>{for(let k=0;k<6;k++)for(let i=0;i<4;i++)T(c,o,t+k*.38+i*.045,'sine',4300,4300,.004,.03,.05)});
/* BANK B · CLAPS & HITS */
add(1,'CLAP','808',.5,(c,o,t)=>clap(c,o,t,.6));
add(1,'STACK CLAP','FAT',.8,(c,o,t)=>{clap(c,o,t,.5);clap(c,o,t+.004,.45);snare(c,o,t,.3);N(c,o,t+.05,'bandpass',1000,500,.01,.35,.25,.8)});
add(1,'SNAP','FINGER',.3,(c,o,t)=>{N(c,o,t,'bandpass',3800,0,.001,.05,.6,3);T(c,o,t,'sine',1900,900,.001,.04,.3)});
add(1,'CROWD CLAP','ROOM',1.4,(c,o,t)=>{for(let i=0;i<46;i++)N(c,o,t+Math.random()*1.1,'bandpass',1000+Math.random()*1800,0,.001,.03,.09+Math.random()*.05,1)});
add(1,'SLOW CLAP','AWKWARD',4,(c,o,t)=>{[0,.7,1.3,1.8,2.2,2.55,2.85,3.1].forEach((dt,i)=>clap(c,o,t+dt,.25+i*.05))});
add(1,'STOMP','FEET',.6,(c,o,t)=>{T(c,o,t,'sine',95,38,.001,.25,.9);N(c,o,t,'lowpass',500,100,.001,.12,.4)});
add(1,'RIM SHOT','CRACK',.4,(c,o,t)=>{T(c,o,t,'sine',820,780,.001,.03,.5);N(c,o,t,'bandpass',2200,0,.001,.06,.5,1.5)});
add(1,'COWBELL','METAL',.7,(c,o,t)=>{[560,845].forEach(f=>T(c,o,t,'square',f,f,.001,.35,.14,1400))});
add(1,'HI-HAT','CLOSED',.2,(c,o,t)=>hat(c,o,t,.05,.45));
add(1,'OPEN HAT','OPEN',.6,(c,o,t)=>{hat(c,o,t,.4,.4)});
add(1,'SNARE ROLL','BUILD',1.9,(c,o,t)=>{let x=0,g=.2;for(let i=0;i<22;i++){snare(c,o,t+x,.2+i*.02);x+=Math.max(.045,.14-i*.006)}});
add(1,'808 KICK','SUB',1.4,(c,o,t)=>{kick(c,o,t,.95,.9);T(c,o,t,'sine',48,44,.01,1,.5)});
add(1,'808 SLIDE','GLIDE',1.4,(c,o,t)=>{T(c,o,t,'sine',55,110,.01,1.1,.7)});
add(1,'SHAKER','SHH',.7,(c,o,t)=>{N(c,o,t,'highpass',6500,0,.06,.1,.3);N(c,o,t+.2,'highpass',6500,0,.04,.16,.25)});
add(1,'TAMBOURINE','JINGLE',.6,(c,o,t)=>{N(c,o,t,'highpass',5000,0,.002,.2,.3);[4200,5600,7300].forEach(f=>T(c,o,t,'square',f,f,.001,.18,.03))});
add(1,'FINGER CLICK X4','COUNT',1.2,(c,o,t)=>{for(let i=0;i<4;i++){N(c,o,t+i*.28,'bandpass',3000,0,.001,.04,.5,3);T(c,o,t+i*.28,'sine',1500,700,.001,.04,.25)}});
/* BANK C · DJ FX */
add(2,'SCRATCH 2','BABY',.9,(c,o,t)=>scr(c,o,t,[[.18,200],[.12,2200],[.18,150],[.12,2000],[.2,100]]));
add(2,'SCRATCH 3','CHIRP',.7,(c,o,t)=>scr(c,o,t,[[.06,3000],[.05,300],[.06,3200],[.05,250],[.06,2800],[.08,600]]));
add(2,'BACKSPIN','SPIN',1.6,(c,o,t)=>{scr(c,o,t,[[.05,300],[.5,3800],[.9,120]],.4)});
add(2,'REWIND','REV',1.2,(c,o,t)=>{T(c,o,t,'sawtooth',90,2600,.02,.8,.25,3500);N(c,o,t,'bandpass',500,6000,.02,.8,.2,1)});
add(2,'SIREN','WAIL',2.8,(c,o,t)=>{const s=c.createOscillator();s.type='sine';let x=t;s.frequency.setValueAtTime(650,t);for(let i=0;i<4;i++){s.frequency.linearRampToValueAtTime(1250,x+.35);s.frequency.linearRampToValueAtTime(650,x+.7);x+=.7}const g=G(c,o,t,.02,2.7,.25);s.connect(g);s.start(t);s.stop(t+3)});
add(2,'LASER','ZAP',.6,(c,o,t)=>T(c,o,t,'sawtooth',3000,90,.001,.4,.3,5000));
add(2,'ZAP DOWN','DROP',.6,(c,o,t)=>T(c,o,t,'square',1400,50,.001,.3,.22,3000));
add(2,'SWEEP UP','NOISE',1.9,(c,o,t)=>N(c,o,t,'bandpass',200,9000,1.3,.4,.4,2));
add(2,'SWEEP DOWN','NOISE',1.9,(c,o,t)=>N(c,o,t,'bandpass',9000,200,.05,1.6,.4,2));
add(2,'WHITE RISER','NOISE',2.4,(c,o,t)=>N(c,o,t,'highpass',400,6000,2,.3,.35,.7));
add(2,'GLITCH','DIGITAL',.9,(c,o,t)=>{for(let i=0;i<10;i++)T(c,o,t+i*.07,'square',[180,420,1200,240,900][i%5],i%2?70:170,.001,.05,.12,3000)});
add(2,'STUTTER','CHOP',.9,(c,o,t)=>{for(let i=0;i<8;i++)T(c,o,t+i*.06,'sawtooth',330,330,.001,.05,.2,1500)});
add(2,'VINYL CRACKLE','OLD',1.8,(c,o,t)=>{for(let i=0;i<60;i++)N(c,o,t+((i*37)%60)/60*1.6,'highpass',2500+((i*53)%30)*100,0,.0005,.006,.12+((i*17)%10)*.015,1)});
add(2,'DJ HORN','REGGAE',1.4,(c,o,t)=>{[0,.28,.56].forEach((dt,i)=>{T(c,o,t+dt,'sawtooth',340-i*20,300-i*20,.01,.22+(i===2?.4:0),.25,1800)})});
add(2,'WOBBLE','BASS',2.2,(c,o,t)=>{const s=c.createOscillator();s.type='sawtooth';s.frequency.value=55;const f=c.createBiquadFilter();f.type='lowpass';f.Q.value=9;f.frequency.value=500;const l=c.createOscillator(),lg=c.createGain();l.frequency.value=4;lg.gain.value=420;l.connect(lg);lg.connect(f.frequency);const g=G(c,o,t,.02,2.1,.35);s.connect(f);f.connect(g);s.start(t);l.start(t);s.stop(t+2.3);l.stop(t+2.3)});
add(2,'SUB DROP','LOW',2,(c,o,t)=>T(c,o,t,'sine',90,28,.01,1.7,.9));
/* BANK D · BUILD & DROP */
add(3,'RISER 4S','BUILD',4.6,(c,o,t)=>{N(c,o,t,'bandpass',250,9000,3.6,.4,.4,1.5);T(c,o,t,'sawtooth',90,900,3.6,.4,.14,2500)});
add(3,'RISER 2S','BUILD',2.6,(c,o,t)=>{N(c,o,t,'bandpass',300,8000,1.8,.3,.4,1.5);T(c,o,t,'sawtooth',110,700,1.8,.3,.12,2500)});
add(3,'DOWNLIFTER','FALL',2.4,(c,o,t)=>{N(c,o,t,'bandpass',8000,150,.02,2.2,.4,1.5)});
add(3,'IMPACT','HIT',2.4,(c,o,t)=>{T(c,o,t,'sine',70,28,.002,1.6,1);N(c,o,t,'lowpass',1500,80,.002,.8,.5)});
add(3,'BIG BOOM','BOOM',3,(c,o,t)=>{kick(c,o,t,1,1.2);N(c,o,t,'lowpass',900,60,.002,2.2,.45)});
add(3,'REVERSE CRASH','SWELL',2.4,(c,o,t)=>{N(c,o,t,'highpass',800,6000,2.1,.06,.4,.7)});
add(3,'CRASH','CYMBAL',2.6,(c,o,t)=>{N(c,o,t,'highpass',5000,0,.002,2.3,.5,.6)});
add(3,'TOM FILL','DRUMS',1.4,(c,o,t)=>{[230,190,155,120].forEach((f,i)=>T(c,o,t+i*.15,'sine',f*1.3,f,.001,.3,.75))});
add(3,'SNARE BUILD','BUILD',3.2,(c,o,t)=>{let x=0;for(let i=0;i<30;i++){snare(c,o,t+x,.15+i*.02);x+=Math.max(.04,.16-i*.005)}});
add(3,'808 DROP','DROP',2.4,(c,o,t)=>{T(c,o,t,'sine',200,38,.005,1.6,.95);T(c,o,t,'sine',45,40,.05,1.9,.5)});
add(3,'BASS DROP','DROP',2.6,(c,o,t)=>{T(c,o,t,'sawtooth',55,40,.01,2.2,.4,380);T(c,o,t,'sine',55,38,.01,2.2,.6)});
add(3,'CHOIR AH','PAD',3.6,(c,o,t)=>{[220,277,330,440].forEach(f=>V(c,o,t,2.6,f,f*1.005,[730,1090,2440],.16,.9))});
add(3,'CROWD CHEER','HYPE',3,(c,o,t)=>{N(c,o,t,'bandpass',1800,2600,.6,2,.4,.8);for(let i=0;i<9;i++)V(c,o,t+Math.random()*1.6,.5,260+Math.random()*200,300+Math.random()*250,[700,1200,2500],.1)});
add(3,'CROWD OOH','HYPE',2,(c,o,t)=>{for(let i=0;i<6;i++)V(c,o,t+Math.random()*.15,1.3,200+i*30,300+i*40,[350,800,2400],.1,.3)});
add(3,'HEARTBEAT','SUSPENSE',3,(c,o,t)=>{for(let i=0;i<3;i++){T(c,o,t+i*.9,'sine',70,45,.005,.14,.8);T(c,o,t+i*.9+.22,'sine',62,40,.005,.14,.6)}});
add(3,'ALARM','PULSE',2.4,(c,o,t)=>{for(let i=0;i<6;i++)T(c,o,t+i*.38,'square',880,880,.004,.2,.14,2500)});
const BANKS=[['VIRAL','#ff5a3d'],['CLAPS & HITS','#ffb020'],['DJ FX','#35e0ff'],['BUILD & DROP','#ff4fd8'],['MY CLIPS','#7dff6a']];
const KEYS=['1','2','3','4','q','w','e','r','a','s','d','f','z','x','c','v'];
const S={bank:0,ctx:null,out:null,last:null,on:{},lvl:.9,duck:1,edit:false,sel:-1,strm:false};
/* ---- MY CLIPS: the streamer's own sound files, saved on this device ---- */
const CL=Array.from({length:16},()=>null),PL={};let clDB=null;
function idb(){return clDB||(clDB=new Promise((ok,no)=>{const r=indexedDB.open('bc16clips',1);r.onupgradeneeded=()=>r.result.createObjectStore('c');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}))}
async function idbPut(k,v){const d=await idb();return new Promise((ok,no)=>{const t=d.transaction('c','readwrite');t.objectStore('c').put(v,k);t.oncomplete=ok;t.onerror=()=>no(t.error)})}
async function idbDel(k){const d=await idb();return new Promise(ok=>{const t=d.transaction('c','readwrite');t.objectStore('c').delete(k);t.oncomplete=ok})}
async function idbAll(){const d=await idb();return new Promise(ok=>{const o={},rq=d.transaction('c').objectStore('c').openCursor();rq.onsuccess=()=>{const c=rq.result;if(c){o[c.key]=c.value;c.continue()}else ok(o)};rq.onerror=()=>ok(o)})}
async function decode(rec){const c=ctx();const ab=await rec.blob.arrayBuffer();return await new Promise((ok,no)=>c.decodeAudioData(ab,ok,no))}
async function loadClips(){try{const all=await idbAll();for(const k in all){const i=+k,r=all[k];if(i>=0&&i<16&&r&&r.blob){try{CL[i]={name:r.name,mode:r.mode||'shot',vol:r.vol==null?1:r.vol,blob:r.blob,buf:await decode(r)}}catch(e){CL[i]={name:r.name,mode:r.mode||'shot',vol:1,blob:r.blob,buf:null,bad:true}}}}}catch(e){console.error(e)}if(S.bank===4)render()}
async function addClip(i,file){if(!file||!/^audio\/|\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i.test(file.type+file.name)){toast('That file is not audio. Use MP3, WAV, OGG or M4A.');return}
 if(file.size>25e6){toast('That clip is over 25 MB. Trim it first.');return}
 const rec={name:file.name.replace(/\.[^.]+$/,'').slice(0,22),mode:'shot',vol:1,blob:file};try{rec.buf=await decode(rec)}catch(e){toast('Could not read '+file.name+'. Try an MP3 or WAV.');return}
 if(rec.buf.duration>60)toast('Long clip: '+Math.round(rec.buf.duration)+'s. Pads work best under 15 seconds.');
 CL[i]=rec;await idbPut(i,{name:rec.name,mode:rec.mode,vol:rec.vol,blob:file});render();return rec}
async function addMany(i0,files){let i=i0,n=0;for(const f of files){while(i<16&&CL[i])i++;if(i>=16){toast('Bank full. '+n+' loaded. Remove one to add more.');return}if(await addClip(i,f))n++;i++}if(n)toast(n+' clip'+(n>1?'s':'')+' loaded.')}
function saveMeta(i){const c=CL[i];if(c)idbPut(i,{name:c.name,mode:c.mode,vol:c.vol,blob:c.blob})}
function stopClip(i){const p=PL[i];if(!p)return;try{p.s.stop()}catch(e){}try{p.g.disconnect()}catch(e){}delete PL[i];const b=document.querySelector('#sbd [data-i="'+i+'"]');if(b)b.classList.remove('live')}
function clipDown(i){const c=CL[i];if(!c)return pickFile(i);if(c.bad||!c.buf){toast('This clip could not be decoded. Replace it.');return}
 if(S.edit){S.sel=i;edPanel();return}
 const x=ctx();if(PL[i]&&c.mode==='loop'){stopClip(i);return}stopClip(i);
 const s=x.createBufferSource();s.buffer=c.buf;s.loop=c.mode==='loop';const g=x.createGain();g.gain.value=c.vol;s.connect(g);g.connect(bus(x));s.start(x.currentTime+.005);PL[i]={s,g};
 s.onended=()=>{if(PL[i]&&PL[i].s===s){delete PL[i];const b=document.querySelector('#sbd [data-i="'+i+'"]');if(b)b.classList.remove('live')}};
 const b=document.querySelector('#sbd [data-i="'+i+'"]');if(b){b.classList.remove('hit');void b.offsetWidth;b.classList.add('hit','live')}
 S.last={n:c.name};const st=$('sbdNow');if(st)st.textContent='▶ '+c.name+'  ·  '+({shot:'ONE-SHOT',loop:'LOOP — tap again to stop',hold:'HOLD — plays while pressed'}[c.mode])}
function clipUp(i){const c=CL[i];if(c&&c.mode==='hold')stopClip(i)}
function pickFile(i){const f=document.createElement('input');f.type='file';f.accept='audio/*';f.multiple=true;f.onchange=()=>addMany(i,[...f.files]);f.click()}
function edPanel(){let e=$('sbdEd');if(!e){e=document.createElement('div');e.id='sbdEd';$('sbd').appendChild(e)}const c=CL[S.sel];if(!c){e.remove();return}
 e.innerHTML='<b>EDIT PAD '+(S.sel+1)+'</b><input id="edN" maxlength="22" value="'+esc(c.name)+'"><button id="edM">'+({shot:'ONE-SHOT',loop:'LOOP',hold:'HOLD'}[c.mode])+'</button><label>VOL <input id="edV" type="range" min="0" max="2" step=".05" value="'+c.vol+'"></label><button id="edT">▶ TEST</button><button id="edR">REPLACE</button><button id="edD" class="d">REMOVE</button><button id="edX">DONE</button>';
 e.querySelector('#edN').oninput=ev=>{c.name=ev.target.value;saveMeta(S.sel);const b=document.querySelector('#sbd [data-i="'+S.sel+'"] b');if(b)b.textContent=c.name};
 e.querySelector('#edM').onclick=()=>{c.mode={shot:'loop',loop:'hold',hold:'shot'}[c.mode];saveMeta(S.sel);edPanel();render()};
 e.querySelector('#edV').oninput=ev=>{c.vol=+ev.target.value;saveMeta(S.sel);if(PL[S.sel])PL[S.sel].g.gain.value=c.vol};
 e.querySelector('#edT').onclick=()=>{const m=S.edit;S.edit=false;clipDown(S.sel);S.edit=m;if(c.mode==='hold')setTimeout(()=>stopClip(S.sel),1500)};
 e.querySelector('#edR').onclick=()=>{const i=S.sel,f=document.createElement('input');f.type='file';f.accept='audio/*';f.onchange=()=>{stopClip(i);addClip(i,f.files[0]).then(()=>edPanel())};f.click()};
 e.querySelector('#edD').onclick=async()=>{stopClip(S.sel);CL[S.sel]=null;await idbDel(S.sel);S.sel=-1;e.remove();render()};
 e.querySelector('#edX').onclick=()=>{S.sel=-1;e.remove()}}
/* ---- mic duck: pads dip under your voice so chat hears you ---- */
let mic=null;
async function duckToggle(){const b=$('sbdDuck');if(mic){clearInterval(mic.t);mic.st.getTracks().forEach(t=>t.stop());mic=null;S.duck=1;setVol();if(b){b.classList.remove('on');b.textContent='MIC DUCK'}toast('Mic duck off.');return}
 try{const st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});const c=ctx(),src=c.createMediaStreamSource(st),an=c.createAnalyser();an.fftSize=512;src.connect(an);const d=new Float32Array(512);
  mic={st,t:setInterval(()=>{an.getFloatTimeDomainData(d);let r=0;for(let k=0;k<512;k++)r+=d[k]*d[k];r=Math.sqrt(r/512);const want=r>.035?.22:1;if(want!==S.duck){S.duck=want;setVol()}},60)};
  if(b){b.classList.add('on');b.textContent='MIC DUCK ON'}toast('Pads dip while you talk.')}catch(e){toast('Mic blocked. Allow microphone access to use duck.')}}
function setVol(){if(S.out&&S.ctx)S.out.gain.setTargetAtTime(S.lvl*S.duck,S.ctx.currentTime,.05)}
let wl=null;async function wake(on){try{if(on&&navigator.wakeLock){wl=await navigator.wakeLock.request('screen')}else if(wl){wl.release();wl=null}}catch(e){}}
function stream(on){S.strm=on==null?!S.strm:on;const o=$('sbd');if(!o)return;o.classList.toggle('strm',S.strm);const b=$('sbdStrm');if(b){b.classList.toggle('on',S.strm);b.textContent=S.strm?'● ON AIR':'STREAM MODE'}wake(S.strm);toast(S.strm?'Stream mode: big pads, screen stays awake. Capture this tab or app audio in OBS.':'Stream mode off.')}
function ctx(){let c=null;try{c=typeof ac!=='undefined'?ac:null}catch(e){}if(!c){if(!S.own){const C=window.AudioContext||window.webkitAudioContext;S.own=new C()}c=S.own}if(c.state==='suspended')c.resume();return c}
function bus(c){if(S.ctx!==c||!S.out){S.ctx=c;S.out=c.createGain();S.out.gain.value=S.lvl*S.duck;const lim=c.createDynamicsCompressor();lim.threshold.value=-8;lim.knee.value=6;lim.ratio.value=14;lim.attack.value=.002;lim.release.value=.12;S.out.connect(lim);lim.connect(c.destination)}return S.out}
function hit(i){if(S.bank===4)return clipDown(i);const d=D.filter(x=>x.b===S.bank)[i];if(!d)return;const c=ctx();try{let dst=bus(c);if(d.trim&&d.trim!==1){dst=c.createGain();dst.gain.value=d.trim;dst.connect(bus(c))}d.fn(c,dst,c.currentTime+.005)}catch(e){console.error(e)}S.last=d;const b=document.querySelector('#sbd [data-i="'+i+'"]');if(b){b.classList.remove('hit');void b.offsetWidth;b.classList.add('hit')}
 const st=$('sbdNow');if(st)st.textContent='▶ '+d.n+'  ·  '+d.tag}
function kill(){for(const k in PL)stopClip(k);try{if(S.out){S.out.disconnect();S.out=null}}catch(e){}const st=$('sbdNow');if(st)st.textContent='All sounds stopped.'}
async function renderBuf(d,meas){const sr2=(typeof sr!=='undefined'&&sr)||44100,n=Math.ceil(d.dur*sr2),oc=new OfflineAudioContext(2,n,sr2);const m=oc.createGain();m.gain.value=(meas?1:S.lvl)*(meas?1:(d.trim||1));m.connect(oc.destination);d.fn(oc,m,.005);const b=await oc.startRendering();const cl=a=>{const x=a.slice();if(!meas)for(let i=0;i<x.length;i++)x[i]=Math.max(-.98,Math.min(.98,x[i]));return x};return[cl(b.getChannelData(0)),cl(b.getChannelData(1))]}
/* level every sound to the same loudness once, so a quiet cricket and a boom hit feel equal on the pads */
let levelled=false;async function level(){if(levelled)return;levelled=true;try{for(const d of D){const[L]=await renderBuf(d,true);let pk=0;for(let i=0;i<L.length;i++){const a=Math.abs(L[i]);if(a>pk)pk=a}d.trim=pk>.001?Math.min(8,.8/pk):1;await new Promise(r=>setTimeout(r,0))}}catch(e){levelled=false}}
async function toBin(all){const api=window.DBC_OS;if(!api||!api.bin){toast('Load a song first, then send sounds to the slice bin.');return}
 const list=all?D.filter(x=>x.b===S.bank):(S.last?[S.last]:[]);if(!list.length){toast('Tap a sound first, then send it.');return}
 for(const d of list){const[L,R]=await renderBuf(d);api.bin(d.n.replace(/[^\w]+/g,'_'),L,R,true)}
 toast(list.length+' sound'+(list.length>1?'s':'')+' sent to the slice bin. Open SAMPLER → LIBRARY, then tap one and tap a pad to load it.')}
const toast=m=>{const e=$('sbdToast');if(!e)return;e.textContent=m;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),4200)};
function render(){const o=$('sbd');if(!o)return;const cur=BANKS[S.bank];o.style.setProperty('--bc',cur[1]);
 o.querySelector('.sbdTabs').innerHTML=BANKS.map((b,i)=>'<button data-b="'+i+'" style="--bc:'+b[1]+'"'+(i===S.bank?' class="on"':'')+'>'+b[0]+'</button>').join('');
 if(S.bank===4){o.querySelector('.sbdGrid').innerHTML=CL.map((c,i)=>'<button class="sbdP'+(c?'':' empty')+(PL[i]?' live':'')+'" data-i="'+i+'"><i class="led"></i><kbd>'+KEYS[i].toUpperCase()+'</kbd><b>'+(c?esc(c.name):'+ ADD CLIP')+'</b><small>'+(c?({shot:'ONE-SHOT',loop:'LOOP',hold:'HOLD'}[c.mode])+(c.bad?' · BAD':''):'TAP OR DROP FILE')+'</small></button>').join('');return}
 o.querySelector('.sbdGrid').innerHTML=D.filter(x=>x.b===S.bank).map((d,i)=>'<button class="sbdP" data-i="'+i+'"><i class="led"></i><kbd>'+KEYS[i].toUpperCase()+'</kbd><b>'+esc(d.n)+'</b><small>'+esc(d.tag)+'</small></button>').join('')}
function isOpen(){return!!$('sbd')}
function close(){const o=$('sbd');if(o)o.remove();kill();wake(false);if(mic)duckToggle();document.removeEventListener('keyup',ku,true)}
function open(){if(isOpen()){close();return}
 const o=document.createElement('div');o.id='sbd';
 o.innerHTML='<div class="sbdHead"><div><b>DJ <span>SOUNDBOARD</span> <em>SF-16</em></b><small>Tap a pad (or press the key shown on it). Five banks of 16 pads. MY CLIPS holds your own sound files. Space stops everything. Hit REC to print your live mix, or send a sound to the slice bin and load it on a pad.</small></div><div class="sbdAct"><button id="sbdRec" class="r">⏺ REC</button><button id="sbdBin">→ BIN</button><button id="sbdAll">BANK → BIN</button><button id="sbdStrm">STREAM MODE</button><button id="sbdDuck">MIC DUCK</button><button id="sbdEdit">EDIT CLIPS</button><button id="sbdKill" class="pan">STOP ALL</button><button id="sbdLib">SAVED FILES</button><button id="sbdX" class="x" aria-label="Close">✕</button></div></div><div class="sbdTabs"></div><div class="sbdNow" id="sbdNow">Pick a bank and hit a pad.</div><div class="sbdGrid"></div><div class="sbdFoot"><label>LEVEL <input id="sbdLvl" type="range" min="0" max="1" step=".01" value="'+S.lvl+'"></label><span id="sbdToast"></span></div>';
 document.body.appendChild(o);render();
 o.addEventListener('pointerdown',e=>{const p=e.target.closest('.sbdP');if(p){e.preventDefault();hit(+p.dataset.i)}});
 o.addEventListener('pointerup',e=>{const p=e.target.closest('.sbdP');if(p&&S.bank===4)clipUp(+p.dataset.i)});o.addEventListener('pointercancel',()=>{if(S.bank===4)for(const k in PL)clipUp(+k)});
 o.addEventListener('dragover',e=>{if(S.bank===4){e.preventDefault();const p=e.target.closest('.sbdP');o.querySelectorAll('.sbdP.dz').forEach(x=>x.classList.remove('dz'));if(p)p.classList.add('dz')}});
 o.addEventListener('drop',e=>{if(S.bank!==4||!e.dataTransfer.files.length)return;e.preventDefault();o.querySelectorAll('.sbdP.dz').forEach(x=>x.classList.remove('dz'));const p=e.target.closest('.sbdP');addMany(p?+p.dataset.i:0,[...e.dataTransfer.files])});
 o.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.b!=null){S.bank=+b.dataset.b;render();return}
  if(b.id==='sbdX')close();else if(b.id==='sbdKill')kill();else if(b.id==='sbdStrm')stream();else if(b.id==='sbdDuck')duckToggle();else if(b.id==='sbdEdit'){S.edit=!S.edit;b.classList.toggle('on',S.edit);b.textContent=S.edit?'DONE EDITING':'EDIT CLIPS';if(S.edit&&S.bank!==4){S.bank=4;render()}toast(S.edit?'Tap a clip pad to rename it, set loop or hold, or change its volume.':'');if(!S.edit){const e=$('sbdEd');if(e)e.remove()}}else if(b.id==='sbdBin')toBin(false);else if(b.id==='sbdAll')toBin(true);else if(b.id==='sbdLib'&&window.BC16_lib)BC16_lib.open();
  else if(b.id==='sbdRec'){const g=$('gRec');if(g)g.click();sync()}});
 o.querySelector('#sbdLvl').oninput=e=>{S.lvl=+e.target.value;setVol()};
 document.addEventListener('keydown',kd,true);document.addEventListener('keyup',ku,true);sync();level();loadClips();if(S.strm)stream(true)}
function ku(e){if(!isOpen()||S.bank!==4)return;const i=KEYS.indexOf(e.key.toLowerCase());if(i>=0)clipUp(i)}
function kd(e){if(!isOpen()){document.removeEventListener('keydown',kd,true);return}if(e.target&&/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&e.target.type!=='range')return;
 if(e.key==='Escape'){e.stopPropagation();close();return}if(e.repeat||e.metaKey||e.ctrlKey)return;const i=KEYS.indexOf(e.key.toLowerCase());if(i>=0){e.preventDefault();e.stopPropagation();hit(i)}
 else if(e.key===' '||e.key==='Backspace'){e.preventDefault();e.stopPropagation();kill()}
 else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){S.bank=(S.bank+(e.key==='ArrowRight'?1:4))%5;render()}}
function sync(){const g=$('gRec'),b=$('sbdRec');if(!b||!g)return;const on=g.classList.contains('on');b.classList.toggle('on',on);b.textContent=on?'⏹ STOP':'⏺ REC'}
setInterval(sync,300);
window.BC16_board={open,close,isOpen,hit,count:()=>D.length,state:()=>({bank:S.bank,last:S.last&&S.last.n}),sounds:()=>D.map(d=>d.n),render:renderBuf,level:()=>{levelled=false;return level()},all:()=>D};
})();
