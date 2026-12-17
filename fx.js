/* HB FX kit v2 (v2: real Kenney CC0 sounds + glowing sparkle particles from /assets/kenney, synth fallback) — shared "game feel" for every HB game. Free: no files, no libraries.
   Tag: <script src="/fx.js"></script>  (options: data-counter="#coins" data-sound="on|off" data-pos="tl|tr|bl|br" data-mount="#header" puts the 🔊 inside an element, data-tap=".stage" sparkles + pops on taps in the play area)
   Auto (no code needed): every button squashes and clicks; any button that spends from the data-counter
   (or any .buy/.big/[data-fx=buy] button when there is no counter) chimes + sparkles; the data-counter element pumps when its number goes up; a 🔊 toggle (saved per device).
   Calls for games (all safe to skip if fx.js is missing: use window.HBFX&&HBFX.x(...)):
     HBFX.sfx('tap'|'coin'|'buy'|'up'|'win'|'fail'|'whoosh'|'pop'|'boom')
     HBFX.burst(x,y,{n,colors,speed,size,shape:'star'|'dot'|'spark',up})   x,y = page px (clientX/Y)
     HBFX.coins(x,y,toEl,{n,color})   coins fly to a counter and pump it
     HBFX.text(x,y,'+12',{color,size})  floating outlined number
     HBFX.shake(el,px)  HBFX.punch(el)  HBFX.flash(color)  HBFX.confetti()  HBFX.ring(x,y,color)
     HBFX.at(el) -> {x,y} centre of an element
*/
(function(){
if(window.HBFX)return;
const me=document.currentScript||{dataset:{}},D=me.dataset||{};
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const KEY='hbfx-sound';
let soundOn=(localStorage.getItem(KEY)||D.sound||'on')!=='off';

/* ---------- particles: one fixed canvas above the page ---------- */
const cv=document.createElement('canvas');cv.setAttribute('aria-hidden','true');
cv.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483000';
const cx=cv.getContext('2d');let W=0,H=0,DPR=1,P=[],raf=0;
function size(){DPR=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=W*DPR;cv.height=H*DPR;cx.setTransform(DPR,0,0,DPR,0,0)}
function mount(){if(!cv.isConnected){document.body.appendChild(cv);size()}}
addEventListener('resize',size);
const TX={},TC={};const BASE='/assets/kenney/';
['sparkle','burst','twinkle','glow','ring'].forEach(n=>{const im=new Image();im.src=BASE+'particles/'+n+'.png';im.onload=()=>TX[n]=im});
function tint(n,col){const k=n+col;if(TC[k])return TC[k];const im=TX[n];if(!im)return null;const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.drawImage(im,0,0);g.globalCompositeOperation='source-atop';g.fillStyle=col;g.globalAlpha=.55;g.fillRect(0,0,64,64);g.globalAlpha=1;g.globalCompositeOperation='destination-over';return TC[k]=c}
function star(r){cx.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,q=i%2?r*.45:r;cx.lineTo(Math.cos(a)*q,Math.sin(a)*q)}cx.closePath();cx.fill()}
function coin(r,t){const s=Math.abs(Math.cos(t*9));cx.scale(Math.max(.25,s),1);cx.fillStyle='#b8860b';cx.beginPath();cx.arc(0,0,r,0,7);cx.fill();cx.fillStyle='#ffd23f';cx.beginPath();cx.arc(0,-r*.08,r*.86,0,7);cx.fill();cx.fillStyle='#fff6';cx.beginPath();cx.arc(-r*.3,-r*.35,r*.28,0,7);cx.fill()}
function loop(){
 cx.clearRect(0,0,W,H);const now=performance.now();
 P=P.filter(p=>{const t=(now-p.t0)/1000;if(t>p.life)return false;const k=t/p.life;
  if(p.kind==='coin'){const e=k<.35?0:Math.pow((k-.35)/.65,2);const sx=p.x+p.vx*Math.min(k,.35)*1.4,sy=p.y+p.vy*Math.min(k,.35)*1.4+60*Math.min(k,.35)*Math.min(k,.35)*4;
   const x=sx+(p.tx-sx)*e,y=sy+(p.ty-sy)*e;cx.save();cx.translate(x,y);coin(p.size,t+p.seed);cx.restore();
   if(k>.97&&!p.hit){p.hit=1;p.onhit&&p.onhit()}return true}
  if(p.kind==='ring'){cx.save();cx.globalAlpha=1-k;cx.strokeStyle=p.color;cx.lineWidth=4*(1-k)+1;cx.beginPath();cx.arc(p.x,p.y,p.size+k*p.speed,0,7);cx.stroke();cx.restore();return true}
  if(p.kind==='text'){const y=p.y-60*(1-Math.pow(1-k,3)),a=k<.7?1:1-(k-.7)/.3,s=k<.12?.6+k/.12*.55:1.15-Math.min(.15,(k-.12));
   cx.save();cx.globalAlpha=a;cx.translate(p.x,y);cx.scale(s,s);cx.font=`900 ${p.size}px "Baloo 2","Lilita One",system-ui,sans-serif`;cx.textAlign='center';cx.lineJoin='round';cx.lineWidth=5;cx.strokeStyle='#1a0d2b';cx.strokeText(p.txt,0,0);cx.fillStyle=p.color;cx.fillText(p.txt,0,0);cx.restore();return true}
  p.vy+=p.g*(1/60);p.vx*=.985;p.x+=p.vx/60;p.y+=p.vy/60;p.rot+=p.vr/60;
  cx.save();cx.globalAlpha=k<.7?1:1-(k-.7)/.3;cx.translate(p.x,p.y);cx.rotate(p.rot);cx.fillStyle=p.color;
  const r=p.size*(p.shrink?1-k*.7:1);
  const tx=p.shape==='star'?tint('sparkle',p.color):p.shape==='dot'?tint('glow',p.color):p.shape==='flash'?tint('burst',p.color):null;
  if(tx){cx.globalCompositeOperation='lighter';const d=r*(p.shape==='flash'?6:p.shape==='star'?4.2:3.2);cx.drawImage(tx,-d/2,-d/2,d,d)}
  else if(p.shape==='star')star(r);else if(p.shape==='spark'){cx.fillRect(-r*1.8,-r*.25,r*3.6,r*.5)}else if(p.shape==='rect'){cx.fillRect(-r,-r*.5,r*2,r)}else{cx.beginPath();cx.arc(0,0,r,0,7);cx.fill()}
  cx.restore();return true});
 if(P.length)raf=requestAnimationFrame(loop);else{raf=0;cx.clearRect(0,0,W,H)}
}
function go(){mount();if(!raf)raf=requestAnimationFrame(loop)}
const GOLD=['#ffd23f','#ffb703','#fff3b0','#ff9f1c'];
function burst(x,y,o={}){if(RM)return;const n=o.n||14,cols=o.colors||GOLD,sp=o.speed||260;
 if(n>=8)P.push({kind:'p',x,y,vx:0,vy:0,g:0,rot:Math.random()*6,vr:2,size:(o.size||5)*1.6,color:cols[0],shape:'flash',shrink:0,life:.32,t0:performance.now()});
 for(let i=0;i<n;i++){const a=(o.up?-Math.PI/2+(Math.random()-.5)*2.2:Math.random()*Math.PI*2),v=sp*(.45+Math.random()*.75);
  P.push({kind:'p',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-(o.up?60:0),g:o.g??520,rot:Math.random()*6,vr:(Math.random()-.5)*14,size:(o.size||5)*(.6+Math.random()*.8),color:cols[i%cols.length],shape:o.shape||(i%3?'dot':'star'),shrink:1,life:(o.life||.8)*(.7+Math.random()*.6),t0:performance.now()})}
 go()}
function ring(x,y,color='#fff',o={}){if(RM)return;P.push({kind:'ring',x,y,color,size:o.size||6,speed:o.speed||46,life:o.life||.45,t0:performance.now()});go()}
function text(x,y,txt,o={}){P.push({kind:'text',x,y,txt:String(txt),color:o.color||'#ffd23f',size:o.size||24,life:o.life||1,t0:performance.now()});go()}
function at(el){if(typeof el==='string')el=document.querySelector(el);if(!el)return{x:W/2,y:H/2};const r=el.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}}
function coins(x,y,toEl,o={}){const t=at(toEl||D.counter),n=Math.min(o.n||6,14);if(RM){punch(toEl||D.counter);return}
 for(let i=0;i<n;i++){const a=-Math.PI/2+(Math.random()-.5)*2.4,v=90+Math.random()*120;
  P.push({kind:'coin',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,tx:t.x+(Math.random()-.5)*10,ty:t.y,size:o.size||7,seed:Math.random()*3,life:.75+i*.06,t0:performance.now(),
   onhit:i===0||i===n-1?()=>{punch(toEl||D.counter);sfx('coin')}:null})}
 go()}

/* ---------- element juice ---------- */
function anim(el,frames,ms){if(!el||RM||!el.animate)return;el.animate(frames,{duration:ms,easing:'cubic-bezier(.2,.9,.3,1.3)'})}
function q(el){return typeof el==='string'?document.querySelector(el):el}
function punch(el){anim(q(el),[{transform:'scale(1)'},{transform:'scale(1.22)'},{transform:'scale(1)'}],260)}
function squash(el){anim(q(el),[{transform:'scale(1,1)'},{transform:'scale(1.08,.9)'},{transform:'scale(.96,1.04)'},{transform:'scale(1,1)'}],240)}
function shake(el,px=6){el=q(el)||document.body;if(RM||!el.animate)return;const f=[];for(let i=0;i<8;i++){const d=px*(1-i/8);f.push({transform:`translate(${(Math.random()-.5)*2*d}px,${(Math.random()-.5)*2*d}px)`})}f.push({transform:'none'});el.animate(f,{duration:360})}
function flash(color='#fff'){if(RM)return;const d=document.createElement('div');d.style.cssText=`position:fixed;inset:0;background:${color};pointer-events:none;z-index:2147482999;opacity:.55`;document.body.appendChild(d);d.animate([{opacity:.55},{opacity:0}],{duration:380}).onfinish=()=>d.remove()}
function confetti(){const c=['#ff5a3c','#ffc94a','#36c9a0','#4aa8ff','#c9a2ff','#ff7aa8'];for(let i=0;i<5;i++)setTimeout(()=>burst(W*(.15+.7*Math.random()),H*.3,{n:22,colors:c,shape:'rect',speed:380,g:420,life:1.6,size:6}),i*120);sfx('win')}

/* ---------- sound: tiny synth, no audio files ---------- */
let ac=null,master=null;
function audio(){if(!soundOn)return null;try{if(!ac){ac=new (window.AudioContext||window.webkitAudioContext)();master=ac.createGain();master.gain.value=.32;master.connect(ac.destination)}if(ac.state==='suspended')ac.resume();loadSmp();return ac}catch(e){return null}}
const SMP={},SN=['tap','pop','coin','buy','up','win','fail','boom'];let smpLoading=false;
function loadSmp(){if(smpLoading||!ac)return;smpLoading=true;SN.forEach(n=>fetch(BASE+'sfx/'+n+'.mp3').then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>new Promise((ok,no)=>ac.decodeAudioData(b,ok,no))).then(buf=>SMP[n]=buf).catch(()=>{}))}
const VOL={tap:.5,pop:.7,coin:.6,buy:.8,up:.7,win:.8,fail:.6,boom:1};
function playSmp(n,r){const b=SMP[n];if(!b)return false;const s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;s.playbackRate.value=r;g.gain.value=VOL[n]||.7;s.connect(g);g.connect(master);s.start();return true}
function tone(f,t0,dur,type='sine',vol=.5,f2){const a=ac,o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(f,t0);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t0+dur);g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(vol,t0+.008);g.gain.exponentialRampToValueAtTime(.001,t0+dur);o.connect(g);g.connect(master);o.start(t0);o.stop(t0+dur+.02)}
function noise(t0,dur,vol=.4,lp=1200){const a=ac,b=a.createBuffer(1,a.sampleRate*dur,a.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();f.type='lowpass';f.frequency.value=lp;g.gain.value=vol;s.buffer=b;s.connect(f);f.connect(g);g.connect(master);s.start(t0)}
let lastS={};
function sfx(name){const a=audio();if(!a)return;const now=a.currentTime;if(lastS[name]&&now-lastS[name]<.045)return;lastS[name]=now;const r=1+(Math.random()-.5)*.06;
 if(name!=='whoosh'&&playSmp(name,r)){if(name==='boom')noise(now,.5,.35,500);return}
 switch(name){
  case 'tap':tone(520*r,now,.06,'triangle',.25,380*r);break;
  case 'pop':tone(300*r,now,.08,'sine',.45,900*r);break;
  case 'coin':tone(988*r,now,.07,'square',.12);tone(1319*r,now+.06,.16,'square',.12);break;
  case 'buy':[523,659,784].forEach((f,i)=>tone(f*r,now+i*.055,.14,'triangle',.3));tone(1568*r,now+.17,.18,'sine',.18);break;
  case 'up':[392,523,659,784,1047].forEach((f,i)=>tone(f,now+i*.07,.2,'triangle',.28));break;
  case 'win':[523,659,784,1047].forEach((f,i)=>tone(f,now+i*.09,.28,'square',.12));tone(1047,now+.36,.5,'triangle',.3);break;
  case 'fail':tone(330,now,.18,'sawtooth',.14,220);tone(247,now+.16,.32,'sawtooth',.14,150);break;
  case 'whoosh':noise(now,.45,.35,900);tone(180,now,.45,'sine',.2,620);break;
  case 'boom':noise(now,.6,.7,500);tone(110,now,.5,'sine',.5,40);break;
 }}

/* ---------- sound toggle ---------- */
function toggle(){const b=document.createElement('button');b.type='button';b.id='hbfx-snd';b.dataset.fx='none';
 const pos=D.pos||'tr',v=pos[0]==='t'?'top:calc(env(safe-area-inset-top) + 6px)':'bottom:calc(env(safe-area-inset-bottom) + 6px)',h=pos[1]==='l'?'left:6px':'right:6px';
 b.style.cssText=`position:fixed;${v};${h};z-index:2147482998;width:42px;height:42px;border-radius:50%;border:4px solid transparent;background:#0007;background-clip:padding-box;color:#fff;font-size:16px;line-height:34px;padding:0;cursor:pointer;backdrop-filter:blur(4px)`;
 const paint=()=>{b.textContent=soundOn?'🔊':'🔇';b.setAttribute('aria-label',soundOn?'Sound on, tap to mute':'Sound off, tap for sound')};paint();
 b.addEventListener('click',()=>{soundOn=!soundOn;localStorage.setItem(KEY,soundOn?'on':'off');paint();if(soundOn)sfx('pop')});
 const host=D.mount&&document.querySelector(D.mount);if(host){b.style.position='static';b.style.flex='none';b.style.background='#0005';host.appendChild(b)}else document.body.appendChild(b)}

/* ---------- auto wiring ---------- */
function isBuy(b){return b.dataset.fx==='buy'||b.classList.contains('buy')||b.classList.contains('big')}
document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('button,[role=button]');if(!b||b.dataset.fx==='none'||b.disabled)return;audio();squash(b);sfx('tap')},true);
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(!b||b.dataset.fx==='none')return;
 const before=counterVal(),known=before!=null;if(!known&&!isBuy(b))return;setTimeout(()=>{const after=counterVal();if(!known||(after!=null&&after<before)){const p=at(b);sfx('buy');burst(p.x,p.y,{n:12,shape:'star',speed:220,up:1});ring(p.x,p.y,'#fff3b0')}},30)},true);
function parseNum(s){if(!s)return null;s=String(s).replace(/[,\s]/g,'');const m=s.match(/(-?\d+(?:\.\d+)?)([kKmMbBtT]|[a-z]{2})?/);if(!m)return null;const u={k:1e3,m:1e6,b:1e9,t:1e12}[(m[2]||'').toLowerCase()]||1;return parseFloat(m[1])*u}
function counterVal(){const el=D.counter&&document.querySelector(D.counter);return el?parseNum(el.textContent):null}
function watchCounter(){const el=D.counter&&document.querySelector(D.counter);if(!el)return;let last=parseNum(el.textContent),lastT=0;
 new MutationObserver(()=>{const v=parseNum(el.textContent);if(v!=null&&last!=null&&v>last*1.02+0.5&&performance.now()-lastT>400){lastT=performance.now();punch(el)}last=v}).observe(el,{childList:true,characterData:true,subtree:true})}
function tapFx(){if(!D.tap)return;document.addEventListener('pointerdown',e=>{const t=e.target.closest&&e.target.closest(D.tap);if(!t||e.target.closest('button'))return;audio();sfx('pop');burst(e.clientX,e.clientY,{n:7,speed:150,size:3.5,g:300})},true)}
function init(){mount();if(D.toggle!=='off')toggle();watchCounter();tapFx()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();

window.HBFX={sfx,burst,coins,text,shake,punch,squash,flash,confetti,ring,at,get sound(){return soundOn}};
})();
/* QA R1 2026-12-16: no text-select or long-press menu on game screens (text boxes still work); 🔊 has a 42px touch area. */
(function(){try{const st=document.createElement('style');st.textContent='html{touch-action:manipulation}body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}input,textarea,[contenteditable]{-webkit-user-select:text;user-select:text}';(document.head||document.documentElement).appendChild(st)}catch(e){}})();
