/* BC-16 TEXTURE: synthesized transition and atmosphere sounds (riser, downlifter, impact, dust) rendered to real audio,
   and a writer that places them on the pattern timeline: dust under the whole pattern, impact on the downbeat, riser
   that finishes exactly at the pattern end. Events only; there are no automation lanes yet. */
(function(){
'use strict';
const SR=44100,A=()=>window.DBC_OS,$=id=>document.getElementById(id);
function noise(ctx,L){const b=ctx.createBuffer(1,Math.ceil(SR*L),SR),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const s=ctx.createBufferSource();s.buffer=b;s.start(0);return s}
function bp(ctx,t,f,q){const b=ctx.createBiquadFilter();b.type=t;b.frequency.value=f;b.Q.value=q||.7;return b}
const DEFS=[
 {id:'rise',name:'RISER',len:4,about:'Filtered noise sweeping up with a swell.',
  build(c,L,out){const n=noise(c,L),f=bp(c,'bandpass',300,2.5);f.frequency.setValueAtTime(300,0);f.frequency.exponentialRampToValueAtTime(9000,L);const g=c.createGain();g.gain.setValueAtTime(.02,0);g.gain.exponentialRampToValueAtTime(1,L*.97);g.gain.linearRampToValueAtTime(0,L);n.connect(f);f.connect(g);g.connect(out);
   const o=c.createOscillator();o.type='sawtooth';o.frequency.setValueAtTime(110,0);o.frequency.exponentialRampToValueAtTime(880,L);const og=c.createGain();og.gain.setValueAtTime(.001,0);og.gain.exponentialRampToValueAtTime(.18,L*.97);og.gain.linearRampToValueAtTime(0,L);const lp=bp(c,'lowpass',2500);o.connect(lp);lp.connect(og);og.connect(out);o.start(0);o.stop(L)}},
 {id:'down',name:'DOWNLIFTER',len:2.6,about:'Noise sweeping down. Use after a drop.',
  build(c,L,out){const n=noise(c,L),f=bp(c,'bandpass',8000,2);f.frequency.setValueAtTime(8000,0);f.frequency.exponentialRampToValueAtTime(200,L);const g=c.createGain();g.gain.setValueAtTime(.9,0);g.gain.exponentialRampToValueAtTime(.001,L);n.connect(f);f.connect(g);g.connect(out)}},
 {id:'hit',name:'IMPACT',len:2.4,about:'Sub drop with a noise burst. Marks a new section.',
  build(c,L,out){const o=c.createOscillator();o.frequency.setValueAtTime(120,0);o.frequency.exponentialRampToValueAtTime(34,.5);o.start(0);o.stop(L);const g=c.createGain();g.gain.setValueAtTime(1,0);g.gain.exponentialRampToValueAtTime(.001,L);o.connect(g);g.connect(out);
   const n=noise(c,.9),lp=bp(c,'lowpass',3200),ng=c.createGain();ng.gain.setValueAtTime(.9,0);ng.gain.exponentialRampToValueAtTime(.001,.9);n.connect(lp);lp.connect(ng);ng.connect(out)}},
 {id:'dust',name:'DUST',len:10,about:'Vinyl crackle and room hiss under the loop.',
  build(c,L,out){const n=noise(c,L),hp=bp(c,'highpass',5000),g=c.createGain();g.gain.value=.012;n.connect(hp);hp.connect(g);g.connect(out);
   const b=c.createBuffer(1,Math.ceil(SR*L),SR),d=b.getChannelData(0);for(let i=0;i<d.length;i++)if(Math.random()<.0004)d[i]=(Math.random()*2-1)*(.3+Math.random()*.7);const s=c.createBufferSource();s.buffer=b;s.start(0);const lp=bp(c,'lowpass',7000),cg=c.createGain();cg.gain.value=.5;s.connect(lp);lp.connect(cg);cg.connect(out)}}
];
const CACHE=new Map();
async function render(d){if(CACHE.has(d.id))return CACHE.get(d.id);const c=new OfflineAudioContext(2,Math.ceil(SR*d.len),SR),m=c.createGain(),mg=c.createChannelMerger(2),dl=c.createDelay(.05);dl.delayTime.value=.013;d.build(c,d.len,m);m.connect(mg,0,0);m.connect(dl);dl.connect(mg,0,1);mg.connect(c.destination);
 const buf=await c.startRendering(),ch=[buf.getChannelData(0),buf.getChannelData(1)];let pk=0;for(const x of ch)for(let i=0;i<x.length;i++){const a=Math.abs(x[i]);if(a>pk)pk=a}
 const k=pk>0?(d.id==='dust'?.35:.8)/pk:1,out=ch.map(x=>{const o=new Float32Array(x.length);for(let i=0;i<x.length;i++)o[i]=x[i]*k;return o});const f=Math.floor(SR*.01);for(const x of out)for(let i=0;i<f;i++)x[x.length-1-i]*=i/f;
 const r={chs:out,len:d.len};CACHE.set(d.id,r);return r}
function find(){const a=A(),o={};for(let b=0;b<8;b++)a.kit(b).forEach((p,j)=>{if(p)for(const d of DEFS)if(p.name===d.name&&!o[d.id])o[d.id]={b,j}});return o}
async function ensure(){let f=find();if(DEFS.every(d=>f[d.id]))return f;const a=A(),free=k=>a.kit(k).filter(x=>!x).length,need=DEFS.filter(d=>!f[d.id]);
 let bk=a.bank();if(free(bk)<need.length){const alt=[0,1,2,3,4,5,6,7].find(k=>free(k)>=need.length);if(alt===undefined)return null;bk=alt}
 a.setBankTo(bk);for(const d of need){const r=await render(d),j=a.kit(bk).findIndex(x=>!x);if(j<0)return null;a.putAudio({chs:r.chs,name:d.name,role:'fx',mode:'one',why:'Built-in texture'},bk,j)}return find()}
async function generate(o){o=o||{};const a=A(),pat=o.pat!=null?o.pat:a.pat(),info=a.pats()[pat],bars=Math.max(1,info.bars||4),bpm=a.tempo(),bps=bpm/60,total=bars*4,f=await ensure();
 if(!f)return{ok:false,why:'No free pads for the texture sounds. Clear a bank first.'};const ev=[],used=[];const use=id=>{used.push(f[id].b+':'+f[id].j);return f[id]};
 const add=(id,t,v)=>{const p=use(id);ev.push({t,b:p.b,p:p.j,v,st:0,d:DEFS.find(x=>x.id===id).len*bps})};
 if(o.dust!==false)add('dust',0,.5);
 if(o.impact!==false&&(o.pat==null||pat>0||o.forceImpact))add('hit',0,.9);
 if(o.riser!==false&&bars>=2){const rb=DEFS[0].len*bps,start=Math.max(total-4*Math.min(2,bars-1),total-rb);add('rise',+start.toFixed(3),.8)}
 /* drop the previous take of these pads only */
 DEFS.forEach(d=>use(d.id));
 const n=a.writeNotes(pat,ev,{replacePads:used});return{ok:true,n,pat,bars,placed:ev.map(e=>({id:DEFS.find(d=>f[d.id].b===e.b&&f[d.id].j===e.p).id,t:e.t,d:e.d}))}}
function ui(){const box=$('hmBox');if(!box||$('txGo'))return;const d=document.createElement('div');d.className='hmRow';d.style.marginTop='8px';d.innerHTML='<button class="kpb" id="txGo" title="Dust under the loop, impact on the downbeat, riser into the end">+ TEXTURE</button><span id="txOut" role="status" style="color:#8d939d;font-weight:500"></span>';box.appendChild(d);
 d.querySelector('#txGo').addEventListener('click',async()=>{const out=$('txOut');out.textContent='Rendering…';try{const r=await generate({pat:A().pat(),forceImpact:true});out.textContent=r.ok?('Placed '+r.placed.map(x=>x.id.toUpperCase()).join(', ')+' in P'+(r.pat+1)+'. UNDO takes it back.'):r.why}catch(e){out.textContent='Failed: '+(e.message||e)}})}
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#kpInst'))setTimeout(()=>setTimeout(ui,60),60)});
window.BC16_tex={generate,ensure,render,defs:DEFS.map(d=>({id:d.id,name:d.name,len:d.len})),ui};
})();
