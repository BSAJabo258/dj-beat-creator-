/* BC-16 SAVED FILES: everything you record or save lands here, on the device, and stays.
   Recordings (WAV), projects (.bc16 = the original track + your pads + your work) and soundboard prints.
   Each row has SAVE FILE (downloads on a computer, opens the share sheet on the phone), PLAY and DELETE. */
(()=>{
"use strict";
const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let P=null;const MEM=[];
const idb=()=>P||(P=new Promise((res,rej)=>{try{const r=indexedDB.open('bc16files',1);r.onupgradeneeded=()=>r.result.createObjectStore('f',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}}));
async function tx(m,fn){const d=await idb();return new Promise((res,rej)=>{const t=d.transaction('f',m),s=t.objectStore('f');let o;const r=fn(s);if(r)r.onsuccess=()=>{o=r.result};t.oncomplete=()=>res(o);t.onerror=()=>rej(t.error)})}
async function add(kind,name,blob,meta){const it={id:kind+':'+Date.now()+':'+Math.random().toString(36).slice(2,6),kind,name,size:blob.size,at:Date.now(),blob,meta:meta||{}};
 try{await tx('readwrite',s=>s.put(it))}catch(e){MEM.push(it)}badge();if(isOpen())render();return it}
async function list(){let a=[];try{a=await tx('readonly',s=>s.getAll())||[]}catch(e){}return a.concat(MEM).sort((x,y)=>y.at-x.at)}
async function del(id){try{await tx('readwrite',s=>s.delete(id))}catch(e){}const i=MEM.findIndex(x=>x.id===id);if(i>=0)MEM.splice(i,1);badge()}
async function badge(){const n=(await list()).length;document.querySelectorAll('.libN').forEach(b=>{b.textContent=n?String(n):'';b.hidden=!n})}
function exportItem(it){const f=window.save;if(typeof f==='function')return f(it.name,it.blob);const a=document.createElement('a');a.href=URL.createObjectURL(it.blob);a.download=it.name;document.body.appendChild(a);a.click();a.remove()}
const ago=t=>{const s=(Date.now()-t)/1000;return s<90?'just now':s<5400?Math.round(s/60)+' min ago':s<172800?Math.round(s/3600)+' h ago':new Date(t).toLocaleDateString()};
const KINDS={take:['RECORDINGS','🎙'],project:['PROJECTS','💾'],print:['SOUNDBOARD','🎛']};
let tab='all',playing=null;
const isOpen=()=>!!$('lib');
function close(){const o=$('lib');if(o)o.remove();if(playing){try{playing.pause()}catch(e){}playing=null}}
async function render(){const o=$('lib');if(!o)return;const all=await list();const rows=all.filter(x=>tab==='all'||x.kind===tab);
 o.querySelector('.libTabs').innerHTML=[['all','ALL ('+all.length+')'],...Object.entries(KINDS).map(([k,v])=>[k,v[0]+' ('+all.filter(x=>x.kind===k).length+')'])].map(([k,l])=>'<button data-t="'+k+'"'+(tab===k?' class="on"':'')+'>'+l+'</button>').join('');
 o.querySelector('.libList').innerHTML=rows.length?rows.map(x=>'<div class="libRow" data-id="'+esc(x.id)+'"><span class="libIc">'+(KINDS[x.kind]||['','📄'])[1]+'</span><div><b>'+esc(x.name)+'</b><small>'+(x.size/1e6>=1?(x.size/1e6).toFixed(1)+' MB':Math.max(1,Math.round(x.size/1e3))+' KB')+' · '+ago(x.at)+(x.meta&&x.meta.note?' · '+esc(x.meta.note):'')+'</small></div>'+
  (/\.wav$|\.mp3$/.test(x.name)?'<button data-a="p">▶ PLAY</button>':'')+(x.kind==='project'?'<button data-a="o">OPEN</button>':'')+'<button data-a="s" class="pri">⬇ SAVE FILE</button><button data-a="x" aria-label="Delete">✕</button></div>').join(''):
  '<p class="libEmpty">Nothing saved yet. Press ⏺ REC, play something, then ⏹ STOP. Or build a kit and press SAVE KIT. It shows up here and stays.</p>'}
async function open(){if(isOpen()){close();return}
 const o=document.createElement('div');o.id='lib';o.innerHTML='<div class="libHead"><div><b>SAVED <span>FILES</span></b><small>Your recordings and projects live here. A project keeps the original track and the pads you made.</small></div><button class="libX" aria-label="Close">✕</button></div><div class="libTabs"></div><div class="libList"></div>';
 document.body.appendChild(o);
 o.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;if(b.classList.contains('libX')){close();return}
  if(b.dataset.t){tab=b.dataset.t;render();return}
  const row=b.closest('.libRow');if(!row)return;const it=(await list()).find(x=>x.id===row.dataset.id);if(!it)return;const a=b.dataset.a;
  if(a==='s')exportItem(it);
  else if(a==='x'){await del(it.id);render()}
  else if(a==='o'){close();if(window.OS&&OS.projOpen)OS.projOpen(new File([it.blob],it.name))}
  else if(a==='p'){if(playing){try{playing.pause()}catch(x){}const same=playing._id===it.id;playing=null;if(same){b.textContent='▶ PLAY';return}}const au=new Audio(URL.createObjectURL(it.blob));au._id=it.id;playing=au;b.textContent='⏹ STOP';au.onended=()=>{playing=null;b.textContent='▶ PLAY'};au.play().catch(()=>{})}});
 document.addEventListener('keydown',function k(e){if(!isOpen()){document.removeEventListener('keydown',k);return}if(e.key==='Escape'){e.stopPropagation();close()}},true);
 try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
 render()}
window.BC16_lib={add,list,del,open,close,isOpen,exportItem,badge};
setTimeout(badge,600);
})();
