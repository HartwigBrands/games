/* Boost meter: the shared rewarded-ad boost for HB idle games.
   Include:  <script src="/adboost.js" data-key="SAVE_KEY" data-mount="ELEMENT_ID or CSS selector" data-icon="⚡"></script>
   - One ⚡ button inside the mount element. Tap = watch one ad (simulated for now) = 2x earnings for 5 minutes.
   - Taps stack up to 60 minutes. The timer counts real time, shown on the button.
   - Games multiply their income by ADB.mult() (2 while the boost runs, else 1).
   Player-friendly: always optional, never forced, never interrupts play. */
(function(){
  if(window.ADB)return;
  var me=document.currentScript,KEY='adb:'+((me&&me.getAttribute('data-key'))||location.pathname),MOUNT=me&&me.getAttribute('data-mount'),ICON=(me&&me.getAttribute('data-icon'))||'⚡';
  var STEP=5*60*1000,CAP=60*60*1000,MULT=2;
  function end(){var v=+localStorage.getItem(KEY)||0;return v}
  function left(){return Math.max(0,end()-Date.now())}
  function mult(){return left()>0?MULT:1}
  function add(){var e=Math.max(Date.now(),end());e=Math.min(Date.now()+CAP,e+STEP);try{localStorage.setItem(KEY,String(e))}catch(x){}draw()}
  var css=document.createElement('style');
  css.textContent='.adb{display:flex;align-items:center;gap:10px;margin:8px 0 0;padding:8px 10px;border-radius:14px;background:#0004;border:1px solid #ffffff22;font:700 14px system-ui,sans-serif;color:#fff}'+
  '.adb button{min-height:44px;border:0;border-radius:12px;padding:0 14px;font:800 15px system-ui,sans-serif;background:#7df0a0;color:#06281a;cursor:pointer;white-space:nowrap}'+
  '.adb button:disabled{background:#ffffff22;color:#ffffff88}.adb .t{flex:1;line-height:1.25}.adb .t small{display:block;font-weight:500;opacity:.75}'+
  '.adb .m{height:6px;border-radius:3px;background:#ffffff22;overflow:hidden;margin-top:4px}.adb .m i{display:block;height:100%;background:#7df0a0}'+
  '.adb.on{border-color:#7df0a0;box-shadow:0 0 12px #7df0a055}'+
  '.adb-ad{position:fixed;inset:0;z-index:200;background:#000c;display:grid;place-items:center;font:800 20px system-ui,sans-serif;color:#fff;text-align:center}'+
  '.adb-ad div{background:repeating-linear-gradient(45deg,#333 0 10px,#2a2a2a 10px 20px);border-radius:16px;padding:40px 30px}';
  document.head.appendChild(css);
  var box,btn,txt,bar;
  function mm(ms){var s=Math.ceil(ms/1000),m=Math.floor(s/60);return m+':'+String(s%60).padStart(2,'0')}
  function draw(){if(!box)return;var l=left(),full=l>CAP-STEP+1000;
    box.classList.toggle('on',l>0);
    txt.innerHTML=l>0?ICON+' 2x earnings <b>'+mm(l)+'</b><small>'+(full?'Boost is full (1 hour max)':'Watch another for +5 min')+'</small>':ICON+' 2x earnings for 5 min<small>Watch a short ad. Stacks up to 1 hour.</small>';
    bar.style.width=(l/CAP*100)+'%';btn.disabled=full;btn.textContent=l>0?'+5 min':'Watch ad'}
  function watch(){if(btn.disabled)return;var o=document.createElement('div');o.className='adb-ad';o.innerHTML='<div>Ad plays here<br><span id="adb-n">3</span></div>';document.body.appendChild(o);
    var n=3,iv=setInterval(function(){n--;var s=document.getElementById('adb-n');if(s)s.textContent=n;if(n<=0){clearInterval(iv);o.remove();add();if(window.HBtrack)HBtrack.bump('ad')}},1000)}
  function mount(){var m=MOUNT&&(document.getElementById(MOUNT)||document.querySelector(MOUNT));if(!m)return;
    box=document.createElement('div');box.className='adb';
    box.innerHTML='<div style="flex:1"><div class="t"></div><div class="m"><i></i></div></div><button type="button"></button>';
    txt=box.querySelector('.t');bar=box.querySelector('.m i');btn=box.querySelector('button');
    btn.onclick=watch;m.after(box);draw();setInterval(draw,1000)}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
  window.ADB={mult:mult,left:left,add:add};
})();
