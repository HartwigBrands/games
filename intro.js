/* HB Intro v1: studio sting + game title card that covers loading. Free, no files.
   Tag (in <head>, right after <title>, NOT defer):
     <script src="/intro.js" data-title="Scrap Rocket" data-sub="Road to Mars" data-color="#ff8a3d" data-tips="Tip one|Tip two"></script>
   Options: data-style="spark|neon|slam" (default spark), data-icon="/scrap-rocket/icon-192.png".
   Rules: full sting once per day per game, quick title card otherwise; tap anywhere skips; never waits on
   anything but the page's own load (max 6s); respects reduced motion and the 🔊 setting (localStorage hbfx-sound).
   Preview any style with ?intro=spark|neon|slam (always full). Turn off with ?intro=off. */
(function(){
if(window.HBIntro)return;
var me=document.currentScript||{dataset:{}},D=me.dataset||{};
var q=(location.search.match(/[?&]intro=(\w+)/)||[])[1];
if(q==='off'){window.HBIntro={done:true};return}
var standalone=matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches||navigator.standalone;
var RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
var style=q&&q!=='off'?q:(D.style||'spark');
var key='hbintro-'+location.pathname.split('/')[1],today=new Date().toDateString();
var full=!!q;try{if(!full&&localStorage.getItem(key)!==today){full=true;localStorage.setItem(key,today)}}catch(e){full=true}
var col=D.color||'#ffc94a',title=D.title||document.title,sub=D.sub||'';
var tips=(D.tips||'').split('|').filter(Boolean),tip=tips.length?tips[Math.floor(Math.random()*tips.length)]:'';
var t0=performance.now(),loaded=document.readyState==='complete',gone=false;
var STING=RM?600:(style==="neon"?2100:2300),TITLE_MIN=full?1100:650,MAX=6000;

var css='#hbi{position:fixed;inset:0;z-index:2147483600;background:radial-gradient(120% 90% at 50% 40%,#2a1a12 0%,#120b08 55%,#070504 100%);color:#fff;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;display:flex;align-items:center;justify-content:center;overflow:hidden;transition:opacity .35s;-webkit-user-select:none;user-select:none;touch-action:manipulation}'
+'#hbi.out{opacity:0}#hbi canvas{position:absolute;inset:0;width:100%;height:100%}'
+'#hbi .st,#hbi .tc{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px}'
+'#hbi .mono{width:min(38vw,170px);height:min(38vw,170px);border-radius:28%;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:min(17vw,78px);letter-spacing:-.04em;color:#2a1608;background:linear-gradient(160deg,#ffe28a,#ffb43a 55%,#e07a1c);box-shadow:0 0 0 5px #3a1d08,0 0 40px #ffb43a88,inset 0 -8px 0 #0002,inset 0 6px 0 #fff6}'
+'#hbi .wm{margin-top:22px;font-weight:900;font-size:min(9vw,40px);letter-spacing:.18em;padding-left:.18em}'
+'#hbi .tag{margin-top:8px;font-size:min(3.8vw,15px);letter-spacing:.32em;text-transform:uppercase;opacity:.75;padding-left:.32em}'
+'#hbi .tc{opacity:0}#hbi.title .st{opacity:0;transition:opacity .3s}#hbi.title .tc{opacity:1;transition:opacity .35s}'
+'#hbi .gi{width:96px;height:96px;border-radius:24px;box-shadow:0 8px 30px #0008;margin-bottom:16px}'
+'#hbi .gt{font-weight:900;font-size:min(10vw,48px);line-height:1.05;text-shadow:0 3px 0 #0007,0 0 24px var(--c)}'
+'#hbi .gs{margin-top:6px;font-weight:700;font-size:min(4.6vw,20px);color:var(--c);letter-spacing:.06em}'
+'#hbi .bar{margin-top:28px;width:min(64vw,280px);height:12px;border-radius:99px;background:#ffffff1c;box-shadow:inset 0 2px 4px #0008;overflow:hidden}'
+'#hbi .bar i{display:block;height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,var(--c),#fff);transition:width .25s}'
+'#hbi .tip{margin-top:16px;max-width:300px;font-size:14px;opacity:.8;line-height:1.35}'
+'#hbi .by{position:absolute;bottom:max(18px,env(safe-area-inset-bottom));left:0;right:0;text-align:center;font-size:11px;letter-spacing:.28em;opacity:.55}'
+'#hbi .skip{position:absolute;top:max(14px,env(safe-area-inset-top));right:16px;font-size:12px;opacity:.5;letter-spacing:.1em}'
/* spark: ember streak lands, monogram ignites */
+'#hbi.spark .mono{animation:hbiIgn .9s .55s both cubic-bezier(.2,1.4,.4,1)}#hbi.spark .wm{animation:hbiUp .5s 1s both}#hbi.spark .tag{animation:hbiUp .5s 1.2s both}'
+'@keyframes hbiIgn{0%{transform:scale(.2) rotate(-25deg);opacity:0;filter:brightness(3)}60%{opacity:1;filter:brightness(1.8)}100%{transform:none;opacity:1;filter:none}}'
+'@keyframes hbiUp{from{transform:translateY(14px);opacity:0}to{transform:none;opacity:1}}'
/* neon: tube letters flicker on */
+'#hbi.neon .mono{background:none;color:transparent;-webkit-text-stroke:3px #ffd36a;box-shadow:0 0 0 4px #ffd36a,0 0 24px #ffb43a,inset 0 0 24px #ffb43a;text-shadow:0 0 18px #ffb43a;animation:hbiFl 1.1s .2s both}'
+'#hbi.neon .wm{color:#fff;text-shadow:0 0 8px #fff,0 0 22px #ff5ac8,0 0 40px #ff5ac8;animation:hbiFl 1s .7s both}#hbi.neon .tag{animation:hbiUp .5s 1.25s both}'
+'@keyframes hbiFl{0%,8%,14%,30%,36%{opacity:0}10%,12%,32%,34%,40%,100%{opacity:1}}'
/* slam: monogram drops in, shake, ring */
+'#hbi.slam .mono{animation:hbiSl .55s .25s both cubic-bezier(.5,0,.75,0)}#hbi.slam .wm{animation:hbiUp .45s .85s both}#hbi.slam .tag{animation:hbiUp .45s 1.05s both}'
+'#hbi.slam .st{animation:hbiSh .4s .8s both}'
+'@keyframes hbiSl{0%{transform:scale(4);opacity:0}100%{transform:none;opacity:1}}'
+'@keyframes hbiSh{0%,100%{transform:none}20%{transform:translate(-8px,5px)}40%{transform:translate(7px,-6px)}60%{transform:translate(-5px,3px)}80%{transform:translate(3px,-2px)}}'
+'@media (prefers-reduced-motion:reduce){#hbi *{animation:none!important}}';

var el=document.createElement('div');el.id='hbi';el.className=style;el.setAttribute('aria-label','Loading '+title);el.style.setProperty('--c',col);
var icon=D.icon?'<img class="gi" alt="" src="'+D.icon+'">':'';
el.innerHTML='<canvas></canvas>'
 +(full?'<div class="st"><div class="mono">HB</div><div class="wm">HB GAMES</div><div class="tag">a Hartwig Brands studio</div></div>':'')
 +'<div class="tc">'+icon+'<div class="gt"></div>'+(sub?'<div class="gs"></div>':'')+'<div class="bar"><i></i></div>'+(tip?'<div class="tip"></div>':'')+'</div>'
 +'<div class="by">HB GAMES · HARTWIG BRANDS</div><div class="skip">TAP TO SKIP</div>';
el.querySelector('.gt').textContent=title;if(sub)el.querySelector('.gs').textContent=sub;if(tip)el.querySelector('.tip').textContent='💡 '+tip;
var st=document.createElement('style');st.textContent=css;
(document.head||document.documentElement).appendChild(st);document.documentElement.appendChild(el);
var html=document.documentElement,prevOv=html.style.overflow;html.style.overflow='hidden';

/* particles */
var cv=el.querySelector('canvas'),g=cv.getContext('2d'),P=[],W=0,H=0,dpr=Math.min(2,devicePixelRatio||1),raf=0;
function size(){W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;g.setTransform(dpr,0,0,dpr,0,0)}size();addEventListener('resize',size);
function burst(x,y,n,sp,cols){for(var i=0;i<n;i++){var a=Math.random()*6.283,v=sp*(.3+Math.random()*.7);P.push({x:x,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:.7+Math.random()*.7,t:0,s:1.5+Math.random()*3,c:cols[i%cols.length]})}}
var streak=null;
function frame(ts){var dt=1/60;g.clearRect(0,0,W,H);g.globalCompositeOperation='lighter';
 if(streak){streak.t+=dt;var k=Math.min(1,streak.t/.5),e=1-Math.pow(1-k,3),x=-40+(W/2+40)*e,y=H*.75-(H*.75-streak.y)*e;
  for(var j=0;j<3;j++)P.push({x:x,y:y,vx:(Math.random()-.5)*60-120,vy:(Math.random()-.5)*60,l:.35,t:0,s:2+Math.random()*2,c:'#ffb43a'});
  g.fillStyle='#fff6d0';g.beginPath();g.arc(x,y,5,0,7);g.fill();if(k>=1){burst(x,y,90,420,['#ffe28a','#ffb43a','#ff7a2a','#fff']);streak=null}}
 for(var i=P.length-1;i>=0;i--){var p=P[i];p.t+=dt;if(p.t>p.l){P.splice(i,1);continue}p.vx*=.97;p.vy=p.vy*.97+30*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
  var a=1-p.t/p.l;g.globalAlpha=a;g.fillStyle=p.c;g.beginPath();g.arc(p.x,p.y,p.s*(.5+a),0,7);g.fill()}
 g.globalAlpha=1;g.globalCompositeOperation='source-over';
 if(!gone)raf=requestAnimationFrame(frame)}
if(!RM){raf=requestAnimationFrame(frame);
 var cy=function(){var m=el.querySelector('.mono');if(!m)return H*.42;var r=m.getBoundingClientRect();return r.top+r.height/2};
 if(full&&style==='spark')streak={t:0,y:cy()};
 if(full&&style==='slam')setTimeout(function(){burst(W/2,cy(),70,520,['#ffe28a','#ffc94a','#fff'])},800);
 if(full&&style==='neon')setTimeout(function(){burst(W/2,cy(),30,200,['#ff5ac8','#ffd36a'])},900);
}

/* sound: only plays if the browser allows audio before a tap (installed apps often do) */
var sOn=false;try{sOn=(localStorage.getItem('hbfx-sound')||'on')!=='off'}catch(e){}
var AC=null;function tone(f,d,type,vol,when){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state!=='running')return;var o=AC.createOscillator(),gg=AC.createGain(),t=AC.currentTime+(when||0);o.type=type||'sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*1.5,t+d);gg.gain.setValueAtTime(vol||.12,t);gg.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(gg).connect(AC.destination);o.start(t);o.stop(t+d)}catch(e){}}
function chime(){if(!sOn)return;tone(660,.25,'triangle',.1);tone(990,.35,'triangle',.08,.08);tone(1320,.5,'sine',.06,.16)}
if(full&&sOn)setTimeout(chime,style==='spark'?550:style==='slam'?800:700);

/* timeline */
var bar=el.querySelector('.bar i');
function prog(){if(gone)return;var t=performance.now()-t0,need=(full?STING:0)+TITLE_MIN,p=loaded?Math.min(1,t/need):Math.min(.85,t/(need+1500));bar.style.width=(p*100)+'%';
 if(full&&t>STING&&!el.classList.contains('title'))el.classList.add('title');
 if((loaded&&t>=need)||t>MAX)return finish();setTimeout(prog,60)}
if(!full)el.classList.add('title');
addEventListener('load',function(){loaded=true});
function finish(){if(gone)return;gone=true;bar.style.width='100%';el.classList.add('out');html.style.overflow=prevOv;
 setTimeout(function(){cancelAnimationFrame(raf);el.remove();st.remove();window.HBIntro.done=true;try{dispatchEvent(new Event('hbintro-done'))}catch(e){}},380)}
el.addEventListener('click',function(e){e.preventDefault();e.stopPropagation()});el.addEventListener('pointerdown',function(e){e.preventDefault();e.stopPropagation();if(sOn){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();AC.resume&&AC.resume()}catch(_){} }finish()},{passive:false});
window.HBIntro={done:false,skip:finish,full:full,style:style};
setTimeout(prog,30);
})();
