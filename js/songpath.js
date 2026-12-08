/* BC-16 SONG PATH: one guided route from "no sounds" to "finished song". Six steps; each step says what it is for,
   shows a live tick when the app can really tell it is done, opens the right tool, and SHOW ME points at the real button.
   Also a map of where every tool lives, and a quick FIX A MISTAKE row. It only opens things that already exist. */
(function(){
'use strict';
const $=id=>document.getElementById(id),A=()=>window.DBC_OS,has=f=>{try{return!!f()}catch(e){return false}};
const S={open:false,sel:0};
const opened=k=>{try{return localStorage.getItem('bc16:path:'+k)==='1'}catch(e){return false}},mark=k=>{try{localStorage.setItem('bc16:path:'+k,'1')}catch(e){}};
const anySound=()=>has(()=>{const a=A();for(let b=0;b<8;b++)if(a.kit(b).some(Boolean))return true;return false});
const hasHits=()=>has(()=>A().pats().some(p=>p.hits>0));
const mixTouched=()=>has(()=>{const m=A().mixGet();return m.drum!==1||m.mus!==1||m.lo||m.mi||m.hi||m.dM||m.mM||m.dS||m.mS||m.glue!==.5||m.ceil!==-1});
const STEPS=[
 {n:'GET YOUR SOUNDS',why:'Add your zips or folders once. The app sorts every sound (drums, 808s, chops, loops, vocals) and keeps them in a row of kits you can load onto the pads.',
  done:()=>anySound(),sel:'#hwKits',acts:[['OPEN MY KITS',()=>BC16_kits.open()],['RANDOM KIT FROM ALL MY KITS',()=>BC16_kits.randomKit()]]},
 {n:'MAKE A BEAT',why:'Play the pads and record a drum loop. The workstation shows all 16 pads, the meters and the transport together, and its KITS row swaps kits without leaving.',
  done:()=>hasHits(),sel:'#hwWs',acts:[['OPEN THE WORKSTATION',()=>BC16_ws.open()],['STEP SEQUENCER',()=>OS.go('sequence')]]},
 {n:'ADD CHORDS AND MELODY',why:'Let the app write chords, bass and a melody that fit your key, or play them yourself on the full-screen keys. Real instruments come built in.',
  done:()=>has(()=>BC16_inst.state().added.length>0),sel:'#rail .rb[data-grp="keys"]',acts:[['WRITE IT FOR ME',()=>BC16_harm.ui()],['PLAY IT MYSELF',()=>BC16_keys.open()],['ADD INSTRUMENTS',()=>BC16_inst.open()]]},
 {n:'BUILD THE SONG',why:'Turn your loops into a full song: intro, verse, hook, outro. Let the song writer lay it out, or arrange the parts by hand.',
  done:()=>has(()=>A().song().list.length>0),sel:'#rail .rb[data-grp="song"]',acts:[['WRITE THE WHOLE SONG',()=>BC16_harm.ui()],['ARRANGE BY HAND',()=>OS.go('build')]]},
 {n:'MIX IT',why:'Set the drum and music levels, shape the tone, and keep the peaks under control. What you set here is what the exported file uses too.',
  done:()=>mixTouched(),sel:'#hwMix',acts:[['OPEN THE MIXER',()=>BC16_mix.open()]]},
 {n:'SAVE AND EXPORT',why:'Save the project so you can reopen it, and export the song as WAV, MP3 or MIDI.',
  done:null,sel:'#rail .rb[data-grp="proj"]',acts:[['EXPORT THE SONG',()=>OS.go('song')],['SAVE / REOPEN PROJECTS',()=>OS.go('project')]]}];
const HOW={"0": ["Open MY KITS, then press ADD ZIPS and select all your zips at once (touch and hold the first, tap the rest), or press SCAN DOWNLOADS to read your whole Downloads folder.", "The app opens each zip, sorts every sound into drums, 808s, chops, loops, vocals and FX, and labels it. Zips over 400 MB: unzip them into a folder inside Downloads first.", "Tap a kit card, then LOAD PACK to put it on the pads. UNDO brings the old sounds back.", "In the workstation, the KITS row swaps kits, and RANDOM KIT fills a bank with a mix of sounds from all your kits."], "1": ["Open the workstation: 16 pads, meters and transport on one screen. Tap a pad to select and play it.", "Press REC, then PLAY, and tap the pads to record a loop. UNDO takes the last take back.", "Turn the encoder to change the selected pad (level, pitch and more). Press = next setting, hold = reset.", "Each pattern (P1\u2013P16) holds one part, like a drum loop or a hook. Use the step sequencer to draw hits instead of playing them."], "2": ["WRITE IT FOR ME: pick a style and press the generate button. It writes chords, bass and a melody in one key and puts them on pads. Press again for a different version.", "PLAY IT MYSELF: the full-screen keys lock to a scale so every note fits. REC records what you play into the pattern.", "ADD INSTRUMENTS puts the built-in piano, bass, bells and more on pads, so you do not need a sample for melody."], "3": ["WRITE THE WHOLE SONG lays out intro, verse, hook and outro from your parts and writes each section.", "Or ARRANGE BY HAND: loop a part, play the next part over it, press NEXT PART, and repeat until the song is done.", "The song order lives in the arranger. Change the order there, then press PLAY to hear the whole song."], "4": ["Drums and Music have their own faders, mute and solo. Master is the final level.", "LOW, MID and HIGH shape the tone. GLUE tightens the mix. LIMITER CEILING sets the highest peak the output can reach.", "Exports use the same chain you hear live. This is a simple finishing chain, not a full mastering suite, so check the export on your own speakers."], "5": ["EXPORT THE SONG: choose WAV, MP3 or MIDI on the song page.", "TAKE REC in the top bar records a live performance as audio.", "SAVE / REOPEN PROJECTS keeps versions you can come back to and change later."]};
const MAP=[['Kits, zips, folders',0,()=>BC16_kits.open()],['Pads and drum loops',1,()=>BC16_ws.open()],['Step sequencer',1,()=>OS.go('sequence')],['Keys, chords, melody',2,()=>BC16_keys.open()],['Built-in instruments',2,()=>BC16_inst.open()],['Whole-song writer',3,()=>BC16_harm.ui()],['Song builder (by hand)',3,()=>OS.go('build')],['Mixer and limiter',4,()=>BC16_mix.open()],['Export',5,()=>OS.go('song')],['Projects',5,()=>OS.go('project')],['Chop a song into pads',null,()=>OS.go('chop')],['Beat Brain presets',null,()=>OS.go('brain')]];
function here(){for(let i=0;i<STEPS.length;i++){const d=STEPS[i].done;if(d&&!has(d))return i}return STEPS.length-1}
function mount(){if($('spBox'))return;const d=document.createElement('div');d.id='spBox';d.hidden=true;d.setAttribute('role','dialog');d.setAttribute('aria-label','Song path');document.body.appendChild(d);
 d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset;if(a.x)return close();if(a.go!=null){S.sel=+a.go;return render()}
  if(a.act!=null){const st=STEPS[S.sel],act=st.acts[+a.act];close();try{act[1]()}catch(x){try{OS.say('That tool is not ready yet. Load or add sounds first.')}catch(y){}}mark('s'+S.sel);return}
  if(a.show!=null){const st=STEPS[+a.show];close();pulse(st.sel);return}
  if(a.map!=null){const m=MAP[+a.map];close();try{m[2]()}catch(x){}return}
  if(a.fix==='undo'){const u=$('osUndo');if(u)u.click();return}})}
function pulse(sel){const el=document.querySelector(sel);if(!el||!el.getClientRects().length)return;try{el.scrollIntoView({block:'center',inline:'center',behavior:'smooth'})}catch(e){}el.classList.add('spPulse');setTimeout(()=>el.classList.remove('spPulse'),5000)}
function render(){const d=$('spBox');if(!d)return;const h=here(),st=STEPS[S.sel];
 d.innerHTML='<div class="spCard"><header><b>SONG PATH</b><span class="spSp"></span><button class="spb" data-x="1" aria-label="Close">✕</button></header>'+
  '<ol class="spNav" aria-label="Steps">'+STEPS.map((s,i)=>{const dn=s.done&&has(s.done);return'<li><button class="spN'+(i===S.sel?' on':'')+(dn?' dn':'')+(i===h?' here':'')+'" data-go="'+i+'" aria-label="Step '+(i+1)+': '+s.n+(dn?', done':'')+(i===h?', you are here':'')+'"><i>'+(dn?'✓':i+1)+'</i><span>'+s.n+'</span></button></li>'}).join('')+'</ol>'+
  '<section class="spStep"><h3>'+(S.sel+1)+'. '+st.n+(S.sel===h?' <em>YOU ARE HERE</em>':'')+'</h3><p>'+st.why+'</p><div class="spActs">'+st.acts.map((a,i)=>'<button class="spb pri" data-act="'+i+'">'+a[0]+'</button>').join('')+'<button class="spb" data-show="'+S.sel+'">SHOW ME WHERE</button></div>'+
  '<details class="spHow"><summary>HOW THIS STEP WORKS</summary><ol>'+(HOW[S.sel]||[]).map(t=>'<li>'+t+'</li>').join('')+'</ol></details><div class="spNx">'+(S.sel>0?'<button class="spb" data-go="'+(S.sel-1)+'">◀ BACK</button>':'<span></span>')+(S.sel<STEPS.length-1?'<button class="spb" data-go="'+(S.sel+1)+'">NEXT STEP ▶</button>':'')+'</div></section>'+
  '<details class="spMap"><summary>WHERE IS EVERYTHING?</summary><div class="spGrid">'+MAP.map((m,i)=>'<button class="spb" data-map="'+i+'"><small>'+(m[1]==null?'EXTRA':'STEP '+(m[1]+1))+'</small>'+m[0]+'</button>').join('')+'</div></details>'+
  '<div class="spFix"><b>MADE A MISTAKE?</b><button class="spb" data-fix="undo">↶ UNDO LAST ACTION</button><small>Every kit load, pad edit, mixer move and song write can be undone.</small></div></div>'}
function open(step){mount();S.open=true;S.sel=step==null?here():step;render();$('spBox').hidden=false}
function close(){const d=$('spBox');if(d)d.hidden=true;S.open=false}
addEventListener('keydown',e=>{if(S.open&&e.key==='Escape')close()});
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#hwPath'))open()});
window.BC16_path={open,close,isOpen:()=>S.open,steps:()=>STEPS.map((s,i)=>({n:s.n,done:s.done?has(s.done):null,here:i===here()})),here};
})();
