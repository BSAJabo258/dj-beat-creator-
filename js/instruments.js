/* BC-16 INSTRUMENTS: built-in synthesized instruments, rendered offline into real audio and loaded onto pads
   (one sample per instrument at its root note, pitched by the engine; this is NOT a multisample library).
   Each instrument gets a pad with midi=root, so the full-screen KEYS pick them up as tonal sounds. */
(function(){
'use strict';
const $=id=>document.getElementById(id),SR=44100;
const TAU=Math.PI*2;
const fr=m=>440*Math.pow(2,(m-69)/12);
function sat(k){const n=2048,c=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1;c[i]=Math.tanh(x*k)}return c}
function mk(ctx,type,f,cents,t0,t1){const o=ctx.createOscillator();o.type=type;o.frequency.value=f;o.detune.value=cents||0;o.start(t0);o.stop(t1);return o}
function env(ctx,pts,t0){const g=ctx.createGain();g.gain.setValueAtTime(pts[0][1],t0+pts[0][0]);for(let i=1;i<pts.length;i++){const [t,v,k]=pts[i];if(k==='e')g.gain.exponentialRampToValueAtTime(Math.max(v,1e-4),t0+t);else g.gain.linearRampToValueAtTime(v,t0+t)}return g}
function filt(ctx,type,f,q){const b=ctx.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q||.7;return b}
/* each def: root midi, length s, build(ctx,f,len,out), att/rel ms for the pad, mode */
const DEFS=[
 {id:'ep',name:'EP KEYS',root:60,len:3.2,att:0,rel:260,about:'Electric piano, FM tine. Soul and boom bap chords.',
  build(c,f,L,out){const car=mk(c,'sine',f,0,0,L),mod=mk(c,'sine',f*14,0,0,L),mg=c.createGain();mg.gain.setValueAtTime(f*3.2,0);mg.gain.exponentialRampToValueAtTime(f*.25,.9);mg.gain.exponentialRampToValueAtTime(f*.02,L);mod.connect(mg);mg.connect(car.frequency);
   const b=mk(c,'sine',f*2,0,0,L),bg=c.createGain();bg.gain.value=.22;b.connect(bg);const e=env(c,[[0,0],[.004,1],[.35,.45,'e'],[L,.012,'e']],0);car.connect(e);bg.connect(e);e.connect(out)}},
 {id:'bell',name:'GLASS BELL',root:72,len:3.6,att:0,rel:400,about:'Bright FM bell for trap melodies and top lines.',
  build(c,f,L,out){const car=mk(c,'sine',f,0,0,L),mod=mk(c,'sine',f*3.5,0,0,L),mg=c.createGain();mg.gain.setValueAtTime(f*5,0);mg.gain.exponentialRampToValueAtTime(f*.4,1.4);mod.connect(mg);mg.connect(car.frequency);
   const e=env(c,[[0,0],[.002,1],[L,.0008,'e']],0);car.connect(e);e.connect(out)}},
 {id:'pad',name:'WARM PAD',root:60,len:4,att:380,rel:700,about:'Detuned saw pad, soft filter. Sits behind everything.',
  build(c,f,L,out){const lp=filt(c,'lowpass',1300,.6);[-11,0,11].forEach(d=>{const o=mk(c,'sawtooth',f,d,0,L);o.connect(lp)});const s=mk(c,'sine',f/2,0,0,L),sg=c.createGain();sg.gain.value=.5;s.connect(sg);sg.connect(lp);
   const e=env(c,[[0,0],[.5,.8],[L-.6,.8],[L,0]],0);lp.connect(e);e.connect(out)}},
 {id:'str',name:'DARK STRINGS',root:57,len:4,att:300,rel:600,about:'Five detuned saws with slow vibrato. Cinematic minor.',
  build(c,f,L,out){const lp=filt(c,'lowpass',2200,.5),lfo=mk(c,'sine',5.4,0,0,L),lg=c.createGain();lg.gain.value=6;lfo.connect(lg);[-14,-7,0,7,14].forEach(d=>{const o=mk(c,'sawtooth',f,d,0,L);lg.connect(o.detune);o.connect(lp)});
   const e=env(c,[[0,0],[.4,.7],[L-.6,.7],[L,0]],0);lp.connect(e);e.connect(out)}},
 {id:'org',name:'DRAWBAR ORGAN',root:60,len:3,att:6,rel:90,about:'Additive organ. Church and gospel stabs.',
  build(c,f,L,out){const e=env(c,[[0,0],[.008,1],[L-.1,1],[L,0]],0);[[1,1],[2,.8],[3,.55],[4,.4],[6,.25],[8,.18]].forEach(([h,a])=>{const o=mk(c,'sine',f*h,0,0,L),g=c.createGain();g.gain.value=a*.4;o.connect(g);g.connect(e)});e.connect(out)}},
 {id:'plk',name:'PLUCK LEAD',root:72,len:1.4,att:0,rel:120,about:'Saw and square pluck with a closing filter. Short lead lines.',
  build(c,f,L,out){const lp=filt(c,'lowpass',6500,3);lp.frequency.setValueAtTime(6500,0);lp.frequency.exponentialRampToValueAtTime(420,.28);mk(c,'sawtooth',f,-6,0,L).connect(lp);mk(c,'square',f,6,0,L).connect(lp);
   const e=env(c,[[0,0],[.003,.9],[.9,.001,'e'],[L,.0001,'e']],0);lp.connect(e);e.connect(out)}},
 {id:'s808',name:'SUB 808',root:36,len:2,att:0,rel:150,about:'Sine sub with a pitch drop and soft saturation. Plays any note.',
  build(c,f,L,out){const o=c.createOscillator();o.type='sine';o.frequency.setValueAtTime(f*3,0);o.frequency.exponentialRampToValueAtTime(f,.055);o.start(0);o.stop(L);
   const ws=c.createWaveShaper();ws.curve=sat(2.2);const e=env(c,[[0,0],[.003,1],[1.5,.3,'e'],[L,.0005,'e']],0);o.connect(ws);ws.connect(e);e.connect(out)}},
 {id:'rse',name:'REESE BASS',root:36,len:3,att:5,rel:120,about:'Two detuned saws and a sub. Dark sustained bass.',
  build(c,f,L,out){const lp=filt(c,'lowpass',520,2.2);[-16,16].forEach(d=>mk(c,'sawtooth',f,d,0,L).connect(lp));const s=mk(c,'sine',f,0,0,L),g=c.createGain();g.gain.value=.7;s.connect(g);g.connect(lp);
   const ws=c.createWaveShaper();ws.curve=sat(1.6);lp.connect(ws);const e=env(c,[[0,0],[.01,1],[L-.1,1],[L,0]],0);ws.connect(e);e.connect(out)}}
];
const CACHE=new Map();
async function render(d){if(CACHE.has(d.id))return CACHE.get(d.id);
 const L=d.len,ctx=new OfflineAudioContext(2,Math.ceil(SR*L),SR),f=fr(d.root),L2=ctx.createGain(),R2=ctx.createGain(),mg=ctx.createGain();
 d.build(ctx,f,L,mg);
 const dl=ctx.createDelay(.05);dl.delayTime.value=.011;const m=ctx.createChannelMerger(2);mg.connect(m,0,0);mg.connect(dl);dl.connect(m,0,1); /* tiny Haas offset gives width */
 m.connect(ctx.destination);
 const buf=await ctx.startRendering(),ch=[buf.getChannelData(0),buf.getChannelData(1)];let pk=0;for(const c of ch)for(let i=0;i<c.length;i++){const a=Math.abs(c[i]);if(a>pk)pk=a}
 const k=pk>0?.8/pk:1;const out=ch.map(c=>{const o=new Float32Array(c.length);for(let i=0;i<c.length;i++)o[i]=c[i]*k;return o});
 const fade=Math.floor(SR*.004);for(const c of out)for(let i=0;i<fade;i++){c[c.length-1-i]*=i/fade}
 const r={chs:out,peak:pk>0?.8:0};CACHE.set(d.id,r);return r}
function addTo(d,b,r){const A=window.DBC_OS,K=A.kit(b);let j=K.findIndex(x=>!x);if(j<0)return{ok:false,why:'Bank is full'};
 const ok=A.putAudio({chs:r.chs,name:d.name,role:'tone',mode:'gate',midi:d.root,why:'Built-in instrument'},b,j);if(!ok)return{ok:false,why:'Could not load'};
 A.padParam(b,j,'att',d.att,false);A.padParam(b,j,'rel',d.rel,false);return{ok:true,j}}
const S={open:false,busy:false,added:[]};
function box(){let d=$('inBox');if(d)return d;d=document.createElement('div');d.id='inBox';d.hidden=true;d.setAttribute('role','dialog');d.setAttribute('aria-label','Built-in instruments');
 d.innerHTML='<div class="inCard"><header><b>BUILT-IN INSTRUMENTS</b><button class="kpb sm" data-a="x" aria-label="Close">✕</button></header><p class="inNote">Synthesized here and rendered to real audio. One sample per instrument, pitched across the keys. Added to empty pads in the current bank; nothing is overwritten.</p><div id="inList"></div><div class="inFoot"><button class="kpb" data-a="all">ADD ALL</button><span id="inMsg" role="status"></span></div></div>';
 document.body.appendChild(d);d.addEventListener('click',onClick);return d}
function list(){$('inList').innerHTML=DEFS.map(d=>'<div class="inRow"><div><b>'+d.name+'</b><small>'+d.about+'</small></div><button class="kpb sm" data-a="hear" data-id="'+d.id+'">HEAR</button><button class="kpb sm on" data-a="add" data-id="'+d.id+'">ADD</button></div>').join('')}
function msg(t){const m=$('inMsg');if(m)m.textContent=t}
async function hear(d){const r=await render(d);if(typeof ac==='undefined'||!ac){msg('Press play once so audio can start.');return}try{if(ac.state==='suspended')await ac.resume()}catch(e){}
 const b=ac.createBuffer(2,r.chs[0].length,SR);b.copyToChannel(r.chs[0],0);b.copyToChannel(r.chs[1],1);const s=ac.createBufferSource();s.buffer=b;const g=ac.createGain();g.gain.value=.7;g.gain.setTargetAtTime(0,ac.currentTime+1.6,.2);s.connect(g);g.connect(ac.destination);s.start();msg('Playing '+d.name+'.')}
async function onClick(e){const b=e.target.closest('button');if(!b||S.busy)return;const a=b.dataset.a,A=window.DBC_OS;
 if(a==='x')return close();
 S.busy=true;try{
  if(a==='hear')await hear(DEFS.find(x=>x.id===b.dataset.id));
  else if(a==='add'||a==='all'){const todo=a==='all'?DEFS:[DEFS.find(x=>x.id===b.dataset.id)],free=k=>A.kit(k).filter(x=>!x).length;let bk=A.bank();
   if(free(bk)<todo.length){const alt=[0,1,2,3,4,5,6,7].find(k=>free(k)>=todo.length);if(alt!==undefined){bk=alt;A.setBankTo(bk)}else{const best=[0,1,2,3,4,5,6,7].sort((x,y)=>free(y)-free(x))[0];if(free(best)>0){bk=best;A.setBankTo(bk)}}}
   let n=0,why='';
   for(const d of todo){const r=await render(d),res=addTo(d,bk,r);if(res.ok){n++;S.added.push({id:d.id,b:bk,j:res.j})}else{why=res.why;break}}
   msg(n?('Added '+n+' to bank '+'ABCDEFGH'[bk]+(why?'. '+why+'.':'.')):(why||'Nothing added.'));
   if(n&&window.BC16_keys&&BC16_keys.isOpen())try{BC16_keys.smart()}catch(x){}}
 }catch(x){msg('Failed: '+(x&&x.message||x))}S.busy=false}
function open(){const d=box();d.hidden=false;S.open=true;list();msg('')}
function close(){const d=$('inBox');if(d)d.hidden=true;S.open=false}
addEventListener('keydown',e=>{if(S.open&&e.key==='Escape')close()});
async function addAll(){const A=window.DBC_OS,free=k=>A.kit(k).filter(x=>!x).length;let bk=A.bank();if(free(bk)<DEFS.length){const alt=[0,1,2,3,4,5,6,7].find(k=>free(k)>=DEFS.length);bk=alt!==undefined?alt:[0,1,2,3,4,5,6,7].sort((x,y)=>free(y)-free(x))[0]}
 if(!free(bk))return null;A.setBankTo(bk);let n=0;for(const d of DEFS){const r=await render(d),res=addTo(d,bk,r);if(res.ok)n++;else break}return{bank:bk,n}}
window.BC16_inst={addAll,open,close,defs:DEFS.map(d=>({id:d.id,name:d.name,root:d.root})),render,renderById:id=>render(DEFS.find(x=>x.id===id)),addTo,addById:async(id,b)=>{const d=DEFS.find(x=>x.id===id);if(!d)return{ok:false,why:'Unknown instrument'};const r=await render(d);return addTo(d,b,r)},state:()=>({open:S.open,added:S.added.slice()})};
})();
