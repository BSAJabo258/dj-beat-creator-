/* BC-16 SONG WORKSTATION: the timeline view of the arrangement (js/arrangement.js).
   Bar ruler, a section lane, one lane per track, clips you tap to select, a playhead that follows the scheduler.
   Everything is a tap: no drag is needed. Every change goes through DBC_OS.arrSet, so it is validated and is one UNDO step,
   and the scheduler keeps playing the same chain the arrangement produces. */
(()=>{
"use strict";
const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const M=()=>window.BC16_arr,API=()=>window.DBC_OS;
const SW={bw:44,sel:null,selSec:null,brush:null,sig:'',msg:''};
const NAMES=['Intro','Verse','Hook','Bridge','Outro'];
const hue=p=>'hsl('+((p*47)%360)+',62%,46%)';
let pats=[];
const pbars=p=>pats[p]?pats[p].bars:2;
const pname=p=>'P'+(p+1)+(pats[p]&&pats[p].name?' '+pats[p].name:'');
function say(t){SW.msg=t;const e=$('swMsg');if(e)e.textContent=t}
function mount(){const card=$('psSongCard');if(!card||$('swBox'))return!!$('swBox');
 const box=document.createElement('div');box.id='swBox';box.setAttribute('aria-label','Song workstation');
 box.innerHTML='<div class="swHead"><b>SONG WORKSTATION</b><span id="swLen"></span></div>'+
 '<div class="swBar"><button id="swPlay" class="pri" type="button" aria-label="Play the song from the start">▶ PLAY</button><button id="swStop" type="button" aria-label="Stop">■</button><button id="swAdd" type="button" aria-label="Add the current pattern as a part at the end">+ PART</button><button id="swUndo" type="button">UNDO</button><span class="swZ"><button id="swZm" type="button" aria-label="Zoom out">−</button><button id="swZp" type="button" aria-label="Zoom in">+</button></span></div>'+
 '<div class="swPal" id="swPal" aria-label="Pattern brush"></div>'+
 '<div class="swWrap"><div class="swHdrs" id="swHdrs"></div><div class="swScroll" id="swScroll"><div class="swGrid" id="swGrid"></div></div></div>'+
 '<div class="swInsp" id="swInsp"></div><p id="swMsg" role="status"></p>';
 card.insertBefore(box,card.children[1]||null);
 box.addEventListener('click',onClick);return true}
function ctx(){const A=API();if(!A||!A.ready||!A.ready())return null;pats=A.patInfo();return{arr:A.arr(),song:A.song()}}
function commit(res,okMsg){if(res.err){say(res.err);return false}const r=API().arrSet(res.arr);if(r.err){say(r.err);return false}if(okMsg)say(okMsg);render(true);return true}
function render(force){if(!mount())return;const c=ctx();const hd=$('swHdrs'),gr=$('swGrid');
 if(!c){hd.innerHTML='';gr.innerHTML='<p class="swEmpty">Load a song first. Then build its arrangement here.</p>';$('swInsp').textContent='';$('swPal').innerHTML='';return}
 const a=c.arr,sig=JSON.stringify([a,pats.map(p=>p.bars+p.name),SW.bw,SW.sel,SW.selSec,SW.brush]);if(!force&&sig===SW.sig)return;SW.sig=sig;
 if(SW.sel&&!a.clips.find(x=>x.id===SW.sel))SW.sel=null;if(SW.selSec&&!a.sections.find(x=>x.id===SW.selSec))SW.selSec=null;
 const bars=Math.max(16,M().totalBars(a)+8),W=bars*SW.bw,H=44,SH=30,RH=24;
 $('swLen').textContent=M().totalBars(a)+' bars · '+a.clips.filter(x=>a.tracks.find(t=>t.id===x.track&&t.kind==='pat')).length+' parts';
 $('swPal').innerHTML='<span class="swPl">BRUSH</span>'+pats.map((p,i)=>'<button type="button" data-brush="'+i+'" class="'+(SW.brush===i?'on':'')+'" style="--h:'+hue(i)+'">P'+(i+1)+'<small>'+p.bars+' bar'+(p.bars>1?'s':'')+(p.hits?'':' · empty')+'</small></button>').join('');
 let h='<div class="swH" style="height:'+RH+'px"></div><div class="swH" style="height:'+SH+'px">SECTIONS</div>';
 a.tracks.forEach(t=>{h+='<div class="swH trk" style="height:'+H+'px"><span>'+esc(t.name)+'</span><button type="button" data-mute="'+t.id+'" class="'+(t.mute?'on':'')+'" aria-label="Mute '+esc(t.name)+'">M</button><button type="button" data-solo="'+t.id+'" class="'+(t.solo?'on':'')+'" aria-label="Solo '+esc(t.name)+'">S</button></div>'});
 hd.innerHTML=h;
 let g='<div class="swRow ruler" style="height:'+RH+'px;width:'+W+'px">';for(let b=0;b<bars;b++)g+='<i style="left:'+b*SW.bw+'px;width:'+SW.bw+'px" class="'+(b%4===0?'q':'')+'">'+(b%4===0||SW.bw>=40?b+1:'')+'</i>';g+='</div>';
 g+='<div class="swRow sec" data-lane="sec" style="height:'+SH+'px;width:'+W+'px">'+a.sections.map(s=>'<button type="button" class="swS'+(SW.selSec===s.id?' sel':'')+'" data-sec="'+s.id+'" style="left:'+s.start*SW.bw+'px;width:'+(s.len*SW.bw-2)+'px">'+esc(s.name)+'</button>').join('')+'</div>';
 a.tracks.forEach(t=>{g+='<div class="swRow lane'+(t.mute?' mut':'')+'" data-lane="'+t.id+'" style="height:'+H+'px;width:'+W+'px">'+a.clips.filter(x=>x.track===t.id).map((x,i)=>{const lab=t.kind==='pat'?pname(x.pat):esc(x.src||'audio');return'<button type="button" class="swC'+(SW.sel===x.id?' sel':'')+'" data-clip="'+x.id+'" style="left:'+x.start*SW.bw+'px;width:'+(x.len*SW.bw-2)+'px;--h:'+(t.kind==='pat'?hue(x.pat):'#667')+'"><b>'+lab+'</b><small>'+x.len+' bar'+(x.len>1?'s':'')+'</small></button>'}).join('')+'</div>'});
 g+='<div class="swHead2" id="swPH" hidden></div>';gr.innerHTML=g;gr.style.width=W+'px';gr.style.setProperty('--bw',SW.bw+'px');
 insp(a)}
function insp(a){const e=$('swInsp');const c=SW.sel&&a.clips.find(x=>x.id===SW.sel),s=SW.selSec&&a.sections.find(x=>x.id===SW.selSec);
 if(c){const L=pbars(c.pat),reps=Math.max(1,Math.round(c.len/L));
  e.innerHTML='<div class="swI"><b>'+pname(c.pat)+'</b> · bars '+(c.start+1)+'–'+(c.start+c.len)+' · plays '+reps+'×</div><div class="swIb">'+
  '<button data-a="mvl" type="button" aria-label="Move one bar earlier">◀ BAR</button><button data-a="mvr" type="button" aria-label="Move one bar later">BAR ▶</button>'+
  '<button data-a="shorter" type="button">− REPEAT</button><button data-a="longer" type="button">+ REPEAT</button>'+
  '<button data-a="pprev" type="button">‹ PATTERN</button><button data-a="pnext" type="button">PATTERN ›</button>'+
  '<button data-a="split" type="button">SPLIT</button><button data-a="dup" type="button">DUPLICATE</button><button data-a="sect" type="button">MAKE SECTION</button>'+
  '<button data-a="from" type="button" class="pri">▶ FROM HERE</button><button data-a="del" type="button" class="dng">REMOVE</button></div>'}
 else if(s){e.innerHTML='<div class="swI"><b>'+esc(s.name)+'</b> · bars '+(s.start+1)+'–'+(s.start+s.len)+'</div><div class="swIb"><input id="swSn" type="text" maxlength="24" value="'+esc(s.name)+'" aria-label="Section name"><button data-a="rename" type="button">RENAME</button>'+NAMES.map(n=>'<button data-a="nm:'+n+'" type="button">'+n+'</button>').join('')+'<button data-a="sfrom" type="button" class="pri">▶ FROM HERE</button><button data-a="sdel" type="button" class="dng">REMOVE SECTION</button></div>'}
 else e.innerHTML='<div class="swI">Tap a part to edit it. Pick a BRUSH pattern, then tap an empty spot on the lane to place it. + ADD PART adds the current pattern at the end.</div>'}
function selClip(a){return SW.sel&&a.clips.find(x=>x.id===SW.sel)}
function patTrack(a){return a.tracks.find(t=>t.kind==='pat')}
function onClick(e){const b=e.target.closest('button');const A=API();const c=ctx();
 if(!b){const lane=e.target.closest('.swRow[data-lane]');if(lane&&c){const rect=lane.getBoundingClientRect(),bar=Math.floor((e.clientX-rect.left)/SW.bw);laneTap(c.arr,lane.dataset.lane,bar)}return}
 if(!c)return;const a=c.arr,d=b.dataset;
 if(b.id==='swPlay'){if(!c.song.list.length){say('Add a part first.');return}A.playSong(0);say('Playing the song from the start.');return}
 if(b.id==='swStop'){A.stop();say('Stopped.');return}
 if(b.id==='swUndo'){A.undo();render(true);return}
 if(b.id==='swZm'){SW.bw=Math.max(18,SW.bw-8);render(true);return}if(b.id==='swZp'){SW.bw=Math.min(90,SW.bw+8);render(true);return}
 if(b.id==='swAdd'){const t=patTrack(a),p=A.pat();const end=a.clips.filter(x=>x.track===t.id).reduce((m,x)=>Math.max(m,x.start+x.len),0);const r=M().addClip(a,{track:t.id,start:end,len:pbars(p),pat:p});if(commit(r,'Added '+pname(p)+' at bar '+(end+1)+'.'))SW.sel=r.id;render(true);return}
 if(d.brush!==undefined){SW.brush=SW.brush===+d.brush?null:+d.brush;if(SW.brush!=null){A.hear&&0;say('Brush: '+pname(SW.brush)+'. Tap an empty spot on the lane to place it.')}render(true);return}
 if(d.mute){commit(M().setTrack(a,d.mute,{mute:!a.tracks.find(t=>t.id===d.mute).mute}),'Track '+(a.tracks.find(t=>t.id===d.mute).mute?'unmuted.':'muted: the song plays from the next live track, or is silent.'));return}
 if(d.solo){commit(M().setTrack(a,d.solo,{solo:!a.tracks.find(t=>t.id===d.solo).solo}),'');return}
 if(d.clip){SW.sel=SW.sel===d.clip?null:d.clip;SW.selSec=null;render(true);if(SW.sel)$('swInsp').scrollIntoView({block:'nearest'});return}
 if(d.sec){SW.selSec=SW.selSec===d.sec?null:d.sec;SW.sel=null;render(true);if(SW.selSec)$('swInsp').scrollIntoView({block:'nearest'});return}
 if(d.a)act(a,d.a)}
function laneTap(a,lane,bar){if(lane==='sec'){const L=4;const r=M().addSection(a,NAMES[a.sections.length%NAMES.length],bar,L);if(commit(r,'Section added. Tap it to rename.')){}return}
 const t=a.tracks.find(x=>x.id===lane);if(!t||t.kind!=='pat'){say('Audio parts arrive with the sound tracks.');return}
 if(SW.brush==null){SW.sel=null;SW.selSec=null;say('Pick a BRUSH pattern first, then tap here.');render(true);return}
 const r=M().addClip(a,{track:lane,start:Math.max(0,bar),len:pbars(SW.brush),pat:SW.brush});if(commit(r,'Placed '+pname(SW.brush)+' at bar '+(bar+1)+'.'))SW.sel=r.id,render(true)}
function act(a,k){const A=API(),c=selClip(a),s=SW.selSec&&a.sections.find(x=>x.id===SW.selSec);
 if(s){if(k==='rename'){const v=$('swSn').value.trim();if(!v){say('Type a name.');return}commit(M().renameSection(a,s.id,v),'Renamed.');return}
  if(k.startsWith('nm:')){commit(M().renameSection(a,s.id,k.slice(3)),'Renamed to '+k.slice(3)+'.');return}
  if(k==='sdel'){SW.selSec=null;commit(M().removeSection(a,s.id),'Section removed. The parts under it are untouched.');return}
  if(k==='sfrom'){const i=M().chainIndexAtBar(a,s.start,pbars);A.playSong(i);say('Playing from '+s.name+'.');return}return}
 if(!c)return;const L=pbars(c.pat),reps=Math.max(1,Math.round(c.len/L));
 if(k==='mvl')commit(M().moveClip(a,c.id,c.start-1),'Moved one bar earlier.');
 else if(k==='mvr')commit(M().moveClip(a,c.id,c.start+1),'Moved one bar later.');
 else if(k==='shorter'){if(reps<=1){say('Already one pass. Use REMOVE to take it out.');return}commit(M().resizeClip(a,c.id,(reps-1)*L),'Plays '+(reps-1)+'×.')}
 else if(k==='longer')commit(M().resizeClip(a,c.id,(reps+1)*L),'Plays '+(reps+1)+'×.');
 else if(k==='pprev'||k==='pnext'){const n=pats.length,np=(c.pat+(k==='pnext'?1:n-1))%n;commit(M().setPat(a,c.id,np,pbars),'Now '+pname(np)+'.');if(A.hear)0}
 else if(k==='split'){if(reps<2){say('Split needs a part that repeats at least twice. Use + REPEAT first.');return}commit(M().splitClip(a,c.id,c.start+Math.floor(reps/2)*L),'Split into two parts.')}
 else if(k==='dup'){const r=M().dupClip(a,c.id);if(commit(r,'Duplicated.')&&r.id)SW.sel=r.id;render(true)}
 else if(k==='sect'){const r=M().addSection(a,NAMES[a.sections.length%NAMES.length],c.start,c.len);if(r.err){say('That space already has a section.');return}commit(r,'Section made. Tap it to rename.')}
 else if(k==='from'){const i=M().chainIndexAtBar(a,c.start,pbars);A.playSong(i);say('Playing from bar '+(c.start+1)+'.')}
 else if(k==='del'){SW.sel=null;commit(M().ripple(a,c.id),'Part removed and the ones after it moved up. UNDO brings it back.')}}
/* playhead */
function head(){const box=$('swBox');if(!box||!box.offsetParent)return;const A=API();if(!A||!A.ready||!A.ready())return;const ph=$('swPH');if(!ph)return;
 if(!A.playing()||!A.song().mode||A.song().pos<0){ph.hidden=true;box.classList.remove('live');return}
 const a=A.arr(),pos=A.song().pos,bar=M().barOfChain(a,pos,pbars)+Math.min(.999,A.pos())*pbars(A.song().list[pos]);ph.hidden=false;ph.style.left=bar*SW.bw+'px';box.classList.add('live');
 const sc=$('swScroll');if(sc){const x=bar*SW.bw;if(x<sc.scrollLeft+10||x>sc.scrollLeft+sc.clientWidth-40)sc.scrollLeft=Math.max(0,x-60)}}
setInterval(()=>{try{render(false);head()}catch(e){}},200);
window.BC16_songws={render:()=>render(true),state:()=>({...SW})};
document.addEventListener('DOMContentLoaded',()=>setTimeout(mount,500));
})();
