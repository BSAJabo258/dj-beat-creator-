/* BC-16 ARRANGEMENT MODEL (version 2). Pure data and functions, no DOM, so it can be tested on its own.
   An arrangement is a timeline measured in whole bars:
     tracks   what runs in parallel. kind 'pat' holds pattern clips (these drive the scheduler); kind 'audio' holds sample clips (reserved for the Song Workstation).
     clips    a pattern or sound placed on a track: {id, track, start, len, pat | src}
     sections named spans of the timeline (Intro, Verse, Hook...)
   The scheduler still plays a plain list of pattern numbers (PS.song). toChain() turns an arrangement into that list,
   and fromSong() turns an old list into an arrangement, so a v2.6.0 project plays exactly the same after it is opened. */
(function(root){
"use strict";
const VERSION=2;
const clone=o=>JSON.parse(JSON.stringify(o));
function empty(){return{v:VERSION,nid:3,tracks:[{id:'t1',name:'PATTERNS',kind:'pat',mute:false,solo:false}],clips:[],sections:[]}}
const nextId=(a,p)=>p+(a.nid++);
const barsOf=(patBars,p)=>{const b=typeof patBars==='function'?patBars(p):patBars&&patBars[p];return Math.max(1,Math.round(b)||1)};
const patTracks=a=>a.tracks.filter(t=>t.kind==='pat');
const clipsOn=(a,t)=>a.clips.filter(c=>c.track===t).sort((x,y)=>x.start-y.start);
const end=c=>c.start+c.len;
function totalBars(a){return a.clips.reduce((m,c)=>Math.max(m,end(c)),0)}
/* old chain -> arrangement. Each entry becomes one clip as long as its pattern, laid end to end. */
function fromSong(list,patBars){const a=empty();let at=0;
 (list||[]).forEach(p=>{if(!(p>=0))return;const L=barsOf(patBars,p);a.clips.push({id:nextId(a,'c'),track:'t1',start:at,len:L,pat:p});at+=L});return a}
/* arrangement -> the list the scheduler plays. Muted tracks are silent; if any track is soloed only soloed tracks play.
   A clip longer than its pattern repeats it; a clip shorter than its pattern still plays one pass. */
function toChain(a,patBars){const solo=a.tracks.some(t=>t.solo&&t.kind==='pat'),out=[];
 const live=patTracks(a).filter(t=>!t.mute&&(!solo||t.solo));const t=live[0];if(!t)return out;
 clipsOn(a,t.id).forEach(c=>{if(c.pat==null)return;const L=barsOf(patBars,c.pat),n=Math.max(1,Math.round(c.len/L));for(let i=0;i<n;i++)out.push(c.pat)});return out}
function validate(a,opts){const E=[];opts=opts||{};
 if(!a||typeof a!=='object')return{ok:false,errors:['not an arrangement']};
 if(a.v!==VERSION)E.push('version '+a.v+' is not '+VERSION);
 if(!Array.isArray(a.tracks)||!a.tracks.length)E.push('no tracks');
 if(!Array.isArray(a.clips))E.push('no clips list');if(!Array.isArray(a.sections))E.push('no sections list');
 if(E.length)return{ok:false,errors:E};
 const tid=new Set(),cid=new Set();
 a.tracks.forEach(t=>{if(!t.id||tid.has(t.id))E.push('track id '+t.id+' missing or repeated');tid.add(t.id);if(t.kind!=='pat'&&t.kind!=='audio')E.push('track '+t.id+' has unknown kind '+t.kind)});
 a.clips.forEach(c=>{if(!c.id||cid.has(c.id))E.push('clip id '+c.id+' missing or repeated');cid.add(c.id);
  if(!tid.has(c.track))E.push('clip '+c.id+' is on a track that does not exist');
  if(!Number.isInteger(c.start)||c.start<0)E.push('clip '+c.id+' starts at '+c.start);
  if(!Number.isInteger(c.len)||c.len<1)E.push('clip '+c.id+' is '+c.len+' bars long');
  const tk=a.tracks.find(t=>t.id===c.track);if(tk&&tk.kind==='pat'&&!(c.pat>=0))E.push('pattern clip '+c.id+' has no pattern');
  if(opts.nPats!=null&&c.pat!=null&&c.pat>=opts.nPats)E.push('clip '+c.id+' uses pattern '+(c.pat+1)+' which does not exist')});
 a.tracks.forEach(t=>{const L=clipsOn(a,t.id);for(let i=1;i<L.length;i++)if(L[i].start<end(L[i-1]))E.push('clips '+L[i-1].id+' and '+L[i].id+' overlap on '+t.name)});
 a.sections.forEach(s=>{if(!s.id)E.push('section without id');if(!Number.isInteger(s.start)||s.start<0||!Number.isInteger(s.len)||s.len<1)E.push('section '+s.id+' has a bad span')});
 return{ok:!E.length,errors:E}}
/* accept anything that was ever saved: a v2 arrangement, or nothing (then build from the old chain). Never throws. */
function migrate(saved,song,patBars){
 if(saved&&typeof saved==='object'){if(saved.v>VERSION)return{arr:fromSong(song,patBars),note:'This project has a newer arrangement than this app understands. Your pattern order was kept; extra arrangement details were left out.',from:saved.v};
  if(saved.v===VERSION){const v=validate(saved);if(v.ok)return{arr:clone(saved),note:'',from:2};return{arr:fromSong(song,patBars),note:'The saved arrangement was damaged ('+v.errors[0]+'). It was rebuilt from your pattern order.',from:2}}}
 return{arr:fromSong(song,patBars),note:'',from:saved?saved.v||1:1}}
/* ---- edits: each returns a new arrangement (or {err}); nothing is changed in place, so undo is a snapshot ---- */
const fail=m=>({err:m});
function fits(a,trackId,start,len,ignore){return !a.clips.some(c=>c.track===trackId&&c.id!==ignore&&start<end(c)&&c.start<start+len)}
function addClip(a,o){const b=clone(a);const t=b.tracks.find(x=>x.id===o.track);if(!t)return fail('No such track.');
 if(!Number.isInteger(o.start)||o.start<0||!Number.isInteger(o.len)||o.len<1)return fail('A clip needs a whole-bar start and length.');
 if(!fits(b,o.track,o.start,o.len))return fail('That spot is taken. Move or shorten the clip next to it.');
 const c={id:nextId(b,'c'),track:o.track,start:o.start,len:o.len};if(o.pat!=null)c.pat=o.pat;if(o.src!=null)c.src=o.src;b.clips.push(c);return{arr:b,id:c.id}}
function moveClip(a,id,start,track){const b=clone(a),c=b.clips.find(x=>x.id===id);if(!c)return fail('No such clip.');const tr=track||c.track;
 if(!b.tracks.find(t=>t.id===tr))return fail('No such track.');if(!Number.isInteger(start)||start<0)return fail('Start must be a whole bar, 0 or more.');
 if(!fits(b,tr,start,c.len,id))return fail('That spot is taken.');c.start=start;c.track=tr;return{arr:b}}
function resizeClip(a,id,len){const b=clone(a),c=b.clips.find(x=>x.id===id);if(!c)return fail('No such clip.');if(!Number.isInteger(len)||len<1)return fail('Length must be at least 1 bar.');
 if(!fits(b,c.track,c.start,len,id))return fail('The next clip is in the way.');c.len=len;return{arr:b}}
function splitClip(a,id,at){const b=clone(a),c=b.clips.find(x=>x.id===id);if(!c)return fail('No such clip.');if(!Number.isInteger(at)||at<=c.start||at>=end(c))return fail('Split inside the clip, not at its edge.');
 const r=Object.assign({},c,{id:nextId(b,'c'),start:at,len:end(c)-at});c.len=at-c.start;b.clips.push(r);return{arr:b,id:r.id}}
function deleteClip(a,id){const b=clone(a),i=b.clips.findIndex(x=>x.id===id);if(i<0)return fail('No such clip.');b.clips.splice(i,1);return{arr:b}}
function dupClip(a,id){const c=a.clips.find(x=>x.id===id);if(!c)return fail('No such clip.');return addClip(a,Object.assign({},c,{start:end(c)}))}
/* remove a clip and close the gap on its track, like deleting a part from a song */
function ripple(a,id){const c=a.clips.find(x=>x.id===id);if(!c)return fail('No such clip.');const b=clone(a);const L=c.len;b.clips=b.clips.filter(x=>x.id!==id);b.clips.forEach(x=>{if(x.track===c.track&&x.start>=c.start+L)x.start-=L});return{arr:b}}
function addSection(a,name,start,len){const b=clone(a);if(!Number.isInteger(start)||start<0||!Number.isInteger(len)||len<1)return fail('A section needs a whole-bar start and length.');
 if(b.sections.some(s=>start<s.start+s.len&&s.start<start+len))return fail('Sections cannot overlap.');b.sections.push({id:nextId(b,'s'),name:String(name||'Section').slice(0,24),start,len});b.sections.sort((x,y)=>x.start-y.start);return{arr:b}}
function renameSection(a,id,name){const b=clone(a),s=b.sections.find(x=>x.id===id);if(!s)return fail('No such section.');s.name=String(name||'').slice(0,24)||s.name;return{arr:b}}
function removeSection(a,id){const b=clone(a),i=b.sections.findIndex(x=>x.id===id);if(i<0)return fail('No such section.');b.sections.splice(i,1);return{arr:b}}
function setTrack(a,id,patch){const b=clone(a),t=b.tracks.find(x=>x.id===id);if(!t)return fail('No such track.');['mute','solo'].forEach(k=>{if(k in patch)t[k]=!!patch[k]});if(patch.name)t.name=String(patch.name).slice(0,16);return{arr:b}}
function addTrack(a,kind,name){const b=clone(a);if(kind!=='pat'&&kind!=='audio')return fail('Track kind must be pat or audio.');const t={id:nextId(b,'t'),name:String(name||(kind==='pat'?'PATTERNS':'AUDIO')).slice(0,16),kind,mute:false,solo:false};b.tracks.push(t);return{arr:b,id:t.id}}
/* where in the chain does a bar start? (for “play from here”) */
function chainIndexAtBar(a,bar,patBars){const solo=a.tracks.some(t=>t.solo&&t.kind==='pat'),t=patTracks(a).filter(x=>!x.mute&&(!solo||x.solo))[0];if(!t)return 0;let i=0;
 for(const c of clipsOn(a,t.id)){if(c.pat==null)continue;const L=barsOf(patBars,c.pat),n=Math.max(1,Math.round(c.len/L));if(bar<end(c))return i+Math.min(n-1,Math.floor(Math.max(0,bar-c.start)/L));i+=n}return Math.max(0,i-1)}
/* change which pattern a clip plays, keeping the same number of repeats (so the length follows the new pattern) */
function setPat(a,id,pat,patBars){const c=a.clips.find(x=>x.id===id);if(!c)return fail('No such clip.');if(!(pat>=0))return fail('Pick a pattern.');
 const oldL=c.pat!=null?barsOf(patBars,c.pat):1,reps=Math.max(1,Math.round(c.len/oldL)),len=reps*barsOf(patBars,pat);
 if(!fits(a,c.track,c.start,len,id))return fail('The longer pattern would run into the next part.');const b=clone(a),d=b.clips.find(x=>x.id===id);d.pat=pat;d.len=len;return{arr:b}}
/* the bar where chain position i starts (the inverse of chainIndexAtBar) */
function barOfChain(a,idx,patBars){const solo=a.tracks.some(t=>t.solo&&t.kind==='pat'),t=patTracks(a).filter(x=>!x.mute&&(!solo||x.solo))[0];if(!t)return 0;let i=0;
 for(const c of clipsOn(a,t.id)){if(c.pat==null)continue;const L=barsOf(patBars,c.pat),n=Math.max(1,Math.round(c.len/L));if(idx<i+n)return c.start+(idx-i)*L;i+=n}return totalBars(a)}
/* the song list was changed by an older editing tool: rebuild the clips that drive the chain, but keep the sections, the other tracks and their clips */
function resync(old,song,patBars){if(!old||old.v!==VERSION)return fromSong(song,patBars);const b=clone(old),solo=b.tracks.some(t=>t.solo&&t.kind==='pat');
 let t=b.tracks.filter(x=>x.kind==='pat'&&!x.mute&&(!solo||x.solo))[0];if(!t){t=b.tracks.find(x=>x.kind==='pat');if(!t)return fromSong(song,patBars);t.mute=false}
 b.clips=b.clips.filter(c=>c.track!==t.id);let at=0;(song||[]).forEach(p=>{if(!(p>=0))return;const L=barsOf(patBars,p);b.clips.push({id:nextId(b,'c'),track:t.id,start:at,len:L,pat:p});at+=L});return b}
const API={VERSION,resync,setPat,barOfChain,empty,fromSong,toChain,validate,migrate,addClip,moveClip,resizeClip,splitClip,deleteClip,dupClip,ripple,addSection,renameSection,removeSection,setTrack,addTrack,chainIndexAtBar,totalBars,clone};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.BC16_arr=API;
})(typeof window!=='undefined'?window:globalThis);
