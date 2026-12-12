/* Shared full-screen shell for HB games.
   Include with: <script src="/fullscreen.js" data-orient="portrait"></script>
   - Android / desktop browsers: the first tap goes full screen (browser bars hidden) and locks
     portrait where the phone allows it. A small ⛶ button in the corner toggles it.
   - iPhone Safari can't hide its bars for a web page; installing to the Home Screen does,
     so iPhone players get a one-time tip pointing to Share > Add to Home Screen.
   - Installed (home-screen) apps are already full screen, so nothing is shown there.
   - Android shows its own "To exit full screen, drag from the top..." message every time a web
     page enters full screen. Sites can't hide it, so we enter as few times as possible:
     at most once per page open, never again after the phone drops out of full screen
     (back swipe, app switch, lock), and never inside an installed app (display "fullscreen"),
     which is already full screen with no message. Android players get one small tip to install.
   - If the phone is turned sideways, a "Turn your phone upright" screen covers the game. */
(function(){
  var me=document.currentScript,orient=(me&&me.getAttribute('data-orient'))||'portrait';
  var d=document,el=d.documentElement,ua=navigator.userAgent;
  function mq(q){try{return matchMedia(q).matches}catch(e){return false}}
  // checked at load, before any full screen request, so it means "opened from the home-screen icon"
  var standalone=mq('(display-mode: standalone)')||(mq('(display-mode: fullscreen)')&&!d.fullscreenElement&&!d.webkitFullscreenElement)||navigator.standalone;
  var ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
  var touch=navigator.maxTouchPoints>0||'ontouchstart' in window;
  var canFS=!!(el.requestFullscreen||el.webkitRequestFullscreen);
  var KEY='hb-fs-off';

  var css=d.createElement('style');
  css.textContent=
   'html,body{overscroll-behavior:none}'+
   '.hbfs-btn{position:fixed;left:10px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:9998;width:40px;height:40px;border-radius:12px;border:1px solid #ffffff40;background:#000a;color:#fff;font:20px/1 system-ui;display:none;align-items:center;justify-content:center;padding:0}'+
   '.hbfs-tip{position:fixed;left:50%;bottom:calc(64px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9998;background:#111e;color:#fff;font:600 14px/1.35 system-ui,sans-serif;padding:10px 34px 10px 14px;border-radius:14px;max-width:92vw;width:max-content;box-shadow:0 4px 14px #0008}'+
   '.hbfs-tip.top{bottom:auto;top:calc(12px + env(safe-area-inset-top))}.hbfs-tip .go{position:static;margin-left:8px;background:#f2c14e;color:#1a0d05;border-radius:12px;font:700 13px system-ui;padding:5px 10px}'+
   '.hbfs-tip b{color:#f2c14e}.hbfs-tip button{position:absolute;right:6px;top:6px;border:0;background:none;color:#fff;font-size:18px;padding:2px 6px}'+
   '.hbfs-rot{position:fixed;inset:0;z-index:10000;background:#111;color:#fff;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;font:700 18px system-ui,sans-serif;text-align:center;padding:20px}'+
   '.hbfs-rot span{font-size:54px;display:inline-block;animation:hbfsR 1.6s ease-in-out infinite}'+
   '@keyframes hbfsR{0%,30%{transform:rotate(90deg)}60%,100%{transform:rotate(0)}}'+
   (orient==='portrait'?'@media (orientation:landscape) and (max-height:500px) and (pointer:coarse){.hbfs-rot{display:flex}}':'');
  d.head.appendChild(css);

  function ready(fn){if(d.body)fn();else d.addEventListener('DOMContentLoaded',fn)}
  ready(function(){
    var rot=d.createElement('div');rot.className='hbfs-rot';rot.innerHTML='<span>📱</span>Turn your phone upright to play';d.body.appendChild(rot);
    if(standalone||!touch)return;

    if(ios&&!canFS){ // iPhone Safari: only Add to Home Screen gives full screen
      var seen;try{seen=localStorage.getItem('hb-fs-tip-'+location.pathname)}catch(e){}
      if(seen)return;
      setTimeout(function(){
        var t=d.createElement('div');t.className='hbfs-tip';
        t.innerHTML='Full screen on iPhone: tap <b>Share</b> then <b>Add to Home Screen</b>, and open the game from its icon.<button aria-label="Close">×</button>';
        t.querySelector('button').onclick=function(){t.remove()};d.body.appendChild(t);
        try{localStorage.setItem('hb-fs-tip-'+location.pathname,'1')}catch(e){}
        setTimeout(function(){if(t.parentNode)t.remove()},12000);
      },4000);
      return;
    }
    if(!canFS)return;

    var btn=d.createElement('button');btn.className='hbfs-btn';btn.setAttribute('aria-label','Full screen');d.body.appendChild(btn);
    function isFS(){return !!(d.fullscreenElement||d.webkitFullscreenElement)}
    function enter(){
      var p=el.requestFullscreen?el.requestFullscreen({navigationUI:'hide'}):el.webkitRequestFullscreen();
      if(p&&p.then)p.then(lock).catch(function(){});else lock();
    }
    function lock(){try{if(orient&&screen.orientation&&screen.orientation.lock)screen.orientation.lock(orient).catch(function(){})}catch(e){}}
    function exit(){try{(d.exitFullscreen||d.webkitExitFullscreen).call(d)}catch(e){}}
    function off(){try{return localStorage.getItem(KEY)==='1'}catch(e){return false}}
    function setOff(v){try{localStorage.setItem(KEY,v?'1':'0')}catch(e){}}
    function sync(){btn.style.display='flex';btn.innerHTML=isFS()?'<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M8 3v5H3M17 8h-5V3M12 17v-5h5M3 12h5v5"/></svg>':'<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M3 8V3h5M12 3h5v5M17 12v5h-5M8 17H3v-5"/></svg>';btn.title=isFS()?'Leave full screen':'Full screen';
      setTimeout(function(){window.dispatchEvent(new Event('resize'))},250)}
    btn.onclick=function(e){e.stopPropagation();if(isFS()){setOff(true);exit()}else{setOff(false);enter()}};
    // the first tap anywhere goes full screen once per page open, unless the player turned it off with the button.
    // After that only the corner button re-enters, so Android's exit message doesn't keep coming back.
    var tried=false;
    function first(e){if(tried||e.target===btn||isFS()||off())return;tried=true;d.removeEventListener('pointerup',first,true);enter();nudge()}
    d.addEventListener('pointerup',first,true);
    // one small tip (every 3 days per game): the installed app is full screen with no message
    function nudge(){
      if(!/Android/.test(ua))return;
      var k='hb-fs-inst-'+location.pathname,t0;try{t0=+localStorage.getItem(k)||0}catch(e){t0=0}
      if(Date.now()-t0<3*864e5)return;
      setTimeout(function(){
        if(!window.hbInstall||d.querySelector('.hbfs-tip'))return;
        try{localStorage.setItem(k,String(Date.now()))}catch(e){}
        var t=d.createElement('div');t.className='hbfs-tip top';
        t.innerHTML='📲 Install it: full screen, no pop-up message<button class="go">Install</button><button aria-label="Close">×</button>';
        var b=t.querySelectorAll('button');b[0].onclick=function(e){e.stopPropagation();t.remove();window.hbInstall()};b[1].onclick=function(e){e.stopPropagation();t.remove()};
        d.body.appendChild(t);setTimeout(function(){if(t.parentNode)t.remove()},10000);
      },6000);
    }
    d.addEventListener('fullscreenchange',sync);d.addEventListener('webkitfullscreenchange',sync);
    sync();
  });
})();
