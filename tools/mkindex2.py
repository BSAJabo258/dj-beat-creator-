fc=open('/tmp/filecard.html').read()
am=open('/tmp/appmarkup.html').read()
ps=open('/tmp/ps_repo.html').read().replace('⏺ REC at the bottom','⏺ Record in the top bar').replace('Detroit / Flint bounce','Bounce')
fileinput='<input type="file" id="f" class="vh" accept="audio/*,.m4a,.mp3,.wav,.flac,.ogg,.aac,.aif,.aiff">'
a='<button id="ta" class="on">🎛️ Chopper</button>'
am=am.replace(a,a+'<button id="tps">Pad Studio</button>')
am=am.replace('<div id="tG" hidden>',ps+'<div id="tG" hidden>',1)
MODES=[('start','MAIN'),('chop','CHOP'),('parts','STEMS'),('groups','GROUPS'),('sounds','BROWSE'),('pads','PROGRAM'),('sequence','STEP SEQ'),
 ('brain','BRAIN'),('live','LIVE'),('keys','KEYS'),('dj','DJ'),('arrange','ARRANGE'),('song','SONG')]
modes=''.join(f'<button class="hwb mode" data-page="{p}"><i class="led"></i>{l}</button>' for p,l in MODES)
start=f'''<section class="page" id="pgStart" data-page="start">
<header class="phead"><h1>Main</h1><p>Load a song. The tempo, key and every hit are found for you and the pads light up.</p></header>
<div class="drop" id="drop"><h2>Drop a song on the machine</h2><p>WAV, MP3, M4A, FLAC or OGG. Loading another song swaps everything over to it; each song keeps its own pads and patterns.</p>
<div class="acts2"><label for="f" class="loadbtn">Load a song</label><button id="demo" hidden>Load the demo beat</button>{fileinput}</div><div id="loadMsg" role="status" aria-live="polite"></div></div>
<div id="startStats" hidden><div class="stats"><div><b id="sBpm">—</b><span>BPM</span></div><div><b id="sSl">—</b><span>slices</span></div><div><b id="sBars">—</b><span>bars</span></div><div><b id="sKey">—</b><span>key</span></div><div><b id="sCam">—</b><span>Camelot</span></div></div></div>
<div class="next">
<a href="#brain" data-page="brain"><b>Make a beat from it</b><span>Pick a preset and Beat Brain writes a full song from your own sounds.</span></a>
<a href="#sounds" data-page="sounds"><b>Flip it on pads</b><span>Browse the slices, load the ones you like and play your chops.</span></a>
<a href="#dj" data-page="dj"><b>DJ it live</b><span>Hot cues, loops, rolls, echo and the filter.</span></a>
</div>
<div id="guide"></div>
</section>'''
knobs=''.join(f'<div class="knob" data-for="{i}" data-min="{a}" data-max="{b}" data-step="{st}" data-def="{d}"><div class="kcap"><i></i></div><span class="kl">{l}</span><span class="kv"></span></div>' for i,l,a,b,st,d in [('psBpm','TEMPO',40,240,.5,90),('psSw','SWING',0,100,1,0),('psFk','FILTER',-100,100,1,0),('djPump','PUMP',0,100,1,0)])
blank=''.join('<span></span>' for _ in range(16))
SPL=r'''</head><body class="splash-on">
<div id="bauSplash" class="play" role="img" aria-label="BAU ENT LLC, DJ/BEATZ MPC"><div class="glow"></div><div class="stage"><h1 class="mark" data-t="BAU"><span>BAU</span></h1><div class="row"><span class="rule l"></span><span class="name">ENT LLC</span><span class="rule r"></span></div><p class="prod">DJ/BEATZ MPC</p><p class="beta">BETA · IN TESTING</p></div></div>
<script>
(function(){var T0=performance.now(),MIN=3300,ready=false,ended=false,el=document.getElementById('bauSplash'),b=document.body,reduce=false;
 try{reduce=matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){}
 if(reduce){el.classList.add('static');MIN=1200}
 requestAnimationFrame(function(){T0=performance.now()});
 function measure(){var m=el.querySelector('.mark');if(m)el.style.setProperty('--mark-w',m.getBoundingClientRect().width+'px')}
 measure();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(measure);
 function go(){if(ended)return;ended=true;b.classList.add('splash-reveal');b.classList.remove('splash-on');el.classList.add('out');
  setTimeout(function(){if(el.parentNode)el.parentNode.removeChild(el);b.classList.remove('splash-reveal');try{document.dispatchEvent(new Event('bc16:splash-end'))}catch(e){}},1100)}
 function tryEnd(){if(!ready||ended)return;var w=MIN-(performance.now()-T0);if(w>0)setTimeout(go,w);else go()}
 window.BC16_splash={end:function(){ready=true;go()},appReady:function(){ready=true;tryEnd()}};
 setTimeout(function(){ready=true;go()},15000);
 el.addEventListener('pointerdown',function(){if(ready&&performance.now()-T0>1600)go()});
 addEventListener('keydown',function(){if(ready&&!ended)go()},true);
})();
</script>
'''
html=f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>DJ Beat Creator</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22%3E%3Crect width=%2216%22 height=%2216%22 rx=%223%22 fill=%22%23252629%22/%3E%3Crect x=%223%22 y=%223%22 width=%224%22 height=%224%22 rx=%221%22 fill=%22%23ffae1a%22/%3E%3Crect x=%229%22 y=%223%22 width=%224%22 height=%224%22 rx=%221%22 fill=%22%235ee0c8%22/%3E%3Crect x=%223%22 y=%229%22 width=%224%22 height=%224%22 rx=%221%22 fill=%22%23e2252f%22/%3E%3Crect x=%229%22 y=%229%22 width=%224%22 height=%224%22 rx=%221%22 fill=%22%23888%22/%3E%3C/svg%3E">
<meta name="description" content="A sampler, sequencer and DJ deck that runs in the browser.">
<style>html,body{{background:#09090a;margin:0}}</style>
<link rel="stylesheet" href="css/splash.css">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Martian+Mono:wdth,wght@75..112,400..700&display=swap" media="print" onload="this.media='all'"><noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Martian+Mono:wdth,wght@75..112,400..700&display=swap"></noscript>
<link rel="stylesheet" href="css/engine.css">
<link rel="stylesheet" href="css/app.css">
<link rel="stylesheet" href="css/os.css">
<link rel="stylesheet" href="css/machines.css">
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#09090a">
{SPL}
<div id="device">
 <header id="hwTop">
  <div class="logo"><b>DJ BEAT CREATOR</b><span>BC-16 · sampler · sequencer · DJ</span></div>
  <div id="oled"><b id="projName">NO SONG</b><span id="projMeta">insert a song</span></div>
  <div class="hwgrp" id="loadGrp"><span class="hwl">SONG</span><label for="f" class="hwb" id="hwLoad"><i class="led"></i>LOAD</label></div>
  <div class="hwgrp" id="masterGrp"><span class="hwl">MASTER</span><input type="range" id="hwMasterIn" min="0" max="120" value="100" hidden><div class="knob sm" data-label="MASTER" data-for="hwMasterIn" data-min="0" data-max="120" data-step="1" data-def="100"><div class="kcap"><i></i></div><span class="kv"></span></div></div>
  <div id="hwRecSlot" class="hwgrp"><span class="hwl">TAKE REC</span></div>
  <button id="menuBtn" class="hwb" aria-label="Modes"><i class="led"></i>MODE</button>
 </header>
 <section id="screenWrap"><div id="bezel"><div id="screen">
  <div id="scrHead"><div class="sh1"><span id="scrMode">MAIN</span><button id="scrProg" title="Switch what the pads play: your chops in order (CHOP) or your kits (KIT)">CHOP</button><span id="scrInfo"></span><span id="scrRec" hidden>● REC</span><span id="scrTake" hidden>● TAKE</span><span id="scrPos"></span></div><div id="st">Load a song to start.</div></div>
  <main id="scrBody">{start}{am}</main>
  <nav id="scrFoot" aria-label="Soft keys"></nav>
 </div></div></section>
 <section id="ctlL">
  <div class="hwrow hwrow2"><div class="hwgrp" id="modesGrp"><span class="hwl">MODE</span><div id="modes">{modes}</div></div>
   <div class="hwgrp" id="dataGrp"><span class="hwl">DATA</span><div id="dataBox"><button class="hwb sq" id="hwMinus" aria-label="Decrease"><i class="led"></i>−</button><div id="jog" role="slider" tabindex="0" aria-label="Data wheel"><div id="jogCap"><i></i></div></div><button class="hwb sq" id="hwPlus" aria-label="Increase"><i class="led"></i>+</button></div><span id="dataT">TEMPO</span></div></div>
  <div class="hwrow">
   <div class="hwgrp" id="trGrp"><span class="hwl">TRANSPORT</span><div id="transport"><button class="hwb" id="hwOvd"><i class="led"></i>OVERDUB</button><button class="hwb" id="hwPst"><i class="led"></i>PLAY START</button></div></div>
   <div class="hwgrp" id="seqGrp"><span class="hwl">SEQUENCE</span><div id="seqSlot"></div></div>
  </div>
 </section>
 <section id="ctlR">
  <div class="hwgrp" id="knobGrp"><span class="hwl">Q-LINK</span><div id="knobs">{knobs}</div></div>
  <div class="hwgrp" id="bankGrp"><span class="hwl">PAD BANK</span><div id="banksSlot"></div></div>
  <div id="custBar" hidden><span id="cbTxt" role="status"></span><div class="cbOps"><button type="button" data-op="copy">COPY</button><button type="button" data-op="replace">REPLACE</button><button type="button" data-op="swap">SWAP</button><button type="button" data-op="layer">LAYER</button><button type="button" data-op="clear">CLEAR</button><button type="button" id="cbAuto" class="on">AUTO-NEXT</button><button type="button" id="cbX">DONE</button></div></div><div id="padsSlot"><div id="padBlank">{blank}</div></div>
  <div class="hwgrp" id="fnGrp"><span class="hwl">PAD FUNCTION</span><div id="padFn"></div><div id="padFn2"><button class="hwb" id="hwShift"><i class="led"></i>SHIFT</button><button class="hwb" id="hwErase"><i class="led"></i>ERASE</button><button class="hwb" id="hwCopy"><i class="led"></i>COPY</button><button class="hwb" id="hwTC"><i class="led"></i>TC</button><button class="hwb" id="hwFull"><i class="led"></i>FULL LEVEL</button><button class="hwb" id="hwMute"><i class="led"></i>PAD MUTE</button><button class="hwb" id="hwCust" title="Put a sound from one pad on another. Tap CUSTOM, tap the source pad, tap the destination. Hold for sticky."><i class="led"></i>CUSTOM</button><button class="hwb" id="hwPack" title="Find a sound and put it on a pad"><i class="led"></i>PACKS</button><button class="hwb" id="hwPath" title="Step-by-step route from sounds to a finished song">SONG PATH</button><button class="hwb" id="hwWs" title="Full-screen workstation: meters, 16 pads, encoder">WORKSTATION</button><button class="hwb" id="hwKits" title="Your kit packs: add once, browse, load onto the MPC">KITS</button><button class="hwb" id="hwMix" title="MX-16 mixer: bus faders, EQ, limiter, meters">MIXER</button></div></div>
 </section>
</div>
<div id="scrim"></div>
<script async src="https://cdnjs.cloudflare.com/ajax/libs/lamejs/1.2.1/lame.min.js"></script>
<script src="js/demo-audio.js"></script>
<script src="js/engine.js"></script>
<script src="js/slicesmart.js"></script>
<script src="js/arrangement.js"></script>
<script src="js/studio.js"></script>
<script src="js/app.js"></script>
<script src="js/os.js"></script>
<script src="js/machines.js"></script>
<script src="js/updater.js"></script>
<script src="js/native.js"></script>
<script src="js/library.js"></script>
<script src="js/packbar.js"></script>
<script src="js/songws.js"></script>
<script src="js/keysplay.js"></script>
<script src="js/kitimport.js"></script>
<script src="js/smartchop.js"></script>
<script src="js/smartrender.js"></script>
<script src="js/instruments.js"></script>
<script src="js/harmony.js"></script>
<script src="js/texture.js"></script>
<script src="js/unpacker.js"></script>
<script src="js/kitlibrary.js"></script>
<script src="js/mixer.js"></script>
<script src="js/songpath.js"></script>
<script src="js/workstation.js"></script>
<script src="js/soundboard.js"></script>
<script src="js/build.js"></script>
<script src="js/splash.js"></script>
</body></html>
'''
open('/home/claude/dj-beat-creator-/index.html','w').write(html)
print('ok',len(html))
