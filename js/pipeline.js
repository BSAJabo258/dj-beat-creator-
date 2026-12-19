/* BC-16 PIPELINE: the six production stages on the rail are the instrument's navigation.
   SOURCE -> PREPARE -> PADS -> MAKE -> ARRANGE -> FINISH, one project, one workspace.
   This file only reads the engine (DBC_OS, OS) and runs its existing services; it adds no audio code.
   - each stage lights DONE when its work exists in the project, and the next stage to do is lit NEXT;
   - AUTO runs the whole chain with the engine's own decisions (genre from the groove, kits, parts, song),
     skipping what is already done, as one undo step, then plays the song. */
(()=>{
const $=id=>document.getElementById(id);
const A=()=>window.DBC_OS,OS=()=>window.OS;
const say=t=>{try{OS().say(t)}catch(e){}};
const GMAP={trap:'trap',drill:'drill',boombap:'boom',lofi:'boom',gfunk:'det',detroit:'det',phonk:'trap'};
const VNAME={det:'bounce',trap:'trap',drill:'drill',boom:'boom bap',flip:'sample flip'};
let exported=false,pending=false,running=false,lastReady=false;

/* what the project already holds, per stage */
function status(){const a=A();if(!a||!a.quick)return{};const q=a.quick.state();let kit=0,hits=0;
 try{for(let b=0;b<8;b++)kit=Math.max(kit,a.kit(b).filter(Boolean).length)}catch(e){}try{hits=a.patInfo().reduce((n,p)=>n+p.hits,0)}catch(e){}
 return{home:q.ready,chop:q.ready&&(a.nSlices?a.nSlices()>0:q.ready),kit:kit>=4,pads:hits>0,song:q.songLen>0&&hits>0,proj:exported,busy:q.busy||running}}
const ORDER=['home','chop','kit','pads','song','proj'];
function paint(){const s=status(),r=$('rail');if(!r)return;
 /* the producer-plan card never covers the pipeline: on a top rail (portrait) it sits under it */
 {const c=$('smartCard');if(c){const rr=r.getBoundingClientRect(),cr=c.getBoundingClientRect();if(rr.width>rr.height&&cr.top<rr.bottom&&cr.bottom>rr.top){c.style.setProperty('top',(rr.bottom+6)+'px','important');c.style.setProperty('bottom','auto','important');c.style.setProperty('max-height','calc(100vh - '+(rr.bottom+80)+'px)','important');c.style.setProperty('overflow','auto','important')}}}const next=ORDER.find(k=>!s[k]);
 r.querySelectorAll('.rb.pst').forEach(b=>{const k=b.dataset.grp;b.classList.toggle('done',!!s[k]);b.classList.toggle('next',k===next)});
 /* setup after a load also shows as busy, but AUTO can still be pressed: its build waits for that setup */const au=$('pAuto');if(au){au.classList.toggle('busy',!!s.busy);au.disabled=running}
 const rd=!!s.home;if(rd&&!lastReady&&pending){pending=false;setTimeout(auto,200)}lastReady=rd}

function style(){try{const g=OS().genreGuess();if(g&&GMAP[g.g])return{v:GMAP[g.g],why:g.why}}catch(e){}return{v:'det',why:'a steady groove'}}

/* a project started from the kit library has no real song: AUTO writes the parts from the loaded kit instead of
   building kits from the placeholder click track */
const kitFirst=()=>{try{return !!window.BC16_kitFirst&&/^Empty_Project/.test(A().quick.state().name)}catch(e){return false}};
async function autoKit(){const a=A();const PLAN=[[0,'verse'],[1,'hook'],[2,'bridge'],[3,'intro']];let n=0;
 for(const [pi,sec] of PLAN){const r=a.writePart(pi,sec,0,'all');if(r<0){say('AUTO needs drum sounds on the pads: load a kit from SOURCE → MY KITS & PACKS (LOAD WHOLE PACK gives it the most to work with).');return false}n+=r}
 a.songSet([3,0,0,1,0,2,1,1]);a.playSong(0);OS().go('build');
 const roles=new Set();for(let b=0;b<8;b++)a.kit(b).forEach(p=>p&&p.role&&roles.add(p.role));const miss=['kick','snare','hat'].filter(r=>![...roles].some(x=>x.indexOf(r)===0));
 say('⚡ Done: 4 parts ('+n+' hits) and an 8-section song written from your kit, playing now.'+(miss.length?' Your kit has no '+miss.join(' / ')+': LOAD WHOLE PACK or add those sounds for a fuller beat.':'')+' UNDO takes it back.');return true}
/* AUTO: run the chain on the engine. Kits + 4 parts + 8-part song are one build (one undo step). */
async function auto(){const a=A();if(!a||!a.quick||running)return;const q=a.quick.state();
 if(!q.ready){pending=true;OS().go('start');say('SOURCE first: load a sound (or press DEMO BEAT). AUTO finishes the rest as soon as it is in.');return}
 running=true;{const c=$('smartCard');if(c)c.remove()}paint();
 if(kitFirst()){try{await autoKit()}catch(e){say('AUTO stopped: '+(e.message||e))}running=false;paint();return}
 const st=style();
 say('⚡ AUTO: '+VNAME[st.v]+' fits this sound ('+st.why+'). Preparing chops, laying out pads, writing parts, arranging the song…');
 try{await a.quick.build({style:st.v,energy:60,play:true});
  OS().go('build');
  say('⚡ Done: '+VNAME[st.v]+' beat at '+a.quick.state().bpm+' BPM, 4 parts, 8-section song, playing now. Change any pad, part or section; UNDO takes the whole build back. FINISH exports it.')}
 catch(e){say('AUTO stopped: '+(e.message||e))}
 running=false;paint()}

function demo(){pending=true;const d=$('demo');if(d)d.click()}
function autoNext(){pending=true}

function boot(){const au=$('pAuto');if(!au){setTimeout(boot,200);return}
 au.onclick=auto;
 /* FINISH lights once something is exported */
 document.addEventListener('click',e=>{if(e.target.closest('#psXwav,#psXmid,#ewav,#xw2,#xi2,#dw,#psPrintDl,[data-export]'))exported=true},true);
 setInterval(paint,300);paint()}
window.BC16_pipe={auto,demo,autoNext,status,style};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
