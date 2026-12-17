/* MAKE: the one-screen way to make a beat.
   Song in -> vibe -> one button -> a finished, arranged beat you can play, reroll and export.
   It drives the real engine (DBC_OS.quick); the full studio stays one tap away. */
(()=>{
const $=id=>document.getElementById(id);
const Q=()=>window.DBC_OS&&DBC_OS.quick;
const LS={get:(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const VIBES=[
 {id:'det',name:'Bounce',say:'head-nod groove'},
 {id:'trap',name:'Trap',say:'808s, rolling hats'},
 {id:'drill',name:'Drill',say:'sliding, dark'},
 {id:'boom',name:'Boom bap',say:'classic, dusty'},
 {id:'flip',name:'Sample flip',say:'chops lead the beat'}];
/* the song chain the engine writes: P1 beat, P2 beat+loop, P3 breakdown, P4 hook */
const PART=['Intro','Verse','Lift','Verse','Break','Hook','Hook','Outro'];
const S={vibe:null,energy:LS.get('bc16:qen',60),seed:LS.get('bc16:qseed',1),
 drums:true,music:true,building:false,lastKey:'',want:false,suggested:null};

/* a vibe that fits the song: picked from its tempo, so the first try already sounds right */
const GMAP={trap:'trap',drill:'drill',boombap:'boom',lofi:'boom',gfunk:'det',detroit:'det',phonk:'trap'};
/* ask the engine what it hears (drum pattern + tempo); fall back to tempo alone */
function hear(bpm){try{const g=window.OS&&OS.genreGuess&&OS.genreGuess();if(g&&GMAP[g.g])return{v:GMAP[g.g],why:g.why}}catch(e){}return{v:suggest(bpm),why:Math.round(bpm)+' BPM'}}
function suggest(bpm){if(!bpm)return'det';if(bpm>=136&&bpm<=150)return'drill';if(bpm>=130||bpm<72)return'trap';if(bpm>=84&&bpm<=98)return'boom';return'det'}

function el(t,a,h){const e=document.createElement(t);if(a)for(const k in a)e.setAttribute(k,a[k]);if(h!=null)e.innerHTML=h;return e}
function build(){
 const w=el('div',{id:'qk',role:'dialog','aria-label':'Make a beat'});
 w.innerHTML=`
 <header class="qk-top"><div class="qk-brand"><b>BC-16</b><span>MAKE A BEAT</span></div>
  <div class="qk-chip" id="qkInfo">No song yet</div>
  <button class="qk-link" id="qkStudio" title="Every machine: chop, pads, sequencer, keys, mixer">Full studio →</button></header>
 <main class="qk-body">
  <section class="qk-step" id="qkS1"><div class="qk-n">1</div><div class="qk-c">
   <h2>Pick a sound</h2><p class="qk-sub" id="qkSrcSay">Any song or sample. Tempo, key and every hit are found for you.</p>
   <div class="qk-row"><label for="f" class="qk-btn qk-big" id="qkLoad">Use my song</label>
   <button class="qk-btn qk-big qk-alt" id="qkDemo">▶ Try the demo</button></div></div></section>
  <section class="qk-step" id="qkS2"><div class="qk-n">2</div><div class="qk-c">
   <h2>Pick a vibe</h2><p class="qk-sub" id="qkVibeSay">The ★ one fits your song's tempo.</p>
   <div class="qk-vibes" id="qkVibes">${VIBES.map(v=>`<button class="qk-vibe" data-v="${v.id}"><b>${v.name}</b><small>${v.say}</small></button>`).join('')}</div>
   <div class="qk-en"><span>Chill</span><input type="range" id="qkEn" min="0" max="100" value="${S.energy}" aria-label="Energy"><span>Hype</span></div></div></section>
  <section class="qk-step" id="qkS3"><div class="qk-n">3</div><div class="qk-c">
   <button class="qk-btn qk-make" id="qkMake">Make the beat</button>
   <div class="qk-say" id="qkSay" aria-live="polite"></div>
   <div class="qk-player" id="qkPlayer" hidden>
    <button class="qk-play" id="qkPlay" aria-label="Play">▶</button>
    <div class="qk-parts" id="qkParts">${PART.map((p,i)=>`<span data-i="${i}">${p}</span>`).join('')}</div>
    <div class="qk-tools">
     <button class="qk-btn" id="qkNew" title="Same vibe, a different take">↻ New take</button>
     <button class="qk-btn qk-tog on" id="qkDrums">Drums</button>
     <button class="qk-btn qk-tog on" id="qkMusic">Music</button>
     <button class="qk-btn" id="qkUndo">↩ Undo</button>
     <button class="qk-btn qk-save" id="qkWav">⬇ Save WAV</button>
     <button class="qk-btn" id="qkMidi">⬇ MIDI</button>
    </div>
    <p class="qk-sub">Want to change one drum or record over it? Open the <a href="#" id="qkStudio2">full studio</a>: everything you made is already there.</p>
   </div></div></section>
 </main>`;
 document.body.append(w);
 $('qkDemo').onclick=()=>{S.want=true;say('Loading the demo…');$('demo').click()};
 $('qkLoad').addEventListener('click',()=>{S.want=true});
 $('qkVibes').onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;S.vibe=b.dataset.v;LS.set('bc16:qvibe',S.vibe);paint();if(built())make()};
 let enT=0;$('qkEn').oninput=e=>{S.energy=+e.target.value;LS.set('bc16:qen',S.energy);clearTimeout(enT);if(built())enT=setTimeout(make,450)};
 $('qkMake').onclick=()=>make();
 $('qkNew').onclick=()=>{S.seed=(S.seed%997)+1;LS.set('bc16:qseed',S.seed);make()};
 $('qkPlay').onclick=()=>{const q=Q();if(!q)return;if(q.state().playing)q.stop();else q.play();paint()};
 $('qkDrums').onclick=()=>mute('drums');$('qkMusic').onclick=()=>mute('music');
 $('qkUndo').onclick=()=>{Q().undo();say('Undone.')};
 $('qkWav').onclick=wavOut;$('qkMidi').onclick=()=>{try{Q().midi();say('MIDI saved: one track per sound, ready for any DAW.')}catch(e){say('Could not save MIDI: '+(e.message||e))}};
 const toStudio=e=>{if(e)e.preventDefault();hide();LS.set('bc16:home','studio');/* they already made a beat: skip the 10-machine welcome */const wl=$('welcome');if(wl){LS.set('bc16:welcomed',1);wl.remove()}};
 $('qkStudio').onclick=toStudio;$('qkStudio2').onclick=toStudio;
 return w}

function built(){const q=Q();return!!(q&&q.state().built)}
function say(t){const s=$('qkSay');if(s)s.textContent=t}
function mute(which){S[which]=!S[which];const H=window.DBC_OS;try{if(H&&H.mixSet)H.mixSet(which==='drums'?'dM':'mM',!S[which])}catch(e){}paint();say(S[which]?(which==='drums'?'Drums back in.':'Music back in.'):(which==='drums'?'Drums muted: hear the music on its own.':'Music muted: drums only.'))}

async function make(){const q=Q();if(!q||S.building)return;const st=q.state();if(!st.ready){say('Pick a sound first: your song or the demo.');return}
 S.building=true;paint();const v=VIBES.find(x=>x.id===(S.vibe||S.suggested))||VIBES[0];
 say('Building a '+v.name.toLowerCase()+' beat: sorting your sounds, writing drums, arranging the song…');
 try{await q.build({style:v.id,energy:S.energy,seed:S.seed,play:true});
  if(!S.shown){S.shown=true;const pl=$('qkPlayer');setTimeout(()=>pl&&pl.scrollIntoView({behavior:'smooth',block:'center'}),120)}
  say(v.name+' beat ready at '+q.state().bpm+' BPM. It plays the whole song: intro, verses, hook. Change the vibe or energy and it rebuilds itself.')}
 catch(e){say('Could not build: '+(e.message||e))}
 S.building=false;paint()}

async function wavOut(){const H=window.DBC_OS,b=$('qkWav');if(!H||!H.renderScope)return;b.disabled=true;say('Rendering the full song to WAV…');
 try{const r=await H.renderScope('song');H.renderDownload?H.renderDownload(r,(Q().state().name||'beat').replace(/\.[^.]+$/,'')+'_'+((S.vibe||S.suggested)||'beat')):null;
  say('Saved: '+r.dur.toFixed(0)+' s WAV of the whole song.')}catch(e){say('Could not render: '+(e.message||e))}b.disabled=false}

function paint(){const q=Q(),w=$('qk');if(!w||!q)return;const st=q.state();
 if(st.ready){const k=st.name+'|'+st.songBpm;if(k!==S.lastKey){S.lastKey=k;S.vibe=null;/* new song: start from what fits it */const h=hear(st.songBpm);S.suggested=h.v;const vn=(VIBES.find(x=>x.id===h.v)||{}).name;$('qkVibeSay').textContent='★ '+vn+' fits your song: '+h.why+'. Pick any vibe you like.';
   if(S.want){S.want=false;setTimeout(()=>{if(!built())make()},150)}}
  $('qkInfo').textContent=(st.name?st.name.replace(/\.[^.]+$/,'').slice(0,28)+' · ':'')+st.songBpm+' BPM'+(st.key?' · '+st.key:'')+(st.cam?' ('+st.cam+')':'');
  $('qkSrcSay').textContent='Loaded. Load another song any time: everything rebuilds around it.'}
 w.classList.toggle('has-src',st.ready);w.classList.toggle('has-beat',st.built);
 document.querySelectorAll('#qkVibes [data-v]').forEach(b=>{b.classList.toggle('on',b.dataset.v===(S.vibe||S.suggested));b.classList.toggle('star',b.dataset.v===S.suggested)});
 $('qkMake').disabled=S.building||!st.ready;$('qkMake').textContent=S.building?'Building…':st.built?'↻ Rebuild':'Make the beat';
 $('qkPlayer').hidden=!st.built;$('qkPlay').textContent=st.playing?'■':'▶';$('qkPlay').classList.toggle('on',st.playing);
 $('qkDrums').classList.toggle('on',S.drums);$('qkMusic').classList.toggle('on',S.music);
 ['qkNew','qkUndo','qkWav','qkMidi'].forEach(id=>$(id).disabled=S.building);
 const pi=st.playing?st.songPos:-1;document.querySelectorAll('#qkParts span').forEach(s=>s.classList.toggle('on',+s.dataset.i===pi))}

let timer=0;
function show(){const w=$('qk')||build();try{const m=DBC_OS.mixGet();S.drums=!m.dM;S.music=!m.mM}catch(e){}w.hidden=false;document.body.classList.add('qk-open');clearInterval(timer);timer=setInterval(paint,250);paint()}
function hide(){const w=$('qk');if(w)w.hidden=true;document.body.classList.remove('qk-open');clearInterval(timer)}

/* a way back from the studio: MAKE sits at the top of the rail */
function pin(n){if($('qkPin'))return;const rail=$('rail');if(!rail){if((n|0)<40)setTimeout(()=>pin((n|0)+1),250);return}
 const b=el('button',{id:'qkPin',class:'rb qk-rb',title:'Make a beat on one screen','aria-label':'Make a beat'},'<b>⚡</b><span>MAKE</span><i class="rled"></i>');
 b.onclick=()=>{LS.set('bc16:home','make');show()};const br=rail.querySelector('.brand');if(br)br.after(b);else rail.prepend(b)}

window.BC16_quick={show,hide,suggest,state:()=>({...S})};
function boot(){pin();const home=new URLSearchParams(location.search).get('home');if(home==='studio')return;if(home==='make'||LS.get('bc16:home','make')!=='studio')show()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
