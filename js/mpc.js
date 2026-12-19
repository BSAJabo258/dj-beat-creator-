/* BC-16 MPC: the workstation is the instrument and the main screen.
   Left: the 16 pads (or the KEYS surface), bank buttons and the performance strip
         (FULL LEVEL, HALF LEVEL, 16 LEVELS, NOTE REPEAT + rate, PAD MUTE, ERASE, TC, KEYS).
   Right: ONE control bay with category tabs. The bay always follows the selected pad / sample / pattern / section:
         PAD · SAMPLE · EDIT · MIX · FX · INST · SEQ · ARRANGE · AUTOMATE · AI
         Each tab: what is selected, four Q-LINK knobs, one big encoder (the focused Q-LINK), a tool (waveform, steps,
         faders, FX pads, sections, lanes, the docked pack bar) and its buttons.
   Every control calls the engine (DBC_OS / DBC_HW / OS / BC16_*). No audio code lives here. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const A=()=>window.DBC_OS,H=()=>window.DBC_HW,O=()=>window.OS,WS=()=>window.BC16_ws;
const LSg=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}};
const LSs=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),BL='ABCDEFGH',NN=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ready=()=>{try{return A().ready()}catch(e){return false}};
const say=t=>{const m=$('mbMsg');if(m)m.textContent=t;try{O().say(t)}catch(e){}};
const QM=(()=>{try{return new URLSearchParams(location.search).get('mode')}catch(e){return null}})();
const TABS=[['pad','PAD'],['sample','SAMPLE'],['edit','EDIT'],['mix','MIX'],['fx','FX'],['inst','INST'],['seq','SEQ'],['arr','ARRANGE'],['auto','AUTOMATE'],['ai','AI']];
const M={tab:LSg('bc16:mpc:tab','pad'),focus:{},sec:-1,page:0,lane:'flt',browse:0,sview:LSg('bc16:mpc:sview','pack'),fine:false,keys:false,kmode:LSg('bc16:mpc:kmode','piano'),oct:0,chord:'triad',sus:false,held:new Map(),susp:[],sig:'',wsig:'',patWant:null,left:false,take:1,lastAI:''};

/* ---------- selection: the workstation's selected pad ---------- */
function sel(){const a=A();if(!a||!ready())return null;const b=a.bank();let s=null;try{s=WS().state().sel}catch(e){}
 if(s&&s.b===b)return s;const j=a.kit(b).findIndex(Boolean);return j<0?null:{b,j}}
const lab=s=>s?BL[s.b]+String(s.j+1).padStart(2,'0'):'--';
const hear=()=>{const s=sel();if(s)A().padHit(s.b,s.j,.9)};

/* ---------- formatting ---------- */
const fSt=v=>(v>0?'+':'')+v+' st',fMs=v=>Math.round(v)+' ms',fPct=v=>Math.round(v)+'%',fPan=v=>!v?'C':v<0?'L'+(-v):'R'+v,fFlt=v=>!v?'off':v<0?'LP '+(-v):'HP '+v,fX=v=>Math.round(v*100)+'%';
const QV=[[0,'OFF'],[1,'1/4'],[.5,'1/8'],[1/3,'1/8T'],[.25,'1/16'],[1/6,'1/16T'],[.125,'1/32']];
const NRV=[[1,'1/4'],[.5,'1/8'],[1/3,'1/8T'],[.25,'1/16'],[1/6,'1/16T'],[.125,'1/32']];
const qName=v=>(QV.find(x=>Math.abs(x[0]-v)<1e-3)||[0,'OFF'])[1];

/* ---------- context per tab ---------- */
function padP(s,k,l,min,max,step,fmt){const a=A();return{k,l,min,max,step,fmt,hear:true,def:k==='gain'?100:0,get:()=>{const x=a.padGet(s.b,s.j);return x?+(x[k]||0):0},set:(v,begin)=>a.padParam(s.b,s.j,k,v,begin)}}
function mixP(k,l,min,max,step,fmt){return{k,l,min,max,step,fmt,def:{drum:1,mus:1,lo:0,mi:0,hi:0,glue:.4,ceil:-1}[k],get:()=>+A().mixGet()[k],set:v=>A().mixSet(k,v)}}
function noSong(C){C.info='No sound loaded';C.sub='Load a song, a loop, a folder or a kit. Tempo, key and every hit are found for you.';
 C.buttons.push({l:'LOAD SOUND',file:true,pri:true},{l:'DEMO BEAT',act:()=>{const d=$('demo');if(d)d.click()}},{l:'KITS & PACKS',act:()=>window.BC16_kits&&BC16_kits.open()});return C}
function ctx(){const a=A(),tab=M.tab,C={info:'',sub:'',wave:null,params:[],buttons:[],widget:null,wkey:tab};
 if(!a)return C;if(!ready()&&tab!=='ai'&&tab!=='sample')return noSong(C);
 const s=sel(),p=s&&a.padGet(s.b,s.j);
 const padHead=()=>{C.info=lab(s)+' · '+p.name;C.sub=(p.role||'sound')+(p.dur?' · '+p.dur.toFixed(2)+' s':'')+(p.rev?' · REV':'')+(p.sync?' · STRETCH':'')+(p.mode&&p.mode!=='one'?' · '+p.mode.toUpperCase():'')+(a.padMuted(s.b,s.j)?' · MUTED':'');C.wave=s};
 const needPad=()=>{if(p)return false;if(s){C.info=lab(s)+' · EMPTY';C.sub='Pick a sound for this pad: a cut from the song, a kit sound or a pack.';C.buttons.push({l:'ASSIGN A SOUND',pri:true,act:()=>setTab('sample')},{l:'KITS & PACKS',act:()=>window.BC16_kits&&BC16_kits.open()});return true}C.info='No pad selected';C.sub='Tap a pad with a sound on it. Double-tap an empty pad to pick a sound for it.';C.buttons.push({l:'KITS & PACKS',act:()=>window.BC16_kits&&BC16_kits.open()});return true};
 if(tab==='pad'){if(needPad())return C;padHead();
  C.params.push(padP(s,'gain','LEVEL',0,150,1,fPct),padP(s,'tune','PITCH',-24,24,1,fSt),padP(s,'pan','PAN',-100,100,1,fPan),padP(s,'choke','CHOKE',0,8,1,v=>v?'grp '+v:'off'),
   padP(s,'att','ATTACK',0,500,5,fMs),padP(s,'rel','RELEASE',0,2000,10,fMs),padP(s,'flt','FILTER',-100,100,1,fFlt));
  C.widget=w=>segMode(w,s,p);C.wkey='pad'+lab(s)+p.mode;
  const fit=keyFit(p),dup=dups(s,p);C.sub+=(fit?(fit.ok?' · in key':' · outside the key'):'')+(dup.length?' · DUPLICATE of '+dup.slice(0,3).join(', '):' · unique');
  const mu=a.padMuted(s.b,s.j);
  C.buttons.push({l:mu?'UNMUTE':'MUTE',on:mu,act:()=>a.padMute(s.b,s.j)},{l:'SOLO',act:()=>{const on=a.padSolo(s.b,s.j);say(on?'Solo '+lab(s)+': every other pad is muted.':'Solo off: every pad plays.')}},
   {l:'MONO',on:!!p.mono,act:()=>a.padParam(s.b,s.j,'mono',!p.mono,true)},{l:'16 LEVELS',on:isLv(),act:()=>{a.levels16(null,s.b,s.j);say(isLv()?'16 LEVELS: the 16 pads play '+p.name+' at 16 pitches.':'16 LEVELS off.')}},
   ...(fit&&!fit.ok?[{l:'TUNE '+(fit.fix>0?'+':'')+fit.fix+' TO KEY',pri:true,title:'Nearest pitch that fits the song key',act:()=>{a.padParam(s.b,s.j,'tune',(p.tune||0)+fit.fix,true);hear()}}]:[]),
   ...(dup.length?[{l:'CLEAR DUPLICATE',title:'Another pad plays the same cut; free this one',act:()=>{const r=a.padOp('clear',null,{b:s.b,j:s.j});say(r&&r.msg||'Pad cleared.');WS().refresh()}}]:[]),
   {l:'RESET PAD',act:()=>{['tune','pan','att','rel','flt','choke'].forEach((k,i)=>a.padParam(s.b,s.j,k,0,i===0));a.padParam(s.b,s.j,'gain',100);hear()}});
  return C}
 if(tab==='sample'){
  if(!ready())return noSong(C);
  C.info=s&&p?'Destination '+lab(s)+' · '+p.name:'Destination '+lab(s||{b:a.bank(),j:0});C.sub=a.nSlices()+' cuts in this song · tap a sound to hear it, PUT ON PAD to place it';
  C.params.push({k:'browse',l:'CUTS',min:0,max:Math.max(0,a.nSlices()-1),step:1,get:()=>M.browse,set:v=>{M.browse=v;a.hear({k:'slice',ci:v})},fmt:v=>(v+1)+' / '+a.nSlices()});
  C.widget=w=>dockPack(w,s);C.wkey='sample';
  C.buttons.push({l:'PUT CUT ON PAD',pri:true,act:()=>{const d=s||{b:a.bank(),j:0};a.put(M.browse,d.b,d.j);say('Cut '+(M.browse+1)+' is on pad '+lab(d)+'. UNDO takes it back.');nextEmpty(d)}},
   {l:'CHOP → PADS',act:chopToPads},{l:'LOAD SOUND',file:true},{l:'KITS & PACKS',act:()=>window.BC16_kits&&BC16_kits.open()});
  return C}
 if(tab==='edit'){if(needPad())return C;padHead();const tot=Math.round((p.dur||0)*1000+(p.ts||0)+(p.te||0));
  C.params.push(padP(s,'ts','START',0,Math.max(0,tot-15),5,fMs),padP(s,'te','END',0,Math.max(0,tot-15),5,fMs),padP(s,'att','FADE IN',0,500,5,fMs),padP(s,'rel','FADE OUT',0,2000,10,fMs),padP(s,'tune','PITCH',-24,24,1,fSt),padP(s,'gain','LEVEL',0,150,1,fPct));
  C.widget=w=>waveEdit(w,s);C.wkey='edit'+lab(s);
  C.buttons.push({l:'REVERSE',on:!!p.rev,act:()=>{a.padParam(s.b,s.j,'rev',!p.rev,true);hear()}},{l:'STRETCH',on:!!p.sync,title:'Follow the song tempo, pitch kept',act:()=>{a.padParam(s.b,s.j,'sync',!p.sync,true);hear()}},
   {l:'LOOP',on:p.mode==='loop',act:()=>a.padParam(s.b,s.j,'mode',p.mode==='loop'?'one':'loop',true)},{l:'RE-CHOP',title:'Cut the source again: every hit / every beat / 16 even cuts',act:rechop},
   {l:'▶ AUDITION',act:hear},{l:'RESET',act:()=>{['ts','te','tune','att','rel'].forEach((k,i)=>a.padParam(s.b,s.j,k,0,i===0));a.padParam(s.b,s.j,'gain',100);a.padParam(s.b,s.j,'rev',false);a.padParam(s.b,s.j,'sync',false);hear()}});
  return C}
 if(tab==='mix'){const has=!!p;if(has)padHead();else{C.info='Mixer';C.sub='Tap a fader to select its pad.'}
  if(has)C.params.push(padP(s,'gain','PAD LVL',0,150,1,fPct),padP(s,'pan','PAD PAN',-100,100,1,fPan));
  C.params.push(mixP('drum','DRUMS',0,1.5,.01,fX),mixP('mus','MUSIC',0,1.5,.01,fX),mixP('lo','LOW',-12,12,.5,v=>(v>0?'+':'')+v+' dB'),mixP('mi','MID',-12,12,.5,v=>(v>0?'+':'')+v+' dB'),mixP('hi','HIGH',-12,12,.5,v=>(v>0?'+':'')+v+' dB'),mixP('glue','GLUE',0,1,.01,fX),mixP('ceil','CEILING',-6,0,.1,v=>(+v).toFixed(1)+' dB'));
  C.widget=w=>faders(w);C.wkey='mix'+a.bank();
  if(has)C.buttons.push({l:a.padMuted(s.b,s.j)?'UNMUTE':'MUTE',on:a.padMuted(s.b,s.j),act:()=>a.padMute(s.b,s.j)},{l:'SOLO',act:()=>a.padSolo(s.b,s.j)});
  C.buttons.push({l:'ALL UNMUTED',act:()=>{H().clearMutes();say('Every pad plays.')}},{l:'FULL MIXER',act:()=>window.BC16_mix&&BC16_mix.open()});
  return C}
 if(tab==='fx'){if(p)padHead();else{C.info='Performance FX';C.sub='Hold an FX pad while the beat plays.'}
  if(p)C.params.push(padP(s,'flt','PAD FILTER',-100,100,1,fFlt),padP(s,'rel','PAD TAIL',0,2000,10,fMs));
  C.params.push({k:'mflt',l:'MASTER FLT',min:-100,max:100,step:1,fmt:fFlt,get:()=>a.mfilter(),set:v=>a.mfilter(v)},{k:'pump',l:'PUMP',min:0,max:100,step:1,fmt:fPct,get:()=>a.pump(),set:v=>a.pump(v)});
  C.widget=w=>fxPads(w);C.wkey='fx';
  if(p)C.buttons.push({l:'PAD REVERSE',on:!!p.rev,act:()=>a.padParam(s.b,s.j,'rev',!p.rev,true)});
  C.buttons.push({l:'FILTER OFF',act:()=>a.mfilter(0)},{l:'PUMP OFF',act:()=>a.pump(0)});
  return C}
 if(tab==='inst'){if(p)padHead();else{C.info='Instruments';C.sub='Pick a pad, then play it on the keys.'}
  if(p)C.params.push(padP(s,'att','ATTACK',0,500,5,fMs),padP(s,'rel','RELEASE',0,2000,10,fMs),padP(s,'tune','TUNE',-24,24,1,fSt),padP(s,'flt','TONE',-100,100,1,fFlt));
  C.widget=w=>instList(w);C.wkey='inst'+a.bank();
  C.buttons.push({l:M.keys?'◀ PADS':'KEYS ▶',pri:!M.keys,act:()=>setKeys(!M.keys)},{l:'16 LEVELS',on:isLv(),act:()=>{if(s)a.levels16(null,s.b,s.j)}},{l:'KEY TOWER',title:'Three stacked keyboards, full screen',act:()=>window.BC16_keys&&BC16_keys.open()});
  return C}
 if(tab==='seq'){const pi=a.pat(),m=a.patInfo()[pi]||{bars:2,hits:0};
  if(M.patWant!=null&&(!a.playing()||a.pat()===M.patWant))M.patWant=null;
  C.info='P'+String(pi+1).padStart(2,'0')+(m.name?' · '+m.name:'')+(s&&p?' · steps for '+lab(s)+' '+p.name:'');C.sub=m.bars+' bars · '+m.hits+' hits · TC '+qName(a.q())+' · swing '+a.swing()+'%'+(a.rec()?' · REC':'');
  C.params.push({k:'pat',l:'PATTERN',min:0,max:7,step:1,get:()=>M.patWant!=null?M.patWant:a.pat(),set:v=>{a.selPat(v);M.patWant=a.playing()&&a.pat()!==v?v:null},fmt:v=>'P'+String(v+1).padStart(2,'0')+(M.patWant===v?' next':'')},
   {k:'sw',l:'SWING',min:0,max:75,step:1,get:()=>a.swing(),set:v=>a.swing(v),fmt:fPct},
   {k:'tc',l:'TC',min:0,max:QV.length-1,step:1,get:()=>Math.max(0,QV.findIndex(x=>Math.abs(x[0]-a.q())<1e-3)),set:v=>a.q(QV[v][0]),fmt:v=>QV[v][1]},
   {k:'bpm',l:'TEMPO',min:60,max:180,step:.5,get:()=>a.tempo(),set:v=>a.setTempo(v),fmt:v=>(+v).toFixed(1)});
  C.widget=w=>steps(w,s);C.wkey='seq'+(s?lab(s):'')+pi+M.page;
  C.buttons.push({l:a.rec()?'■ STOP REC':'● REC',on:a.rec(),act:()=>{const b=$('psRec');if(b)b.click()}},{l:'OVERDUB',act:()=>{try{H().overdub()}catch(e){}}},{l:'NEW TAKE',act:()=>{a.shuffle();say('New take: a new beat and feel. UNDO goes back.')}},
   {l:'DUPLICATE',act:()=>{const t=a.dupPat();say(t<0?'No empty pattern left.':'Copied into P'+(t+1)+'.')}},{l:'× 2 LENGTH',act:()=>a.bars2(a.pat(),2)},{l:'CLEAR',act:()=>say(a.clearPat()?'Pattern P'+(a.pat()+1)+' cleared. UNDO brings it back.':'P'+(a.pat()+1)+' is already empty.')});
  return C}
 if(tab==='arr'){const L=a.song().list,P=a.patInfo();if(M.sec>=L.length)M.sec=L.length-1;
  C.widget=w=>sections(w);C.wkey='arr'+JSON.stringify(L)+M.sec+a.song().pos;
  if(M.sec<0||!L.length){C.info=L.length?L.length+' sections':'No song yet';C.sub=L.length?'Tap a section to change it.':'AUTO ARRANGE builds intro, verse, hook and outro from your patterns.';
   C.params.push({k:'secsel',l:'SECTION',min:0,max:Math.max(0,L.length-1),step:1,get:()=>Math.max(0,M.sec),set:v=>{M.sec=v},fmt:v=>L.length?'section '+(v+1):'—'});
   C.buttons.push({l:'AUTO ARRANGE',pri:!L.length,act:autoArrange},{l:'▶ PLAY SONG',act:()=>a.playSong(0)},{l:'+ ADD PATTERN',act:()=>a.songAdd()},{l:'EXPORT WAV',act:()=>exportMix('wav')},{l:'EXPORT MP3',act:()=>exportMix('mp3')},{l:'MIDI',act:()=>exportMix('mid')},{l:'CLEAR SONG',act:()=>a.songClear()});return C}
  const i=M.sec,pi=L[i];C.info='Section '+(i+1)+' · '+((P[pi]&&P[pi].name)||'P'+(pi+1));C.sub=(P[pi]?P[pi].bars+' bars · plays P'+(pi+1):'');
  C.params.push({k:'secpat',l:'PLAYS',min:0,max:7,step:1,get:()=>a.song().list[M.sec]||0,set:v=>{const Ls=a.song().list;Ls[M.sec]=v;a.songSet(Ls)},fmt:v=>'P'+(v+1)+((P[v]&&P[v].name)?' '+P[v].name:'')},
   {k:'secsel',l:'SECTION',min:0,max:Math.max(0,L.length-1),step:1,get:()=>M.sec,set:v=>{M.sec=v},fmt:v=>'section '+(v+1)});
  C.buttons.push({l:'▶ FROM HERE',act:()=>a.playSong(i)},{l:'REPEAT',act:()=>a.songDup(i)},{l:'EXTEND',act:()=>a.bars2(pi,2)},{l:'◀ MOVE',act:()=>{if(a.songMove(i,-1))M.sec=i-1}},{l:'MOVE ▶',act:()=>{if(a.songMove(i,1))M.sec=i+1}},{l:'DELETE',act:()=>{a.songDel(i);M.sec=Math.min(i,a.song().list.length-1)}},{l:'EDIT IN MPC',title:'Select this section’s pattern and go to SEQ',act:()=>{if(a.playing()){a.stop();a.loopPart(pi);say('Looping P'+(pi+1)+' (section '+(i+1)+') while you edit. ARRANGE ▶ PLAY SONG plays the whole song.')}else a.selPat(pi);setTab('seq')}});
  return C}
 if(tab==='auto'){const mode=a.autoMode()||'read',lanes=a.autoLanes(),L=lanes[M.lane]||[];
  const LN={flt:['FILTER',-100,100,1,fFlt,()=>a.mfilter(),v=>a.mfilter(v)],pump:['PUMP',0,100,1,fPct,()=>a.pump(),v=>a.pump(v)],sw:['SWING',0,75,1,fPct,()=>a.swing(),v=>a.swing(v)]};
  const d=LN[M.lane];C.info='Automation · P'+(a.pat()+1)+' · '+d[0];C.sub=mode.toUpperCase()+' · '+L.length+' points'+(mode==='write'?(a.playing()?' · turning the encoder records now':' · press PLAY, then turn the encoder'):'');
  C.params.push({k:'lane',l:d[0],min:d[1],max:d[2],step:d[3],fmt:d[4],get:d[5],set:d[6]});
  C.widget=w=>laneView(w);C.wkey='auto'+M.lane+a.pat();
  C.buttons.push({l:'READ',on:mode==='read',act:()=>a.autoMode('read')},{l:'WRITE',on:mode==='write',pri:mode!=='write',act:()=>{a.autoMode('write');say('WRITE: while the pattern plays, every turn of the encoder is recorded into the '+d[0]+' lane.')}},{l:'OFF',on:mode==='off',act:()=>a.autoMode('off')},
   {l:'SWEEP ↗',title:'Draw a rising sweep over the pattern',act:()=>ramp(1)},{l:'SWEEP ↘',act:()=>ramp(-1)},{l:'CLEAR LANE',act:()=>a.autoClear(null,M.lane)});
  return C}
 /* AI */
 C.info='AI assist';C.sub=M.lastAI||'Every result lands on the pads, patterns or song, where you can play it, change it or UNDO it.';
 C.buttons.push({l:'⚡ FULL AUTO',pri:true,title:'Chop, kit, four patterns and an arranged song from the loaded sound',act:()=>window.BC16_pipe&&BC16_pipe.auto()},
  {l:'SMART CHOP → PADS',act:chopToPads},{l:'SMART KIT',title:'Kick, snare and hats laid out where your fingers expect them',act:autoLayout},
  {l:'NEW BEAT',act:()=>{a.shuffle();ai('New beat in P'+(a.pat()+1)+'.')}},{l:'DRUMS FROM KIT',act:()=>{const n=a.writePart(a.pat(),'verse',M.take++,'all');ai(n<0?'No drum sounds on the pads yet.':'Wrote '+n+' hits into P'+(a.pat()+1)+' from your pads.')}},
  {l:'AUTO ARRANGE',act:autoArrange},{l:'MIX ASSIST',title:'Balance drums against music from the live meters',act:mixAssist},{l:'RANDOM KIT',act:async()=>{if(!window.BC16_kits)return;const um=a.undoMark(),n=await BC16_kits.randomKit();a.undoSquash(um);ai(n?'Random kit: '+n+' sounds on bank '+BL[a.bank()]+'.':'Add kits first (KITS & PACKS).')}});
 if(!ready())C.buttons.unshift({l:'LOAD SOUND',file:true},{l:'DEMO BEAT',act:()=>{const d=$('demo');if(d)d.click()}});
 return C}
function keyFit(p){const a=A();if(p.midi==null)return null;let st,root;try{st=a.scaleSteps();root=a.root()}catch(e){return null}const pit=Math.round(p.midi+(p.tune||0)),pc=x=>(((x-root)%12)+12)%12;if(st.includes(pc(pit)))return{ok:true};
 for(let t=1;t<=6;t++){if(st.includes(pc(pit+t)))return{ok:false,fix:t};if(st.includes(pc(pit-t)))return{ok:false,fix:-t}}return null}
function dups(s,p){const a=A(),o=[];for(let b=0;b<8;b++)a.kit(b).forEach((q,j)=>{if(q&&!(b===s.b&&j===s.j)){const g=a.padGet(b,j);if(g&&g.src!=null&&g.src===p.src&&g.seg===p.seg)o.push(lab({b,j}))}});return o}
const isLv=()=>{try{return A().lv()}catch(e){return false}};
const ai=t=>{M.lastAI=t;say(t);render(true)};

/* ---------- actions ---------- */
function nextEmpty(d){const a=A(),K=a.kit(d.b);const j=K.findIndex((x,i)=>!x&&i>d.j);if(j>=0)WS().select(j)}
function rechop(){const ks=['classic','musical','performance'],nm={classic:'every hit',musical:'every beat',performance:'16 even cuts'},i=ks.indexOf(LSg('bc16:rechop','performance')),k=ks[(i+1)%3];LSs('bc16:rechop',k);window.BC16_chop&&BC16_chop.run(k);say('Cut again on '+nm[k]+': '+A().nSlices()+' cuts. Your pads keep their sounds.')}
function chopToPads(){const a=A();if(!ready()){say('Load a sound first.');return}const um=a.undoMark();window.BC16_chop&&BC16_chop.run('performance');const n=Math.min(16,a.nSlices()),b=a.bank();if(!n)return;
 a.clearBank(b);for(let i=0;i<n;i++)a.put(i,b,i);a.undoSquash(um);WS().refresh();ai('Chopped into '+a.nSlices()+' even cuts; the first '+n+' are on bank '+BL[b]+' pads 1–'+n+', in song order. UNDO takes it back.')}
async function autoLayout(){const a=A(),g=(O().genreGuess()||{}).g||'boombap',um=a.undoMark();try{const r=await O().genreKit(g,{banks:[a.bank()],l1:false,l2:false,force:true,save:false,quiet:true});if(!r||!r.drums){ai('No drum sounds found in this song to lay out.');return}a.undoSquash(um);WS().refresh();ai(r.drums+' pads laid out as a '+g+' kit on bank '+BL[a.bank()]+'. UNDO takes it back.')}catch(e){ai('Could not lay out the pads: '+(e.message||e))}}
function autoArrange(){const a=A(),P=a.patInfo(),used=[0,1,2,3,4,5,6,7].filter(i=>P[i]&&P[i].hits>0).slice(0,4);if(!used.length){ai('Make some patterns first (SEQ or AI → NEW BEAT).');return}
 const T=used.length>=4?[3,0,0,1,0,2,1,1]:used.length===3?[0,1,0,2,1,1]:used.length===2?[0,0,1,0,1,1]:[0,0,0,0];a.songSet(T.map(i=>used[Math.min(i,used.length-1)]));M.sec=-1;ai('Arranged into '+a.song().list.length+' sections from '+used.length+' patterns.')}
async function mixAssist(){const a=A();if(!a.playing()){try{a.playSong(0)}catch(e){}if(!a.playing()){const b=$('psPlay');if(b)b.click()}}
 say('Listening for 3 seconds…');let d=0,m=0,n=0;for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,100));const x=a.mixMeter&&a.mixMeter();if(x&&x.drum){d+=x.drum.rms;m+=x.mus?x.mus.rms:0;n++}}
 if(!n||d<=1e-4){ai('Nothing to measure: play something first.');return}const ratio=m>1e-4?d/m:4,mx=a.mixGet();let drum=+mx.drum,mus=+mx.mus;
 if(m>1e-4){if(ratio>2.2)drum=clamp(drum*.85,0,1.5);else if(ratio<1.1)drum=clamp(drum*1.15,0,1.5)}a.mixSet('drum',+drum.toFixed(2));a.mixSet('mus',+mus.toFixed(2));if(mx.glue<.3)a.mixSet('glue',.4);a.mixSet('ceil',-1);
 ai('Mix assist: drums/music measured '+(m>1e-4?ratio.toFixed(1)+':1':'drums only')+'; drums set to '+Math.round(drum*100)+'%, glue on, ceiling −1 dB. Every value stays on the MIX tab.')}
function exportMix(kind){const a=A(),w=$('psXw'),songish=a.song().list.length>0;if(w){w.value=songish?'song':'pat';w.dispatchEvent(new Event('change'))}
 const b=$(kind==='mp3'?'psXmp3':kind==='mid'?'psXmid':'psXwav');if(!b){say('Export is not available.');return}b.click();say('Rendering the '+(songish?'song ('+a.song().list.length+' sections)':'current pattern')+' to '+kind.toUpperCase()+'. The file is saved when it is done.')}
function ramp(dir){const a=A(),P=a.patInfo()[a.pat()];const len=(P?P.bars:2)*4,rng={flt:[0,dir>0?80:-80],pump:[0,70],sw:[0,40]}[M.lane];const pts=[];for(let i=0;i<=16;i++){const f=i/16;pts.push({t:+(f*len*.999).toFixed(3),v:+(dir>0?rng[0]+(rng[1]-rng[0])*f:rng[1]-(rng[1]-rng[0])*f).toFixed(1)})}
 a.autoSet(null,M.lane,pts);if(a.autoMode()==='off')a.autoMode('read');say('Drew a '+(dir>0?'rising':'falling')+' sweep over P'+(a.pat()+1)+'. It plays every loop; CLEAR LANE removes it.')}

/* ---------- tab tools (widgets) ---------- */
function segMode(w,s,p){const a=A(),MD=[['one','ONE SHOT'],['gate','GATE'],['loop','LOOP'],['latch','LATCH']];
 w.innerHTML='<div class="mbSeg" role="radiogroup" aria-label="Pad mode">'+MD.map(([k,l])=>'<button data-md="'+k+'" class="'+((p.mode||'one')===k?'on':'')+'">'+l+'</button>').join('')+'</div>';
 w.onclick=e=>{const b=e.target.closest('[data-md]');if(b){a.padParam(s.b,s.j,'mode',b.dataset.md,true);render(true)}}}
function dockPack(w,s){let hd=w.querySelector('.mbSv');if(!hd){hd=document.createElement('div');hd.className='mbSeg mbSv';w.insertBefore(hd,w.firstChild);hd.onclick=e=>{const b=e.target.closest('[data-sv]');if(b){M.sview=b.dataset.sv;LSs('bc16:mpc:sview',M.sview);dockPack(w,sel())}}}
 hd.innerHTML=[['pack','PACK BAR'],['kits','KITS']].map(([k,l])=>'<button data-sv="'+k+'" class="'+(M.sview===k?'on':'')+'">'+l+'</button>').join('');w.classList.add('dock');
 const ks=$('wsKs'),box=$('pkBox');
 if(M.sview==='kits'){if(box&&w.contains(box)){document.body.appendChild(box);try{BC16_pack.close()}catch(e){}}if(ks&&ks.parentElement!==w)w.appendChild(ks);return}
 kitsHome();if(!window.BC16_pack)return;if(!BC16_pack.isOpen())BC16_pack.open();const bx=$('pkBox');if(bx&&bx.parentElement!==w)w.appendChild(bx);if(s)try{BC16_pack.assign(s.b,s.j)}catch(e){}}
function kitsHome(){const ks=$('wsKs'),home=document.querySelector('#wsFull .wsPads');if(ks&&home&&ks.parentElement!==home)home.appendChild(ks)}
function undock(){const box=$('pkBox'),w=$('mbW');if(box&&w&&w.contains(box)){document.body.appendChild(box);try{BC16_pack.close()}catch(e){}}kitsHome();if(w)w.classList.remove('dock')}
function waveEdit(w,s){w.innerHTML='<canvas id="mbEd" width="640" height="120" aria-label="Waveform: drag the handles to trim"></canvas><div class="mbEdL"><span>◀ drag START</span><span>drag END ▶</span></div>';const c=$('mbEd');drawEdit(c,s);
 let drag=null;c.onpointerdown=e=>{const a=A(),g=a.padGet(s.b,s.j);if(!g)return;const r=c.getBoundingClientRect(),tot=(g.dur*1000+(g.ts||0)+(g.te||0)),x=(e.clientX-r.left)/r.width*tot,sx=g.ts||0,ex=tot-(g.te||0);
  drag={k:Math.abs(x-sx)<=Math.abs(x-ex)?'ts':'te',tot,r,begin:true};c.setPointerCapture(e.pointerId);move(e)};
 const move=e=>{if(!drag)return;const x=clamp((e.clientX-drag.r.left)/drag.r.width,0,1)*drag.tot;A().padParam(s.b,s.j,drag.k,drag.k==='ts'?x:drag.tot-x,drag.begin);drag.begin=false;drawEdit(c,s);renderQ()};
 c.onpointermove=move;c.onpointerup=c.onpointercancel=()=>{if(drag){drag=null;hear();render(true)}}}
function drawEdit(c,s){const a=A(),g=a.padGet(s.b,s.j);let au=null;try{au=a.padAudio(s.b,s.j)}catch(e){}const x=c.getContext('2d'),W=c.width,H_=c.height;x.clearRect(0,0,W,H_);x.fillStyle='#071012';x.fillRect(0,0,W,H_);if(!g||!au||!au.chs)return;
 /* the trimmed buffer is what plays; show it inside the full length so START/END sit where they cut */
 const tot=g.dur*1000+(g.ts||0)+(g.te||0),x0=(g.ts||0)/tot*W,x1=W-(g.te||0)/tot*W,d=au.chs[0],n=d.length,span=x1-x0,stp=Math.max(1,Math.floor(n/Math.max(1,span)));
 x.fillStyle='rgba(255,255,255,.04)';x.fillRect(0,0,x0,H_);x.fillRect(x1,0,W-x1,H_);x.fillStyle='#29e3ff';
 for(let i=0;i<span;i++){let m=0;const o=Math.floor(i*n/span);for(let k=0;k<stp;k+=4){const v=Math.abs(d[o+k]||0);if(v>m)m=v}const h=Math.max(1,m*H_*.9);x.fillRect(x0+i,(H_-h)/2,1,h)}
 x.fillStyle='#ffb43d';x.fillRect(x0-1,0,3,H_);x.fillRect(x1-2,0,3,H_);x.font='bold 11px monospace';x.fillText('S',x0+4,12);x.fillText('E',x1-12,12)}
function faders(w){const a=A(),b=a.bank(),K=a.kit(b),s=sel();
 w.innerHTML='<div class="mbFd">'+K.map((p,j)=>{if(!p)return'<div class="fd empty"><i></i><small>'+(j+1)+'</small></div>';const g=a.padGet(b,j),mu=a.padMuted(b,j);return'<div class="fd'+(s&&s.j===j?' on':'')+(mu?' mu':'')+'" data-j="'+j+'" title="'+esc(p.name)+'"><i style="--v:'+(g.gain/150)+'"></i><small>'+(j+1)+'</small></div>'}).join('')+'</div>';
 let dr=null;w.onpointerdown=e=>{const f=e.target.closest('.fd[data-j]');if(!f)return;const j=+f.dataset.j;WS().select(j);const r=f.querySelector('i').getBoundingClientRect();dr={j,r,begin:true};f.setPointerCapture(e.pointerId);mv(e)};
 const mv=e=>{if(!dr)return;const v=Math.round(clamp((dr.r.bottom-e.clientY)/dr.r.height,0,1)*150);a.padParam(b,dr.j,'gain',v,dr.begin);dr.begin=false;const f=w.querySelector('.fd[data-j="'+dr.j+'"] i');if(f)f.style.setProperty('--v',v/150);renderQ()};
 w.onpointermove=mv;w.onpointerup=w.onpointercancel=()=>{if(dr){dr=null;render(true)}}}
function fxPads(w){const a=A(),L=a.fxList();w.innerHTML='<div class="mbFx">'+L.map(f=>'<button data-fx="'+f.id+'">'+esc(f.n.toUpperCase())+'</button>').join('')+'</div><small class="mbHint">Hold an FX pad; let go to stop it. Rolls follow the tempo.</small>';
 const up=e=>{const b=e.target.closest('[data-fx]');if(b){a.fxUp(b.dataset.fx);b.classList.remove('on')}};
 w.onpointerdown=e=>{const b=e.target.closest('[data-fx]');if(!b)return;b.setPointerCapture(e.pointerId);a.fxDown(b.dataset.fx);b.classList.add('on')};w.onpointerup=up;w.onpointercancel=up}
function instList(w){const D=(window.BC16_inst&&BC16_inst.defs)||[];w.innerHTML='<div class="mbChips">'+D.map(d=>'<button data-in="'+d.id+'">'+esc(d.name)+'</button>').join('')+'</div><small class="mbHint">Tap an instrument: it is rendered and put on the next empty pad of this bank, ready for the keys.</small>';
 w.onclick=async e=>{const b=e.target.closest('[data-in]');if(!b||!window.BC16_inst)return;const a=A();if(!ready()){say('Load a sound first: the instrument goes onto the pads of your project.');return}
  const d=D.find(x=>x.id===b.dataset.in);b.disabled=true;say('Building '+d.name+'…');try{const res=await BC16_inst.addById(d.id,a.bank());
   if(res&&res.ok){WS().refresh();WS().select(res.j);say(d.name+' is on pad '+BL[a.bank()]+(res.j+1)+'. KEYS ▶ plays it.')}else say(res?res.why:'Could not add it.')}catch(x){say('Could not build it: '+(x.message||x))}b.disabled=false}}
function steps(w,s){const a=A();if(!s){w.innerHTML='<small class="mbHint">Select a pad to see its steps.</small>';return}const pi=a.pat(),bars=(a.patInfo()[pi]||{bars:2}).bars;M.page=Math.min(M.page,bars-1);
 const st=a.stepGet(pi,s.b,s.j),o=M.page*16;
 w.innerHTML='<div class="mbStH"><button data-pg="-1" aria-label="Previous bar">◀</button><b>BAR '+(M.page+1)+' / '+bars+'</b><button data-pg="1" aria-label="Next bar">▶</button></div><div class="mbSt">'+Array.from({length:16},(_,i)=>'<button data-st="'+(o+i)+'" class="'+(st[o+i]?'on':'')+(i%4===0?' beat':'')+'" aria-label="Step '+(i+1)+'"></button>').join('')+'</div><i class="mbPh" id="mbPh"></i>';
 w.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.pg){M.page=clamp(M.page+ +b.dataset.pg,0,bars-1);render(true);return}const i=+b.dataset.st,on=!b.classList.contains('on');a.stepSet(pi,s.b,s.j,i,on);b.classList.toggle('on',on);if(on)hear();render(true)}}
function sections(w){const a=A(),L=a.song().list,P=a.patInfo(),pos=a.song().pos;
 w.innerHTML='<div class="mbSec">'+(L.length?L.map((pi,i)=>'<button data-sec="'+i+'" class="'+(i===M.sec?'on':'')+(i===pos&&a.playing()?' play':'')+'" style="flex-grow:'+Math.max(1,P[pi]?P[pi].bars:1)+'"><b>'+(i+1)+'</b><span>'+esc((P[pi]&&P[pi].name)||'P'+(pi+1))+'</span></button>').join(''):'<small class="mbHint">No sections yet.</small>')+'</div>';
 w.onclick=e=>{const b=e.target.closest('[data-sec]');if(!b)return;const i=+b.dataset.sec;M.sec=M.sec===i?-1:i;render(true)}}
function laneView(w){w.innerHTML='<div class="mbLn">'+[['flt','FILTER'],['pump','PUMP'],['sw','SWING']].map(([k,l])=>'<button data-ln="'+k+'" class="'+(M.lane===k?'on':'')+'">'+l+'</button>').join('')+'</div><canvas id="mbLane" width="640" height="90"></canvas>';
 w.onclick=e=>{const b=e.target.closest('[data-ln]');if(b){M.lane=b.dataset.ln;render(true)}};drawLane()}
function drawLane(){const c=$('mbLane');if(!c)return;const a=A(),L=(a.autoLanes()[M.lane])||[],P=a.patInfo()[a.pat()],len=(P?P.bars:2)*4,W=c.width,H_=c.height,x=c.getContext('2d');
 const rng={flt:[-100,100],pump:[0,100],sw:[0,75]}[M.lane],y=v=>H_-4-(v-rng[0])/(rng[1]-rng[0])*(H_-8);x.fillStyle='#071012';x.fillRect(0,0,W,H_);x.strokeStyle='rgba(255,255,255,.08)';for(let b=0;b<=len;b+=4){x.beginPath();x.moveTo(b/len*W,0);x.lineTo(b/len*W,H_);x.stroke()}
 if(L.length){x.strokeStyle='#ffb43d';x.lineWidth=2;x.beginPath();L.forEach((p,i)=>{const px=p.t/len*W;i?x.lineTo(px,y(p.v)):x.moveTo(px,y(p.v))});x.stroke()}else{x.fillStyle='#5fb7c2';x.font='12px monospace';x.fillText('empty lane: WRITE + PLAY + encoder, or SWEEP',10,H_/2)}
 if(a.playing()){x.fillStyle='#29e3ff';x.fillRect(a.pos()*W,0,2,H_)}}

/* ---------- KEYS surface: piano, NOTES, CHORDS, PROG (pad perform) ---------- */
const PROGS=[['POP',[[0,'I'],[4,'V'],[5,'vi'],[3,'IV']]],['SOUL',[[1,'ii'],[4,'V'],[0,'I'],[5,'vi']]],['MINOR',[[0,'i'],[5,'VI'],[2,'III'],[6,'VII']]],['LOFI',[[3,'IV'],[2,'iii'],[1,'ii'],[0,'I']]]];
function scaleName(){let n='';try{n=A().scale()}catch(e){}return({maj:'major',min:'minor',dor:'dorian',phr:'phrygian',lyd:'lydian',mix:'mixolydian',pmaj:'pentatonic major',pmin:'pentatonic minor',blu:'blues',chr:'chromatic'})[n]||n||'scale'}
function scaleInfo(){const a=A();let st=[0,2,3,5,7,8,10],root=9;try{st=a.scaleSteps();root=a.root()}catch(e){}return{st,root}}
function srcMidi(){const a=A(),s=sel();if(!s)return null;const r=a.padRoot(s.b,s.j);return{s,r:r==null?60:r}}
function degMidi(deg,base){const {st,root}=scaleInfo(),n=st.length,o=Math.floor(deg/n),k=((deg%n)+n)%n;return base+root+12*o+st[k]}
function chordOf(deg,base,type){const t=type||M.chord;if(t==='power')return[degMidi(deg,base),degMidi(deg,base)+7,degMidi(deg,base)+12];if(t==='sus2')return[degMidi(deg,base),degMidi(deg+1,base),degMidi(deg+4,base)];if(t==='sus4')return[degMidi(deg,base),degMidi(deg+3,base),degMidi(deg+4,base)];
 const c=[degMidi(deg,base),degMidi(deg+2,base),degMidi(deg+4,base)];if(t==='7th')c.push(degMidi(deg+6,base));return c}
function quality(ms){const a=ms[1]-ms[0],b=ms[2]-ms[0];return a===4&&b===7?'maj':a===3&&b===7?'min':a===3&&b===6?'dim':a===4&&b===8?'aug':'oth'}
function keysBuild(){let el=$('mpcKeys');const host=document.querySelector('#wsFull .wsPads');if(!host)return null;if(!el){el=document.createElement('div');el.id='mpcKeys';el.hidden=true;host.insertBefore(el,host.firstChild)}return el}
function keysRender(){const el=keysBuild();if(!el)return;const sm=srcMidi(),{st,root}=scaleInfo();
 const head='<div class="kyH"><div class="mbSeg">'+[['piano','PIANO'],['notes','NOTES'],['chords','CHORDS'],['prog','PROG']].map(([k,l])=>'<button data-km="'+k+'" class="'+(M.kmode===k?'on':'')+'">'+l+'</button>').join('')+'</div>'+
  '<button data-oc="-1" aria-label="Octave down">OCT −</button><b>'+(M.oct>0?'+':'')+M.oct+'</b><button data-oc="1" aria-label="Octave up">OCT +</button>'+
  (M.kmode==='chords'?'<select data-ct aria-label="Chord type">'+['triad','7th','sus2','sus4','power'].map(t=>'<option'+(M.chord===t?' selected':'')+'>'+t+'</option>').join('')+'</select>':'')+
  '<button data-sus class="'+(M.sus?'on':'')+'">SUSTAIN</button><span class="kyK">'+NN[root]+' '+scaleName()+' · '+(sm?esc(A().padGet(sm.s.b,sm.s.j).name):'select a pad')+'</span></div>';
 let body='';
 if(M.kmode==='piano'){const w=el.clientWidth||(document.querySelector('#wsFull .wsPads')||{}).clientWidth||700,nW=w>=560?14:w>=400?10:7;const base=(sm?Math.floor(sm.r/12)*12:60)+12*M.oct-12*Math.floor(nW/14);
  const WH=[0,2,4,5,7,9,11],keys=[];for(let i=0;i<nW;i++){const o=Math.floor(i/7),m=base+12*o+WH[i%7];keys.push({m,w:true,i})}
  const blacks=[];keys.forEach(k=>{const pc=k.m%12;if([0,2,5,7,9].includes(pc)&&k.i<nW-1)blacks.push({m:k.m+1,i:k.i})});
  const inS=m=>st.includes((((m-root)%12)+12)%12),isR=m=>(((m-root)%12)+12)%12===0;
  body='<div class="kyP" style="--n:'+nW+'">'+keys.map(k=>'<button class="kw'+(inS(k.m)?' in':' out')+(isR(k.m)?' root':'')+'" data-m="'+k.m+'"><span>'+(k.m%12===0?'C'+(Math.floor(k.m/12)-1):'')+'</span></button>').join('')+
   blacks.map(k=>'<button class="kb'+(inS(k.m)?' in':' out')+(isR(k.m)?' root':'')+'" data-m="'+k.m+'" style="--i:'+k.i+'"></button>').join('')+'</div>'}
 else{const base=12*(4+M.oct)-12+(sm?0:0),cells=[];
  for(let r=3;r>=0;r--)for(let c=0;c<4;c++){const idx=r*4+c;let ms,l,q='';
   if(M.kmode==='notes'){ms=[degMidi(idx,base)];l=NN[ms[0]%12]+(Math.floor(ms[0]/12)-1)}
   else if(M.kmode==='chords'){const deg=idx%7+(idx>=7?7*Math.floor(idx/7):0);ms=chordOf(deg,base);q=quality(ms);l=NN[ms[0]%12]+({maj:'',min:'m',dim:'°',aug:'+',oth:''}[q])+(M.chord==='7th'?'7':M.chord==='sus2'?'sus2':M.chord==='sus4'?'sus4':M.chord==='power'?'5':'')}
   else{const pr=PROGS[r],ch=pr[1][c];ms=chordOf(ch[0],base,'triad');q=quality(ms);l=(c===0?pr[0]+' · ':'')+ch[1]}
   cells.push('<button class="kc '+q+'" data-ms="'+ms.join(',')+'"><b>'+esc(l)+'</b></button>')}
  body='<div class="kyG">'+cells.join('')+'</div>'}
 el.innerHTML=head+body}
function setKeys(on){M.keys=!!on;const el=keysBuild();if(!el)return;el.hidden=!M.keys;document.body.classList.toggle('mpcKeys',M.keys);if(M.keys)keysRender();render(true)}
function kDown(ms,vel,id){const a=A(),sm=srcMidi();if(!sm){say('Select a pad to play on the keys.');return}const hs=ms.map(m=>a.noteOn({b:sm.s.b,j:sm.s.j},m,vel)).filter(Boolean);M.held.set(id,hs)}
function kUp(id){const hs=M.held.get(id);if(!hs)return;M.held.delete(id);if(M.sus){M.susp.push(...hs);return}hs.forEach(h=>A().noteOff(h))}
function keysWire(){const el=keysBuild();if(!el||el._w)return;el._w=1;const cur=new Map();
 el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.km){M.kmode=b.dataset.km;LSs('bc16:mpc:kmode',M.kmode);keysRender()}else if(b.dataset.oc){M.oct=clamp(M.oct+ +b.dataset.oc,-3,3);keysRender()}else if(b.hasAttribute('data-sus')){M.sus=!M.sus;if(!M.sus){M.susp.forEach(h=>A().noteOff(h));M.susp=[]}keysRender()}});
 el.addEventListener('change',e=>{if(e.target.hasAttribute('data-ct')){M.chord=e.target.value;keysRender()}});
 const keyAt=(x,y)=>{const t=document.elementFromPoint(x,y);return t&&t.closest('#mpcKeys [data-m],#mpcKeys [data-ms]')};
 const play=(k,e)=>{const r=k.getBoundingClientRect(),vel=clamp(.35+.65*(e.clientY-r.top)/r.height,.3,1);const ms=k.dataset.m?[+k.dataset.m]:k.dataset.ms.split(',').map(Number);kDown(ms,vel,e.pointerId);k.classList.add('dn');cur.set(e.pointerId,k)};
 el.addEventListener('pointerdown',e=>{const k=e.target.closest('[data-m],[data-ms]');if(!k)return;e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch(x){}play(k,e)});
 el.addEventListener('pointermove',e=>{const was=cur.get(e.pointerId);if(!was)return;const k=keyAt(e.clientX,e.clientY);if(k&&k!==was){kUp(e.pointerId);was.classList.remove('dn');play(k,e)}});/* slide = glissando */
 const end=e=>{const k=cur.get(e.pointerId);if(!k)return;kUp(e.pointerId);k.classList.remove('dn');cur.delete(e.pointerId)};el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end)}

/* ---------- performance strip (under the pads) ---------- */
function perfBuild(){const host=document.querySelector('#wsFull .wsPads');if(!host||$('mpcPerf'))return;const d=document.createElement('div');d.id='mpcPerf';d.setAttribute('role','toolbar');d.setAttribute('aria-label','Pad performance');host.appendChild(d);
 d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const a=A(),h=H(),i=h.info(),k=b.dataset.p;
  if(k==='full'){h.set('full',!i.full);h.set('half',false)}else if(k==='half'){const on=!i.half;h.set('half',on);if(on)h.set('full',false)}
  else if(k==='lv'){const s=sel();if(s)a.levels16(null,s.b,s.j);else say('Select a pad first.')}
  else if(k==='nr'){a.nr(!a.nr().on)}else if(k==='mute'){h.set('mute',!i.mute);if(!i.mute)h.set('erase',false)}else if(k==='erase'){h.set('erase',!i.erase);if(!i.erase)h.set('mute',false)}
  else if(k==='tc'){const ix=QV.findIndex(x=>Math.abs(x[0]-a.q())<1e-3);a.q(QV[(ix+1)%QV.length][0])}else if(k==='keys')setKeys(!M.keys);perfRender()});
 d.addEventListener('change',e=>{if(e.target.id==='mpcNrR')A().nr(null,+e.target.value)});perfRender()}
function perfRender(){const d=$('mpcPerf');if(!d||!ready()&&!A())return;let i={};try{i=H().info()}catch(e){}const a=A();let nr={on:false,rate:.25};try{nr=a.nr()}catch(e){}
 const B=(k,l,on,t)=>'<button data-p="'+k+'" class="'+(on?'on':'')+'"'+(t?' title="'+t+'"':'')+'><i></i>'+l+'</button>';
 const sig=JSON.stringify([i.full,i.half,isLv(),nr,i.mute,i.erase,a&&a.q&&a.q(),M.keys]);if(d._sig===sig)return;d._sig=sig;
 d.innerHTML=B('full','FULL',i.full,'Full level: every hit at full velocity')+B('half','HALF',i.half,'Half level: every hit at half velocity')+B('lv','16 LVL',isLv(),'16 levels: the selected pad on all 16 pads, 16 pitches')+
  B('nr','REPEAT',nr.on,'Note repeat: hold a pad and it retriggers at the rate')+'<select id="mpcNrR" aria-label="Note repeat rate">'+NRV.map(([v,l])=>'<option value="'+v+'"'+(Math.abs(v-nr.rate)<1e-3?' selected':'')+'>'+l+'</option>').join('')+'</select>'+
  B('mute','MUTE',i.mute,'Pad mute: '+'tap pads to mute / unmute')+B('erase','ERASE',i.erase,'Tap a pad to erase its hits from the pattern')+B('tc','TC '+qName(a&&a.q?a.q():0),(a&&a.q&&a.q()>0),'Time correct (TC): new hits snap to this grid. Tap to change')+B('keys',M.keys?'PADS':'KEYS',M.keys,'Switch the surface between pads and keys')}

/* ---------- encoder + Q-LINKS ---------- */
const ARC=270,R=48;
function arc(f){const a0=135*Math.PI/180,a1=(135+ARC*f)*Math.PI/180,c=56;return 'M'+(c+R*Math.cos(a0)).toFixed(1)+' '+(c+R*Math.sin(a0)).toFixed(1)+' A'+R+' '+R+' 0 '+(ARC*f>180?1:0)+' 1 '+(c+R*Math.cos(a1)).toFixed(1)+' '+(c+R*Math.sin(a1)).toFixed(1)}
function curP(C){const k=M.focus[M.tab];return C.params.find(p=>p.k===k)||C.params[0]||null}
function frac(p){return p?clamp((p.get()-p.min)/((p.max-p.min)||1),0,1):0}
function drawEnc(p){const el=$('mbEnc');if(!el)return;const f=frac(p);el.querySelector('.ev').setAttribute('d',arc(Math.max(.002,f)));el.querySelector('.ec').style.transform='rotate('+(135+ARC*f+90)+'deg)';
 $('mbEncL').textContent=p?p.l:'—';$('mbEncV').textContent=p?p.fmt(p.get()):'';$('mbEncR').textContent=p?p.fmt(p.min)+' … '+p.fmt(p.max)+(M.fine?' · FINE':''):'';el.classList.toggle('off',!p)}
function setV(p,v,begin){v=Math.round(v/p.step)*p.step;v=clamp(+v.toFixed(4),p.min,p.max);if(v!==p.get())p.set(v,begin)}
function knobDrag(el,getP,onEnd){let d=null;el.addEventListener('pointerdown',e=>{const p=getP();if(!p)return;try{el.setPointerCapture(e.pointerId)}catch(x){}d={y:e.clientY,x:e.clientX,v:p.get(),p,begin:true};e.preventDefault()});
 el.addEventListener('pointermove',e=>{if(!d)return;const r=(d.p.max-d.p.min)*(M.fine?.1:1),dd=(d.y-e.clientY)+(e.clientX-d.x)*.5;setV(d.p,d.v+dd/200*r,d.begin);d.begin=false;drawEnc(curP(ctx()));renderQ()});
 const end=()=>{if(!d)return;const p=d.p;d=null;if(p.hear)hear();onEnd&&onEnd(p);render(true)};el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
 el.addEventListener('wheel',e=>{const p=getP();if(!p)return;e.preventDefault();step(p,e.deltaY<0?1:-1)},{passive:false})}
function encPress(el){let t0=0,x=0,y=0,hold=null,moved=false,lastTap=0,tapT=null;
 el.addEventListener('pointerdown',e=>{t0=performance.now();x=e.clientX;y=e.clientY;moved=false;clearTimeout(hold);hold=setTimeout(()=>{if(moved)return;const p=curP(ctx());if(p&&p.def!=null){setV(p,p.def,true);if(p.hear)hear();say(p.l+' reset to '+p.fmt(p.def)+'.');render(true)}moved=true},550)});
 el.addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-x,e.clientY-y)>4){moved=true;clearTimeout(hold)}});
 el.addEventListener('pointerup',()=>{clearTimeout(hold);if(moved)return;const now=performance.now();
  if(now-lastTap<340){clearTimeout(tapT);lastTap=0;M.fine=!M.fine;say('Encoder: '+(M.fine?'FINE':'COARSE')+'.');render(true);return}
  lastTap=now;tapT=setTimeout(()=>{lastTap=0;const C=ctx(),ps=C.params;if(!ps.length)return;const i=ps.indexOf(curP(C));M.focus[M.tab]=ps[(i+1)%ps.length].k;render(true)},340)})}
function step(p,d){const n=(p.max-p.min)/p.step>60?Math.max(p.step,Math.round((p.max-p.min)/60/p.step)*p.step):p.step;setV(p,p.get()+d*n,true);if(p.hear)hear();render(true)}
function renderQ(){const C=ctx(),q=$('mbQ');if(!q)return;const ps=C.params.slice(0,4),f=curP(C);
 q.querySelectorAll('.ql').forEach((el,i)=>{const p=ps[i];el.classList.toggle('none',!p);el.classList.toggle('on',!!(p&&f&&p.k===f.k));el.querySelector('small').textContent=p?p.l:'';el.querySelector('b').textContent=p?p.fmt(p.get()):'';el.querySelector('.qv').setAttribute('d',arc(Math.max(.002,frac(p))))})}

/* ---------- bay ---------- */
function bayBuild(){if($('mpcBay'))return true;const bay=document.querySelector('#wsFull .wsBay');if(!bay)return false;
 const el=document.createElement('div');el.id='mpcBay';
 el.innerHTML='<nav class="mbTabs" role="tablist" aria-label="Control bay">'+TABS.map(([k,l])=>'<button role="tab" data-t="'+k+'">'+l+'</button>').join('')+'</nav>'+
  '<div class="mbSel"><canvas id="mbWave" width="240" height="40" aria-hidden="true"></canvas><div><b id="mbInfo"></b><span id="mbSub"></span></div></div>'+
  '<div class="mbQ" id="mbQ" aria-label="Q-Link knobs">'+[0,1,2,3].map(i=>'<div class="ql" data-q="'+i+'" role="slider" tabindex="0"><svg viewBox="0 0 112 112"><path class="qt" d="'+arc(1)+'"/><path class="qv" d=""/><circle cx="56" cy="56" r="30"/></svg><small></small><b></b></div>').join('')+'</div>'+
  '<div class="mbW" id="mbW"></div>'+
  '<div class="mbCtl"><div class="mbEncW"><div class="mbEnc" id="mbEnc" role="slider" tabindex="0" aria-label="Encoder"><svg viewBox="0 0 112 112"><path class="et" d="'+arc(1)+'"/><path class="ev" d=""/><circle class="eb" cx="56" cy="56" r="38"/><g class="ec"><circle cx="56" cy="56" r="29"/><rect x="54" y="30" width="4" height="13" rx="2"/></g></svg></div>'+
  '<div class="mbEncT"><button id="mbDn" aria-label="Down">−</button><div><small id="mbEncL"></small><b id="mbEncV"></b><em id="mbEncR"></em></div><button id="mbUp" aria-label="Up">+</button></div></div><div class="mbBtns" id="mbBtns"></div></div><p class="mbMsg" id="mbMsg" role="status"></p>';
 bay.appendChild(el);document.body.classList.add('mpc');
 el.querySelector('.mbTabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b)setTab(b.dataset.t)});
 el.querySelectorAll('.ql').forEach((q,i)=>{q.addEventListener('click',()=>{const p=ctx().params[i];if(p){M.focus[M.tab]=p.k;render(true)}});knobDrag(q,()=>ctx().params[i])});
 knobDrag($('mbEnc'),()=>curP(ctx()));encPress($('mbEnc'));$('mbDn').onclick=()=>{const p=curP(ctx());if(p)step(p,-1)};$('mbUp').onclick=()=>{const p=curP(ctx());if(p)step(p,1)};
 $('mbBtns').addEventListener('click',e=>{const b=e.target.closest('button[data-mb]');if(!b)return;const C=ctx(),x=C.buttons.find(q=>q.l===b.dataset.mb);if(x&&x.act)Promise.resolve(x.act()).then(()=>render(true))});
 /* keyboard: left/right turns the encoder, [ ] change tab */
 document.addEventListener('keydown',e=>{if(!WS()||!WS().isOpen()||/INPUT|SELECT|TEXTAREA/.test((e.target.tagName||'')))return;const p=curP(ctx());
  if(e.key==='ArrowRight'||e.key==='ArrowUp'){if(p&&(e.target.closest&&e.target.closest('#mpcBay'))){step(p,1);e.preventDefault()}}else if(e.key==='ArrowLeft'||e.key==='ArrowDown'){if(p&&(e.target.closest&&e.target.closest('#mpcBay'))){step(p,-1);e.preventDefault()}}
  else if(e.key===']'||e.key==='['){const i=TABS.findIndex(t=>t[0]===M.tab);setTab(TABS[(i+(e.key===']'?1:9))%10][0])}});
 /* the pad you touch is the pad the bay works on; double-tap an empty pad = PICKING (the workstation's assign) */
 const g=$('wsGrid');if(g)g.addEventListener('pointerdown',()=>setTimeout(()=>{if(M.tab==='sample'){const s=sel();if(s)try{BC16_pack.assign(s.b,s.j)}catch(e){}}render(true)},40),true);
 perfBuild();keysWire();return true}
function setTab(t){if(!TABS.find(x=>x[0]===t))t='pad';if(M.tab==='sample'&&t!=='sample')undock();M.tab=t;LSs('bc16:mpc:tab',t);M.wsig='';render(true)}
function render(force){if(!$('mpcBay'))return;$('mpcBay').dataset.tab=M.tab;const C=ctx();
 document.querySelectorAll('#mpcBay .mbTabs [data-t]').forEach(b=>{const on=b.dataset.t===M.tab;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)});
 $('mbInfo').textContent=C.info;$('mbSub').textContent=C.sub;
 const sig=[M.tab,C.buttons.map(b=>b.l+(b.on?1:0)).join(),C.params.map(p=>p.k).join(),M.focus[M.tab]].join('|');
 if(force||sig!==M.sig){M.sig=sig;$('mbBtns').innerHTML=C.buttons.map(b=>b.file?'<label for="f" class="mb pri"><i></i>'+b.l+'</label>':'<button class="mb'+(b.pri?' pri':'')+(b.on?' on':'')+'" data-mb="'+esc(b.l)+'"'+(b.title?' title="'+esc(b.title)+'"':'')+'><i></i>'+esc(b.l)+'</button>').join('')}
 const w=$('mbW');if(C.widget){if(force&&M.wsig!==C.wkey||M.wsig!==C.wkey){M.wsig=C.wkey;w.hidden=false;w.onclick=w.onpointerdown=w.onpointermove=w.onpointerup=w.onpointercancel=null;if(M.tab!=='sample'){w.classList.remove('dock');undock()}[...w.childNodes].forEach(n=>{if(n.id!=='pkBox'&&n.id!=='wsKs')n.remove()});C.widget(w)}}else{w.hidden=true;w.innerHTML='';M.wsig=''}
 $('mbQ').classList.toggle('one',C.params.length<=1);renderQ();drawEnc(curP(C));drawWave(C.wave);perfRender();if(M.tab==='auto')drawLane();if(M.tab==='seq')phead()}
function phead(){const ph=$('mbPh'),a=A();if(!ph)return;if(!a.playing()){ph.style.opacity=0;return}const bars=(a.patInfo()[a.pat()]||{bars:2}).bars,pos=a.pos()*bars,bar=Math.floor(pos);ph.style.opacity=bar===M.page?1:0;ph.style.left=((pos-bar)*100)+'%'}
let waveKey='';function drawWave(s){const c=$('mbWave');if(!c)return;const a=A();const k=s?s.b+':'+s.j+JSON.stringify(a.padGet(s.b,s.j)):'-';if(k===waveKey)return;waveKey=k;const x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);if(!s)return;
 let au=null;try{au=a.padAudio(s.b,s.j)}catch(e){}if(!au||!au.chs)return;const d=au.chs[0],W=c.width,H_=c.height,n=d.length,st=Math.max(1,Math.floor(n/W));x.fillStyle='#29e3ff';for(let i=0;i<W;i++){let m=0;for(let k=0;k<st;k+=4){const v=Math.abs(d[i*st+k]||0);if(v>m)m=v}const h=Math.max(1,m*H_*.95);x.fillRect(i,(H_-h)/2,1,h)}}

/* ---------- the MPC is the main screen ---------- */
function railButton(){const r=$('rail');if(!r||$('pMpc'))return;const b=document.createElement('button');b.id='pMpc';b.className='rb';b.title='The MPC: pads, keys and the control bay';b.innerHTML='<span class="pn">◉</span><span>MPC</span>';b.onclick=()=>openMpc(true);const au=$('pAuto');r.insertBefore(b,au?au.nextSibling:r.firstChild)}
function openMpc(user){if(!WS())return false;const ok=WS().open(true);if(!ok)return false;M.left=false;bayBuild();render(true);return true}
/* launch: reopen the song you were working on (audio, pads, patterns, song) unless something is already loaded */
function resume(){if(ready()||LSg('bc16:resume','1')==='0'||!O()||!O().resumeLast)return;say('Reopening your last song…');O().resumeLast().then(n=>{if(n){WS().refresh();say('Reopened “'+n+'” where you left off. Pads, patterns and song are as you left them.')}else if(!ready())say('')}).catch(()=>{})}
function boot(){if(!A()||!WS()||!$('rail')){setTimeout(boot,250);return}railButton();
 /* leaving with ✕ goes to the full studio; MPC on the rail brings it back */
 const ex=()=>{const x=$('wsExit');if(x&&!x._m){x._m=1;x.title='The full studio (every machine page)';x.addEventListener('click',()=>{M.left=true;undock();if(M.keys)setKeys(false)})}};
 const manual=QM==='manual'||QM==='studio';
 if(!manual){const wait=()=>{if(!LSg('bc16:welcomed','')||$('welcome')){setTimeout(wait,300);return}openMpc();resume()};wait()}   /* first run: the welcome card comes first */ex();
 setInterval(()=>{ex();if(!WS().isOpen())return;if(!$('mpcBay'))bayBuild();render(false);if(M.keys){const k=$('mpcKeys');if(k&&k.hidden)k.hidden=false}},300);
 /* a newly loaded sound re-renders the bay; the MPC stays the instrument */
 let was=ready();setInterval(()=>{const r=ready();if(r!==was){was=r;if(WS().isOpen()){WS().refresh();render(true)}}},500)}
window.BC16_mpc={open:openMpc,tab:setTab,state:()=>({fine:!!M.fine,held:M.held.size+M.susp.length,tab:M.tab,keys:M.keys,kmode:M.kmode,focus:M.focus[M.tab]||null,sec:M.sec,lane:M.lane,page:M.page}),ctx:()=>{const C=ctx();return{info:C.info,sub:C.sub,params:C.params.map(p=>p.k),buttons:C.buttons.map(b=>b.l)}},
 press:l=>{const C=ctx(),x=C.buttons.find(b=>b.l===l);if(!x)return false;if(x.file){const f=$('f');if(f)f.click();return true}return Promise.resolve(x.act()).then(()=>{render(true);return true})},
 turn:d=>{const p=curP(ctx());if(p)step(p,d)},focus:k=>{M.focus[M.tab]=k;render(true)},section:i=>{M.sec=i;render(true)},sview:v=>{M.sview=v;LSs('bc16:mpc:sview',v);M.wsig='';render(true)},keys:setKeys,kmode:m=>{M.kmode=m;keysRender()}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,200));else setTimeout(boot,200);
})();
