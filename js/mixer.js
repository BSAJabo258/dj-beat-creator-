/* BC-16 MX-16 MIXER: drum bus + music bus faders with mute/solo and meters, master fader and L/R meter, 3-band EQ,
   glue compressor amount, output limiter ceiling. The same values drive live playback and the exported WAV. */
(function(){
'use strict';
const $=id=>document.getElementById(id),A=()=>window.DBC_OS;
const S={open:false,raf:0,drag:null};
const dB=g=>g>1e-4?20*Math.log10(g):-99,fmtdB=g=>g<=0.001?'-inf':(dB(g)>=0?'+':'')+dB(g).toFixed(1)+' dB';
function mount(){if($('mxBox'))return;const d=document.createElement('div');d.id='mxBox';d.hidden=true;d.setAttribute('role','dialog');d.setAttribute('aria-label','Mixer');
 const strip=(id,name,k)=>'<div class="mxStrip" data-k="'+k+'"><b>'+name+'</b><div class="mxMS"><button data-m="'+k+'" aria-label="Mute '+name+'">M</button><button data-s="'+k+'" aria-label="Solo '+name+'">S</button></div><div class="mxFw"><div class="mxFader" id="'+id+'" role="slider" tabindex="0" aria-label="'+name+' level" aria-valuemin="0" aria-valuemax="150"><i class="mxFill"></i><i class="mxThumb"></i></div><canvas class="mxMeter" id="'+id+'M" width="14" height="200"></canvas></div><output id="'+id+'V">0 dB</output></div>';
 d.innerHTML='<div class="mxCard"><header><b>MX-16 MIXER</b><span class="mxSp"></span><button class="mxb" data-x="1" aria-label="Close">✕</button></header>'+
  '<div class="mxRow">'+strip('mxD','DRUMS','drum')+strip('mxU','MUSIC','mus')+
  '<div class="mxStrip mxMaster"><b>MASTER</b><div class="mxMS"><i id="mxClip" title="Clipped"></i></div><div class="mxFw"><div class="mxFader" id="mxM" role="slider" tabindex="0" aria-label="Master level" aria-valuemin="0" aria-valuemax="120"><i class="mxFill"></i><i class="mxThumb"></i></div><canvas class="mxMeter" id="mxMML" width="14" height="200"></canvas><canvas class="mxMeter" id="mxMMR" width="14" height="200"></canvas></div><output id="mxMV">0 dB</output></div></div>'+
  '<div class="mxFx"><label>LOW <input type="range" data-eq="lo" min="-12" max="12" step=".5" aria-label="Low EQ"><output data-o="lo"></output></label><label>MID <input type="range" data-eq="mi" min="-12" max="12" step=".5" aria-label="Mid EQ"><output data-o="mi"></output></label><label>HIGH <input type="range" data-eq="hi" min="-12" max="12" step=".5" aria-label="High EQ"><output data-o="hi"></output></label>'+
  '<label>GLUE <input type="range" data-eq="glue" min="0" max="1" step=".01" aria-label="Glue compressor amount"><output data-o="glue"></output></label><label>LIMITER CEILING <input type="range" data-eq="ceil" min="-6" max="-.3" step=".1" aria-label="Limiter ceiling"><output data-o="ceil"></output></label>'+
  '<div class="mxRed"><small>GLUE</small><i id="mxGR"></i><small>LIMITER</small><i id="mxLR"></i></div></div>'+
  '<div class="mxFoot"><button class="mxb" data-a="reset">RESET MIX</button><span id="mxMsg" role="status">What you set here is also what the exported WAV uses.</span></div></div>';
 document.body.appendChild(d);d.addEventListener('click',onClick);d.addEventListener('input',onInput);
 [['mxD','drum',1.5],['mxU','mus',1.5],['mxM','master',1.2]].forEach(([id,k,mx])=>fader($(id),k,mx));}
function fader(el,k,max){const fromY=e=>{const r=el.getBoundingClientRect();return Math.max(0,Math.min(1,1-(e.clientY-r.top)/r.height))*max};
 const set=v=>{v=Math.round(v*100)/100;if(k==='master'){if(window.DBC_HW)DBC_HW.master(v*100);S.mv=v}else A().mixSet(k,v);paint()};
 el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);S.drag=k;set(fromY(e))});
 el.addEventListener('pointermove',e=>{if(S.drag===k)set(fromY(e))});const up=()=>{if(S.drag===k)S.drag=null};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
 el.addEventListener('keydown',e=>{const cur=k==='master'?(S.mv==null?1:S.mv):A().mixGet()[k],st=e.shiftKey?.01:.05;if(e.key==='ArrowUp'||e.key==='ArrowRight'){e.preventDefault();set(Math.min(max,cur+st))}else if(e.key==='ArrowDown'||e.key==='ArrowLeft'){e.preventDefault();set(Math.max(0,cur-st))}})}
function paint(){const m=A().mixGet();[['mxD','drum',1.5,m.drum],['mxU','mus',1.5,m.mus],['mxM','master',1.2,S.mv==null?1:S.mv]].forEach(([id,k,mx,v])=>{const f=Math.max(0,Math.min(1,v/mx)),el=$(id);if(!el)return;el.querySelector('.mxFill').style.height=f*100+'%';el.querySelector('.mxThumb').style.bottom='calc('+f*100+'% - 9px)';el.setAttribute('aria-valuenow',Math.round(v*100));const o=$(id==='mxM'?'mxMV':id+'V');if(o)o.textContent=fmtdB(k==='master'?Math.pow(v,1.6):v)});
 document.querySelectorAll('#mxBox [data-m]').forEach(b=>{const k=b.dataset.m;b.classList.toggle('on',k==='drum'?m.dM:m.mM)});document.querySelectorAll('#mxBox [data-s]').forEach(b=>{const k=b.dataset.s;b.classList.toggle('on',k==='drum'?m.dS:m.mS)});
 document.querySelectorAll('#mxBox [data-eq]').forEach(i=>{const k=i.dataset.eq;if(document.activeElement!==i)i.value=m[k];const o=document.querySelector('#mxBox [data-o="'+k+'"]');if(o)o.textContent=k==='glue'?Math.round(m[k]*100)+'%':k==='ceil'?m[k].toFixed(1)+' dB':(m[k]>0?'+':'')+m[k]+' dB'})}
function onClick(e){const b=e.target.closest('button');if(!b)return;if(b.dataset.x)return close();const a=A(),m=a.mixGet();
 if(b.dataset.m){const k=b.dataset.m==='drum'?'dM':'mM';a.mixSet(k,!m[k])}else if(b.dataset.s){const k=b.dataset.s==='drum'?'dS':'mS';a.mixSet(k,!m[k])}
 else if(b.dataset.a==='reset'){const d={drum:1,mus:1,dM:false,mM:false,dS:false,mS:false,lo:0,mi:0,hi:0,glue:.5,ceil:-1};for(const k in d)a.mixSet(k,d[k]);if(window.DBC_HW){DBC_HW.master(100);S.mv=1}}
 paint()}
function onInput(e){const i=e.target;if(i.dataset&&i.dataset.eq){A().mixSet(i.dataset.eq,+i.value);paint()}}
function bar(c,rms,pk,hold){const g=c.getContext('2d'),w=c.width,h=c.height,f=v=>Math.max(0,Math.min(1,(dB(v)+60)/60));g.clearRect(0,0,w,h);g.fillStyle='#050506';g.fillRect(0,0,w,h);const y=h*(1-f(rms)),gr=g.createLinearGradient(0,h,0,0);gr.addColorStop(0,'#12b886');gr.addColorStop(.75,'#f5c542');gr.addColorStop(1,'#e8213a');g.fillStyle=gr;g.fillRect(0,y,w,h-y);if(hold>1e-4){g.fillStyle='#fff';g.fillRect(0,h*(1-f(hold)),w,2)}}
function loop(){if(!S.open)return;S.raf=requestAnimationFrame(loop);const a=A();if(!a.ready&&!a)return;let m;try{m=a.mixMeter()}catch(e){return}
 bar($('mxDM'),m.drum.rms,m.drum.pk,m.drum.hold);bar($('mxUM'),m.mus.rms,m.mus.pk,m.mus.hold);const M=m.master;bar($('mxMML'),M.l||0,M.pl||0,M.hl||0);bar($('mxMMR'),M.r||0,M.pr||0,M.hr||0);
 if(Math.max(M.pl||0,M.pr||0)>=.99)S.clip=performance.now();$('mxClip').classList.toggle('on',performance.now()-(S.clip||0)<1500);
 const gr=Math.min(1,Math.abs(m.glueReduction||0)/20),lr=Math.min(1,Math.abs(m.reduction||0)/10);$('mxGR').style.setProperty('--w',gr*100+'%');$('mxLR').style.setProperty('--w',lr*100+'%')}
function open(){if(!A())return false;mount();S.open=true;$('mxBox').hidden=false;paint();cancelAnimationFrame(S.raf);loop();return true}
function close(){const d=$('mxBox');if(d)d.hidden=true;S.open=false;cancelAnimationFrame(S.raf)}
addEventListener('keydown',e=>{if(S.open&&e.key==='Escape')close()});
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#hwMix,#wsMix'))open()});
window.BC16_mix={open,close,isOpen:()=>S.open};
})();
