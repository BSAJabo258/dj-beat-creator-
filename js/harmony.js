/* BC-16 HARMONY: writes chords, bass and a melody into a pattern, in the song's key and scale.
   Music rules (all deterministic from a seed):
   - chords are diatonic triads (7ths for SOUL), voiced with voice leading so the top and inner notes move the least
   - bass plays the chord root on the beat the style wants, with a fill note on the last bar of each phrase
   - the melody is a 1-bar motif built from chord tones and scale steps, repeated, varied and resolved on the last bar
   It writes only to the pads it plays and replaces only what it wrote before. UNDO restores. */
(function(){
'use strict';
const $=id=>document.getElementById(id),A=()=>window.DBC_OS;
const PROG={dark:[[0,5,2,6],[0,6,5,6],[0,3,6,4]],trap:[[0,5,2,6],[0,2,5,4],[0,5,3,6]],soul:[[0,3,6,2],[1,4,0,5],[0,5,1,4]],boom:[[0,3,0,4],[0,5,3,4],[0,6,5,4]],lofi:[[1,4,0,5],[0,3,1,4],[2,5,1,4]]};
const STY={
 dark:{name:'DARK TRAP',chord:'hold',seventh:false,bass:'808',lead:'sparse',chordPref:/STRINGS|PAD|EP|ORGAN/i,leadPref:/BELL|PLUCK/i},
 trap:{name:'TRAP',chord:'stab',seventh:false,bass:'808',lead:'busy',chordPref:/PAD|EP|STRINGS/i,leadPref:/BELL|PLUCK/i},
 soul:{name:'SOUL',chord:'soul',seventh:true,bass:'walk',lead:'sparse',chordPref:/EP|ORGAN/i,leadPref:/BELL|PLUCK|EP/i},
 boom:{name:'BOOM BAP',chord:'stab',seventh:false,bass:'boom',lead:'sparse',chordPref:/EP|ORGAN/i,leadPref:/BELL|PLUCK/i},
 lofi:{name:'LO-FI',chord:'soul',seventh:true,bass:'boom',lead:'sparse',chordPref:/EP|ORGAN|PAD/i,leadPref:/BELL|EP/i}};
function rng(seed){let s=(seed>>>0)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return(s>>>0)/4294967296}}
const mod=(n,m)=>((n%m)+m)%m;
/* ---- theory ---- */
function scaleNotes(root,steps,lo,hi){const o=[];for(let m=lo;m<=hi;m++)if(steps.includes(mod(m-root,12)))o.push(m);return o}
function degreeMidi(root,steps,deg,oct){const n=steps.length,o=Math.floor(deg/n),i=mod(deg,n);return root+steps[i]+12*(o+oct)}
function triad(root,steps,deg,seventh,base){const ns=[0,2,4].concat(seventh?[6]:[]).map(k=>degreeMidi(root,steps,deg+k,0));return ns.map(m=>m+12*Math.round((base-m)/12))}
function voice(prev,pcs,lo,hi){ /* pick the octave arrangement of pcs (pitch classes) closest to prev */
 const cands=[];const gen=(i,acc)=>{if(i===pcs.length){cands.push(acc.slice().sort((a,b)=>a-b));return}for(let m=lo;m<=hi;m++)if(mod(m,12)===pcs[i]&&!acc.includes(m)){acc.push(m);gen(i+1,acc);acc.pop()}};gen(0,[]);
 const ok=cands.filter(c=>c[c.length-1]-c[0]<=16);const pool=ok.length?ok:cands;if(!pool.length)return null;
 if(!prev)return pool.sort((a,b)=>Math.abs(avg(a)-64)-Math.abs(avg(b)-64))[0];
 let best=null,bs=1e9;for(const c of pool){let cost=0;for(let i=0;i<c.length;i++)cost+=Math.abs(c[i]-(prev[Math.min(i,prev.length-1)]));cost+=Math.abs(avg(c)-avg(prev))*2;if(cost<bs){bs=cost;best=c}}return best}
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
/* ---- pad discovery ---- */
function findPads(){const a=A(),out=[];for(let b=0;b<8;b++){a.kit(b).forEach((p,j)=>{if(p&&p.midi!=null)out.push({b,j,name:String(p.name||''),midi:Math.round(p.midi),role:p.role})})}return out}
const isBass=p=>/808|bass|sub|reese/i.test(p.name)||p.midi<48;
function pick(pads,pref,not){const c=pads.filter(p=>!not.some(n=>n&&n.b===p.b&&n.j===p.j));return c.find(p=>pref.test(p.name))||c[0]||null}
function plan(sty){const pads=findPads(),tonal=pads.filter(p=>!isBass(p)&&!/KICK|SNARE|HAT|CLAP|PERC|RIM|CRASH|FX/i.test(p.name)),bass=pads.filter(isBass);
 const bassP=bass.find(p=>/808/i.test(p.name))||bass[0]||null;const S=STY[sty];
 const chordP=pick(tonal,S.chordPref,[]);const leadP=pick(tonal.filter(p=>!chordP||p.b!==chordP.b||p.j!==chordP.j),S.leadPref,[chordP]);return{chord:chordP,bass:bassP,lead:leadP}}
/* ---- rhythm ---- */
const CH={hold:b=>[[0,3.85,1]],stab:b=>[[0,.75,1],[1.5,.5,.8],[2.5,1,.9]],soul:b=>[[0,1.4,1],[1.5,.5,.7],[2,1,.9],[3.5,.4,.6]]};
function bassPat(kind,bar,last,r){
 if(kind==='808'){const base=[[0,1.4,1],[2.5,.5,.85],[3,.9,.9]];if(last)return[[0,1.4,1],[2,.5,.8],[3.25,.4,.9],[3.5,.4,.8]];if(bar%2===1&&r()<.6)return[[0,1.4,1],[1.75,.25,.7],[3,.9,.9]];return base}
 if(kind==='walk')return last?[[0,.9,1],[1,.9,.8],[2,.9,.8],[3,.9,.9]]:[[0,1.9,1],[2,.9,.8],[3,.9,.8]];
 return last?[[0,.9,1],[1.5,.4,.7],[2.5,.9,.9]]:[[0,.9,1],[2.5,.9,.9]]}
function melody(rootPc,steps,chordsMidi,bars,sty,r){
 const notes=scaleNotes(rootPc,steps,67,86),ev=[],sparse=STY[sty].lead==='sparse';
 const rhythms=sparse?[[0,1.5,3],[0.5,2,3.5],[1,2.5]]:[[0,.5,1,1.5,2.5,3],[0,.75,1.5,2,3],[0.5,1,2,2.5,3.5]];
 const rh=rhythms[Math.floor(r()*rhythms.length)];
 const nearest=(m,arr)=>arr.reduce((b,x)=>Math.abs(x-m)<Math.abs(b-m)?x:b,arr[0]);
 let cur=nearest(76,notes);const motif=[];
 for(let i=0;i<rh.length;i++){const ch=chordsMidi[0].map(m=>m+12*Math.round((cur-m)/12));let pool=(i%2===0)?ch:notes;pool=pool.filter(m=>m>=67&&m<=86&&Math.abs(m-cur)<=5);if(!pool.length)pool=notes;cur=pool[Math.floor(r()*pool.length)];motif.push(cur)}
 for(let b=0;b<bars;b++){const ch=chordsMidi[b%chordsMidi.length],lastBar=b===bars-1,varied=b%2===1,m=motif.slice();
  if(varied){const k=m.length-1;const idx=notes.indexOf(nearest(m[k],notes));m[k]=notes[Math.max(0,Math.min(notes.length-1,idx+(r()<.5?-1:1)*(1+Math.floor(r()*2))))]}
  if(lastBar){const root=ch[0]+12*Math.round((74-ch[0])/12);m[m.length-1]=nearest(root,notes)}
  rh.forEach((t,i)=>{const nxt=rh[i+1]!==undefined?rh[i+1]:4;ev.push({t:b*4+t,m:m[i],d:Math.max(.2,Math.min(1.2,(nxt-t)*.9)),v:(i===0?.9:.7)+r()*.1})})}
 return ev}
/* ---- generate ---- */
function generate(o){o=o||{};const a=A(),sty=STY[o.style]?o.style:'dark',S=STY[sty],seed=o.seed||1,r=rng(seed*2654435761);
 const pl=plan(sty);if(!pl.chord||!pl.bass)return{ok:false,why:'Load instruments first (KEYS > + INSTRUMENTS), or kits with a bass and a tonal sound.'};
 const pat=o.pat!=null?o.pat:a.pat(),info=a.pats()[pat],bars=Math.max(1,info.bars||4);
 const root=a.root(),steps=(a.scaleSteps().length>=7?a.scaleSteps():[0,2,3,5,7,8,10]);
 const prog=(o.prog||PROG[sty][Math.floor(r()*PROG[sty].length)]),events=[],used=[];
 let prev=null;const chords=[];
 for(let b=0;b<bars;b++){const deg=prog[b%prog.length],tri=triad(root,steps,deg,S.seventh,60),pcs=tri.map(m=>mod(m,12));const v=voice(prev,pcs,55,79)||tri;prev=v;chords.push({deg,notes:v,rootPc:mod(degreeMidi(root,steps,deg,0),12)})}
 const cpad=pl.chord,bpad=pl.bass,lpad=o.noLead?null:pl.lead;const croot=a.padRoot(cpad.b,cpad.j),broot=a.padRoot(bpad.b,bpad.j);
 used.push(cpad.b+':'+cpad.j,bpad.b+':'+bpad.j);if(lpad)used.push(lpad.b+':'+lpad.j);
 const P=Object.assign({chord:true,bass:true,lead:true},o.parts||{});
 if(P.chord)chords.forEach((c,b)=>{CH[S.chord](b).forEach(([t,d,vel])=>{c.notes.forEach(m=>events.push({t:b*4+t,b:cpad.b,p:cpad.j,v:Math.min(1,.55*vel+.12+r()*.06),st:m-croot,d}))})});
 const bassLo=broot<40?30:40;
 if(P.bass)chords.forEach((c,b)=>{let m=c.rootPc;while(m<bassLo)m+=12;while(m>bassLo+11)m-=12;const last=b%4===3||b===bars-1;
  bassPat(S.bass,b,last,r).forEach(([t,d,vel],i)=>{let n=m;if(last&&i>=2)n=m+(i===3?7:0);events.push({t:b*4+t,b:bpad.b,p:bpad.j,v:.8*vel,st:n-broot,d})})});
 if(lpad&&P.lead){const lroot=a.padRoot(lpad.b,lpad.j);melody(root,steps,chords.map(c=>c.notes),bars,sty,r).forEach(n=>events.push({t:n.t,b:lpad.b,p:lpad.j,v:Math.min(1,n.v*.8),st:n.m-lroot,d:n.d}))}
 const n=a.writeNotes(pat,events,{replacePads:used});
 return{ok:true,n,pat,bars,style:sty,seed,prog:chords.map(c=>c.deg),chord:cpad.name,bass:bpad.name,lead:lpad&&lpad.name,keyPc:root,chords:chords.map(c=>c.notes)}}
/* ---- whole song: each named section gets the parts that fit it, same key, progression and seed ---- */
const SEC=[[/intro/i,{chord:true,bass:false,lead:false}],[/verse/i,{chord:true,bass:true,lead:false}],[/hook|chorus/i,{chord:true,bass:true,lead:true}],[/bridge/i,{chord:true,bass:false,lead:true}],[/outro/i,{chord:true,bass:false,lead:false}]];
async function songAll(o){o=o||{};const a=A(),sty=STY[o.style]?o.style:'dark',seed=o.seed||1;let pats=a.pats().filter(p=>p.name);
 if(!pats.length)return{ok:false,why:'Build a song first (BUILD page), so the sections have names.'};
 if(!plan(sty).chord||!plan(sty).bass){if(window.BC16_inst)await BC16_inst.addAll()}
 const prog=PROG[sty][Math.floor(rng(seed*2654435761)()*PROG[sty].length)],done=[];
 for(let k=0;k<pats.length;k++){const p=pats[k],rule=SEC.find(r=>r[0].test(p.name)),parts=rule?rule[1]:{chord:true,bass:true,lead:false};
  const r=generate({style:sty,seed,pat:p.i,prog,parts});if(!r.ok)return r;done.push({pat:p.i,name:p.name,parts:Object.keys(parts).filter(x=>parts[x]),n:r.n})}
 let tex=null;if(window.BC16_tex&&o.texture!==false){tex=[];for(let k=0;k<pats.length;k++){const p=pats[k],next=pats[k+1],hookNext=next&&/hook|chorus/i.test(next.name),first=k===0;
   const r=await BC16_tex.generate({pat:p.i,forceImpact:!first,impact:!first,riser:!!hookNext,dust:true});tex.push({pat:p.i,ok:r.ok})}}
 return{ok:true,done,tex,style:sty,seed}}
/* ---- UI (a section in the INSTRUMENTS sheet) ---- */
function ui(){const card=document.querySelector('#inBox .inCard');if(!card||$('hmBox'))return;const d=document.createElement('div');d.id='hmBox';
 d.innerHTML='<div class="hmHd"><b>WRITE CHORDS + BASS + MELODY</b><small>Into the current pattern, in the song\'s key. Only the pads it plays are replaced.</small></div><div class="hmRow"><select id="hmSty" aria-label="Style">'+Object.keys(STY).map(k=>'<option value="'+k+'">'+STY[k].name+'</option>').join('')+'</select><button class="kpb on" id="hmGo">WRITE</button><button class="kpb sm" id="hmAgain">ANOTHER TAKE</button><button class="kpb" id="hmSong" title="Every named section gets the parts that fit it">WRITE WHOLE SONG</button></div><div id="hmOut" role="status"></div>';
 card.insertBefore(d,card.querySelector('.inFoot'));let seed=1;
 const run=async again=>{const out=$('hmOut');out.textContent='Writing…';const a=A();let pl=plan($('hmSty').value);
  if(!pl.chord||!pl.bass){if(window.BC16_inst){const r=await BC16_inst.addAll();if(!r){out.textContent='No free pads for the instruments. Clear a bank first.';return}}}
  if(again)seed++;const r=generate({style:$('hmSty').value,seed});
  out.textContent=r.ok?('Wrote '+r.n+' notes to P'+(r.pat+1)+': '+r.chord+' chords, '+r.bass+' bass'+(r.lead?', '+r.lead+' melody':'')+'. Press play. UNDO takes it back.'):r.why;
  if(r.ok&&window.BC16_keys&&BC16_keys.isOpen())try{BC16_keys.smart()}catch(e){}};
 d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='hmSong'){$('hmOut').textContent='Writing every section…';songAll({style:$('hmSty').value,seed}).then(r=>{$('hmOut').textContent=r.ok?('Wrote '+r.done.length+' sections: '+r.done.map(x=>x.name).join(', ')+'. Press play on SONG.'):r.why})}
  if(b.id==='hmGo')run(false);if(b.id==='hmAgain')run(true)})}
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#kpInst'))setTimeout(ui,50)});
window.BC16_harm={songAll,generate,plan,_voice:voice,_triad:triad,_styles:Object.keys(STY),ui};
})();
