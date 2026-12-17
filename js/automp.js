/* BC-16 AUTO MPC — one button: smart chop, every pad placed, every pad edited.
   1. SMART CHOP  — the song is cut beat-locked (cut on the hit, bar lines always cuts, dead ends trimmed by slicesmart.js).
   2. PLACE       — banks are filled the way producers lay out an MPC:
                    this song's own drum hits in MPC layout (kick, snare, hat, open hat on the first row; percs; stabs),
                    chops in song order (they cut each other, like a mono chop program), and, when no bank has them yet,
                    exact loops and keys (tonal hits low to high, each tuned into the song's key).
                    Each goes to its usual bank (A drums, B chops, C loops, D keys) when that bank is empty, else to the
                    first empty bank from H back. Smart Start's banks and the owner's banks are kept; a bank AUTO MPC
                    wrote before is rewritten. Locked pads are never touched.
   3. EDIT        — every pad gets a role-based clean-up: trim the dead air in front, cut drum tails where they die,
                    level-match by loudness (no clipping), EQ (high-pass to clear the low end, mud cut, presence),
                    hats choked and panned, kick and 808 mono, tonal sounds tuned to the key.
                    Pads the owner edited by hand (EQ marked hand) keep their settings.
   Everything is one UNDO. Uses BC16_IN (studio.js internals) and the engine's slices; changes no saved format, only adds
   optional pad fields: eq, auto. */
(()=>{
"use strict";
const $=id=>document.getElementById(id),BL='ABCDEFGH';
const I=()=>window.BC16_IN,O=()=>window.DBC_OS;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),r1=v=>Math.round(v*10)/10;
const dur=s=>(s.e-s.s)/sr;
const NN=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];

/* ---------- 1. smart chop ---------- */
async function smartChop(){
 const m=$('mode');let changed=false;
 if(m&&m.value!=='lock'&&m.value!=='lockg'){m.value='lock';changed=true}
 if(window.BC16_LOOP&&!BC16_LOOP.on){BC16_LOOP.on=true;try{localStorage.setItem('bc16:tight','1')}catch(e){}changed=true}
 if(changed)rebuild();
 try{await prep()}catch(e){}
 /* slices made after prep ran still need their sound measured */
 let fresh=false;for(const s of slices)if(s.en===undefined){classify(s);if(s.kind!=='hat')pitch(s);fresh=true}if(fresh)kinds();
 const L=window.BC16_LOOP||{};
 return{changed,n:slices.length,bars:bars.length,bpm:+$('bpm').value,loopBars:L.loopBars||0}}

/* ---------- 2. placement ---------- */
const ours=B=>B.every(p=>!p||(p.auto&&p.auto.by==='AUTO MPC'&&!p.lock));
const empty=B=>B.every(p=>!p);
function padFrom(ci,name,role,x){const c=I().chopPad(ci);if(!c)return null;const p=I().deep(c);delete p.ci;delete p.chop;
 return Object.assign(p,{name:name.slice(0,24),role,col:I().RC[role]||p.col,choke:role==='hat'||role==='open'?1:0,auto:{by:'AUTO MPC'}},x||{})}

function drumPads(){const used=new Set(),idx=slices.map((s,i)=>i);
 const by=(k,score,f)=>idx.filter(i=>slices[i].kind===k&&dur(slices[i])>.03&&(!f||f(slices[i]))).sort((a,b)=>score(slices[b])-score(slices[a]));
 const take=a=>{const i=a.find(i=>!used.has(i));if(i!==undefined)used.add(i);return i};
 const K=by('kick',s=>s.lo*s.en/(1+dur(s))),S=by('snare',s=>s.en*(1-s.lo)/(1+dur(s))),
  HC=by('hat',s=>s.en*s.hi,s=>dur(s)<.15),HO=by('hat',s=>s.en*s.hi*dur(s),s=>dur(s)>=.15),
  P=idx.filter(i=>dur(slices[i])<.35&&slices[i].kind!=='tone').sort((a,b)=>slices[b].en-slices[a].en),
  T=idx.filter(i=>slices[i].clar>.7&&dur(slices[i])<.8).sort((a,b)=>slices[b].clar*slices[b].en-slices[a].clar*slices[a].en);
 /* pad 1 kick, 2 snare, 3 hat, 4 open hat on the first row; the same order on the second; percs; then stabs */
 const lay=[[K,'KICK','kick'],[S,'SNARE','snare'],[HC,'HAT','hat'],[HO,'OPEN HAT','open'],
  [K,'KICK 2','kick'],[S,'SNARE 2','snare'],[HC,'HAT 2','hat'],[P,'PERC','perc'],
  [K,'KICK 3','kick'],[S,'CLAP','snare'],[P,'PERC 2','perc'],[P,'PERC 3','perc'],
  [T,'STAB','tone'],[T,'STAB 2','tone'],[T,'STAB 3','tone'],[T,'STAB 4','tone']];
 const out=lay.map(([a,n,r])=>{const i=take(a);return i===undefined?null:padFrom(i,n,r,{why:'AUTO MPC: '+n.toLowerCase()+' from this song (slice #'+(i+1)+')'})});
 for(let j=0;j<16;j++)if(!out[j]){const i=take(P);if(i!==undefined)out[j]=padFrom(i,'PERC '+(j+1),'perc',{why:'AUTO MPC: filler percussion (slice #'+(i+1)+')'})}
 return out}

function chopPads(){const pool=slices.map((s,i)=>i).filter(i=>{const s=slices[i];return dur(s)>=.15&&s.kind!=='hat'&&s.kind!=='kick'});
 const best=pool.sort((a,b)=>{const A=slices[a],B=slices[b];return B.en*((B.clar||0)+.3)*Math.min(dur(B),2)-A.en*((A.clar||0)+.3)*Math.min(dur(A),2)}).slice(0,16).sort((a,b)=>a-b);
 return best.map((i,k)=>padFrom(i,'CHOP '+(k+1),'chain',{choke:2,mono:true,why:'AUTO MPC: chop '+(k+1)+' in song order (slice #'+(i+1)+'); chops cut each other like a mono program'}))}

function keyPads(PS){const cand=slices.map((s,i)=>i).filter(i=>{const s=slices[i];return s.clar>.7&&s.midi!==undefined&&s.midi>=24&&s.midi<=96&&dur(s)>=.12&&dur(s)<=1.6});
 cand.sort((a,b)=>slices[b].clar*slices[b].en-slices[a].clar*slices[a].en);
 const pick=[],seen=new Set();for(const i of cand){const m=Math.round(slices[i].midi);if(seen.has(m))continue;seen.add(m);pick.push(i);if(pick.length>=16)break}
 pick.sort((a,b)=>slices[a].midi-slices[b].midi);
 return pick.map(i=>{const p=padFrom(i,'KEY','tone',{midi:slices[i].midi});if(!p)return null;I().tuneToKey(p);const m=Math.round(p.midi+(p.tune||0));
  p.name='KEY '+NN[((m%12)+12)%12]+(Math.floor(m/12)-1);p.why='AUTO MPC: tonal hit (slice #'+(i+1)+')'+(p.tune?', tuned '+(p.tune>0?'+':'')+p.tune+' into '+NN[PS.root]+' '+(PS.scale==='maj'?'major':'minor'):', already in key');return p})}

/* a bank "is" a role when most of its pads have it */
function bankRole(B){const c={};let n=0;B.forEach(p=>{if(!p)return;n++;const r=p.role==='bass'||p.role==='snare'||p.role==='hat'||p.role==='open'||p.role==='perc'?'kick':p.role||'';c[r]=(c[r]||0)+1});
 let best='',m=0;for(const k in c)if(c[k]>m){m=c[k];best=k}return m>n/2?best:''}

function place(){const A=I(),PS=A.PS(),done=[],kept=[],taken=new Set();
 const free=b=>!taken.has(b)&&(empty(PS.banks[b])||ours(PS.banks[b]));
 /* preferred bank if free, else the first free bank from H backwards: Smart Start's layout and the owner's banks stay */
 const slot=pref=>free(pref)?pref:[7,6,5,4,3,2,1,0].find(free);
 const put=(pref,pads,what)=>{const b=slot(pref);if(b===undefined){kept.push(what+' (no free bank)');return}taken.add(b);
  const nb=Array(16).fill(null);pads.slice(0,16).forEach((p,j)=>nb[j]=p||null);PS.banks[b]=nb;done.push(BL[b]+': '+nb.filter(Boolean).length+' '+what)};
 const has=role=>PS.banks.some((B,b)=>!taken.has(b)&&!ours(B)&&bankRole(B)===role);
 put(0,drumPads(),'drum hits from this song (MPC layout: kick, snare, hat, open hat on the first row)');
 put(1,chopPads(),'chops in song order');
 if(!has('loop')){const b=slot(2);if(b!==undefined){taken.add(b);const u=PS.undo.length,n=O().writeLoops(b,{});while(PS.undo.length>u)PS.undo.pop();
  if(n){PS.banks[b].forEach(p=>{if(p)p.auto={by:'AUTO MPC'}});done.push(BL[b]+': '+Math.min(16,n)+' exact loops')}else taken.delete(b)}}
 if(!has('tone'))put(3,keyPads(PS),'keys, low to high, in key');
 PS.banks.forEach((B,b)=>{if(!taken.has(b)&&B.some(Boolean))kept.push(BL[b]+' '+(bankRole(B)||'mixed'))});
 return{done,kept}}

/* ---------- 3. pad editing ---------- */
const EQ={/* role: high-pass, low shelf, mid bell, high shelf, low-pass; level target (RMS); drum tail limit (s) */
 kick:{hp:28,lo:[60,1.5],mid:[380,-3,1.4],hi:[4500,1.5],rms:.28,tail:.6,mono:1},
 snare:{hp:110,lo:[200,1.5],mid:[650,-2,1.2],hi:[7000,2],rms:.24,tail:.5},
 hat:{hp:450,mid:[2500,-1.5,1],hi:[10000,1.5],rms:.09,tail:.18,pan:.12},
 open:{hp:350,mid:[1500,-1.5,1],hi:[10000,1],rms:.1,tail:.7,pan:-.12},
 perc:{hp:180,mid:[500,-2,1],hi:[8000,1],rms:.14,tail:.45,pan:.2},
 bass:{hp:30,mid:[300,-2,1],lp:7000,rms:.24,mono:1,tune:1},
 keys:{hp:140,mid:[320,-2.5,1],hi:[9000,1.5],rms:.15,tune:1},
 chop:{hp:110,mid:[300,-2,.9],hi:[9000,1],rms:.16},
 loop:{hp:35,mid:[300,-1.5,.8],rms:.18},
 fx:{hp:200,mid:[400,-2,1],lp:12000,rms:.09}};
const fmtF=f=>f>=1000?r1(f/1000)+' kHz':Math.round(f)+' Hz',fmtG=g=>(g>0?'+':'−')+Math.abs(r1(g))+' dB';
function eqText(q){if(!q)return'flat';const t=[];if(q.hp>20)t.push('HP '+fmtF(q.hp));if(q.lo&&q.lo.g)t.push(fmtG(q.lo.g)+' @'+fmtF(q.lo.f));if(q.mid&&q.mid.g)t.push(fmtG(q.mid.g)+' @'+fmtF(q.mid.f));
 if(q.hi&&q.hi.g)t.push(fmtG(q.hi.g)+' @'+fmtF(q.hi.f));if(q.lp&&q.lp<20000)t.push('LP '+fmtF(q.lp));return t.join(' · ')||'flat'}

/* where the sound really starts and ends inside a single-segment pad (ms) */
function edges(p){const S=I().PS().srcs[p.src];if(!S||!S.chs||p.seg.length!==1)return null;const d=S.chs[0],[s,e]=p.seg[0];let pk=0,pi=s;
 for(let i=s;i<e;i++){const a=Math.abs(d[i]);if(a>pk){pk=a;pi=i}}if(pk<1e-4)return null;
 let a=s;while(a<pi&&Math.abs(d[a])<pk*.05)a++;
 /* end: the last 5 ms window after the peak that is still above −30 dB of the peak */
 const w=Math.max(1,Math.round(sr*.005));let z=e;for(let i=e-w;i>pi;i-=w){let m=0;for(let k=i;k<i+w&&k<e;k++)m=Math.max(m,Math.abs(d[k]));if(m>pk*.03){z=Math.min(e,i+w+Math.round(sr*.01));break}}
 return{lead:Math.max(0,(a-s)/sr*1000-1),end:(e-z)/sr*1000,total:(e-s)/sr*1000}}

let panFlip=1;
function editPad(p,force){const A=I();if(!p||p.lock||(!force&&p.eq&&p.eq.hand))return null;
 const f=A.featPad(p),role=A.roleOf(p,f);const R=EQ[role];if(!R||!f)return null;
 const auto=p.auto&&p.auto.by==='AUTO MPC',notes=[];
 const q={hp:R.hp};if(R.lo)q.lo={f:R.lo[0],g:R.lo[1]};if(R.mid)q.mid={f:R.mid[0],g:R.mid[1],q:R.mid[2]};if(R.hi)q.hi={f:R.hi[0],g:R.hi[1]};if(R.lp)q.lp=R.lp;
 /* listen first: a thin kick gets more low end, a harsh sound less top, a dark one more */
 if(role==='kick'&&f.low<.45){q.lo.g=3;notes.push('thin kick: more low end')}
 if(q.hi&&(role==='keys'||role==='chop'||role==='snare')){if(f.bright>5000){q.hi.g=-1.5;notes.push('harsh: top end tamed')}else if(f.bright<900){q.hi.g=2.5;notes.push('dark: more presence')}}
 p.eq=q;
 /* trim the air in front; drums stop where their tail dies */
 const ed=edges(p);
 if(ed&&(auto||!p.ts)&&ed.lead>3){p.ts=Math.round(ed.lead);notes.push('front trimmed '+p.ts+' ms')}
 if(ed&&R.tail&&(auto||!p.te)){const keep=Math.min(ed.total-ed.end,R.tail*1000+(p.ts||0)),cut=Math.round(ed.total-keep);if(cut>10&&ed.total-cut-(p.ts||0)>30){p.te=cut;notes.push('tail cut to '+Math.round(keep-(p.ts||0))+' ms')}}
 /* level by loudness, never past full scale */
 if(auto||(p.gain??1)===1){let g=R.rms/Math.max(1e-4,f.rms);g=clamp(g,.25,3);if(f.peak*g>.98)g=.98/f.peak;p.gain=Math.round(clamp(g,.1,3)*100)/100;notes.push('level '+Math.round(p.gain*100)+'%')}
 if(R.pan&&(auto||!p.pan)){p.pan=role==='perc'?R.pan*(panFlip=-panFlip):R.pan}
 if(R.mono)p.mono=true;
 if(role==='hat'||role==='open')p.choke=1;
 if(R.tune&&p.midi!==undefined){const was=p.tune||0;A.tuneToKey(p);if((p.tune||0)!==was)notes.push('tuned '+((p.tune-was)>0?'+':'')+(p.tune-was)+' into the key')}
 p.auto=Object.assign({},p.auto||{},{by:p.auto&&p.auto.by||'AUTO EDIT',role,note:eqText(q)+(notes.length?' · '+notes.join(', '):'')});
 return role}

function editAll(){const PS=I().PS(),cnt={};let n=0,skip=0;panFlip=1;
 PS.banks.forEach(B=>B.forEach(p=>{if(!p)return;const r=editPad(p);if(r){n++;cnt[r]=(cnt[r]||0)+1}else skip++}));
 return{n,skip,cnt}}

/* ---------- the one button ---------- */
let busy=false,last=null;
async function run(){if(busy)return last;const A=I(),os=O();
 if(!A||!os||!os.ready||!os.ready()){say('Load a song first, then press AUTO MPC.');return null}
 busy=true;try{say('AUTO MPC: chopping…');
  const PS=A.PS();A.pushUndo();const u=PS.undo.length;
  const c=await smartChop();
  const pl=place();
  const ed=editAll();
  while(PS.undo.length>u)PS.undo.pop();/* one UNDO for the whole run */
  A.setProg('kit');A.setBank(empty(PS.banks[0])?1:0);A.dirty();A.renderAll();
  last={chop:c,place:pl,edit:ed};say('AUTO MPC done: '+pl.done.length+' bank'+(pl.done.length===1?'':'s')+' placed, '+ed.n+' pads edited. UNDO takes it back.');card(last);return last}
 catch(e){console.warn(e);say('AUTO MPC stopped: '+(e&&e.message||e));return{err:String(e)}}
 finally{busy=false}}

function say(t){try{if(window.OS&&OS.say)OS.say(t);else I().msg(t)}catch(e){}}
function card(r){let c=$('ampCard');if(c)c.remove();c=document.createElement('div');c.id='ampCard';c.setAttribute('role','status');
 const roles=Object.entries(r.edit.cnt).map(([k,v])=>v+' '+k).join(', ');
 const li=a=>a.map(x=>'<li>'+x.replace(/[&<>]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[m]))+'</li>').join('');
 c.innerHTML='<b class="at">⚡ AUTO MPC</b>'+
  '<p><b>Chop:</b> '+r.chop.n+' slices beat-locked at '+r.chop.bpm.toFixed(1)+' BPM'+(r.chop.loopBars?', loops '+r.chop.loopBars+' bars from bar 1':'')+(r.chop.changed?' (switched to beat-locked cutting)':'')+'.</p>'+
  '<p><b>Placed:</b></p><ul>'+li(r.place.done)+'</ul>'+(r.place.kept.length?'<p><b>Kept as they were:</b> '+r.place.kept.join(', ')+'</p>':'')+
  '<p><b>Edited:</b> '+r.edit.n+' pads ('+roles+'): front trimmed, drum tails cut, levels matched, EQ by role, hats choked, kick and 808 mono, tonal sounds in key.'+(r.edit.skip?' '+r.edit.skip+' left alone (locked, hand-edited or no sound).':'')+'</p>'+
  '<p class="am">Open any pad in EDIT to see its EQ line. UNDO takes the whole run back.</p>'+
  '<div class="ab"><button id="ampUndo">↩ UNDO</button><button id="ampAgain">⚡ AGAIN</button><button id="ampX" aria-label="Close">✕</button></div>';
 document.body.appendChild(c);
 $('ampUndo').onclick=()=>{O().undo();c.remove()};$('ampAgain').onclick=()=>{c.remove();run()};$('ampX').onclick=()=>c.remove()}

/* ---------- the pad editor: EQ line, AUTO EDIT this pad, EQ on/off ---------- */
function ed(p,sel){let row=$('ampEd');const anchor=$('peKey');if(!anchor)return;
 if(!row){row=document.createElement('div');row.id='ampEd';row.className='tb';row.style.marginTop='8px';
  row.innerHTML='<span class="mt" id="ampEqT"></span><button id="ampOne" title="Clean up this pad: trim, level, EQ by role">⚡ AUTO EDIT</button><button id="ampEqB" title="Hear the pad with and without its EQ">EQ ON</button>';
  anchor.parentElement.after(row);
  $('ampOne').onclick=()=>{const A=I();A.edSet(q=>{if(q.eq)delete q.eq.hand;editPad(q,true)});const s=A.PS().sel;if(s)A.audition(A.PS().banks[s.b][s.j])};
  $('ampEqB').onclick=()=>{const A=I();A.edSet(q=>{if(!q.eq)return;q.eq.off=!q.eq.off});const s=A.PS().sel;if(s)A.audition(A.PS().banks[s.b][s.j])}}
 const on=p&&p.eq&&!p.eq.off;
 $('ampEqT').textContent=!p?'':'EQ: '+(p.eq?eqText(p.eq)+(p.eq.off?' (off)':''):'flat')+(p.auto&&p.auto.note&&p.eq?'  ·  '+(p.auto.note.split(' · ').filter(x=>!/^(HP|LP|[+−])/.test(x)).join(' · ')):'');
 $('ampOne').disabled=!p;const b=$('ampEqB');b.disabled=!(p&&p.eq);b.textContent=on?'EQ ON':'EQ OFF';b.classList.toggle('on',!!on)}

window.BC16_auto={run,ed,editPad,eqText,place,smartChop,last:()=>last,busy:()=>busy,EQ};
})();
