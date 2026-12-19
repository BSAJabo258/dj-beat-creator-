/* BC-16 SMART RENDER: turn what you built into audio without touching the project.
   LOOP (loops cleanly, no tail) · THIS PATTERN · any SECTION of the song (INTRO, HOOK…) · WHOLE SONG.
   DOWNLOAD saves a WAV. SAVE TO BIN adds the render as a new sound you can chop; your pads and patterns are not changed. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),A=()=>window.DBC_OS;
const host=$('psSongCard');if(!host)return;
const S={r:null,busy:false};
const box=document.createElement('div');box.id='srBox';
box.innerHTML='<div class="srh"><b>SMART RENDER</b><span>non-destructive: your project is not changed</span></div><div class="srr"><select id="srScope" aria-label="What to render"></select><button type="button" data-a="make">RENDER</button><button type="button" data-a="dl" disabled>DOWNLOAD WAV</button><button type="button" data-a="bin" disabled>SAVE TO BIN</button></div><div id="srMsg" role="status">Choose what to render, then press RENDER.</div>';
host.appendChild(box);
function opts(){const a=A();if(!a||!a.ready())return;const sel=$('srScope'),cur=sel.value;const secs=a.sections?a.sections():[];
 const L=[['loop','Loop: this pattern, loops cleanly'],['pattern','This pattern with its tail']].concat(secs.map(n=>['section:'+n,'Section: '+n])).concat([['song','Whole song']]);
 const sig=L.map(x=>x[0]).join('|');if(sel.dataset.sig===sig)return;sel.dataset.sig=sig;sel.innerHTML=L.map(x=>'<option value="'+x[0]+'">'+x[1]+'</option>').join('');if(L.some(x=>x[0]===cur))sel.value=cur}
function msg(t){$('srMsg').textContent=t}
function btns(){box.querySelectorAll('[data-a=dl],[data-a=bin]').forEach(b=>b.disabled=!S.r||S.busy);box.querySelector('[data-a=make]').disabled=S.busy}
box.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const a=A();
 if(!a||!a.ready()){msg('Load a song first.');return}
 if(b.dataset.a==='make'){S.busy=true;S.r=null;btns();msg('Rendering…');
  try{const r=await a.renderScope($('srScope').value);S.r=r;msg('Rendered '+r.name+': '+r.dur.toFixed(1)+' s'+(r.parts>1?' from '+r.parts+' parts':'')+', peak '+(r.peak>0?(20*Math.log10(r.peak)).toFixed(1)+' dB':'silent')+'. Your project was not changed.')}catch(er){msg(er.message||String(er))}
  S.busy=false;btns()}
 else if(b.dataset.a==='dl'&&S.r){try{await a.renderDownload(S.r);msg('Saved '+S.r.name+'.wav to your downloads.')}catch(er){msg('Could not save: '+er.message)}}
 else if(b.dataset.a==='bin'&&S.r){const nm=a.renderSave(S.r);msg('Added “'+nm+'” to your sound bin. Chop it from the CHOP page; your pads and patterns are unchanged.')}});
setInterval(()=>{if(document.body.dataset.pg==='song'||document.body.dataset.pg==='arrange')opts()},800);
window.BC16_render={state:()=>S,opts};
})();
