/* HB Games shared full screen.
   Add to any game: <script src="/fullscreen.js"></script>
   - Android browser: goes full screen (browser bars hidden) on the first tap, locks portrait.
   - Small corner button turns it off/on; the choice is remembered on the device.
   - Installed home-screen app: the manifest's "fullscreen" display already hides the bars.
   - iPhone Safari can't hide its bars for web pages; /install.js shows Add to Home Screen instead. */
(function(){
  var d=document,el=d.documentElement,KEY='hb-fs';
  var canFs=!!(el.requestFullscreen||el.webkitRequestFullscreen);
  var installed=matchMedia('(display-mode: fullscreen)').matches||matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  var touch=matchMedia('(pointer: coarse)').matches;
  // keep content clear of the notch / status bar when it draws over the page
  var vp=d.querySelector('meta[name=viewport]');
  if(vp&&vp.content.indexOf('viewport-fit')<0)vp.content+=',viewport-fit=cover';
  var st=d.createElement('style');
  st.textContent='body{border-top:env(safe-area-inset-top) solid transparent;border-bottom:env(safe-area-inset-bottom) solid transparent}'+
   '.hb-fs{position:fixed;left:10px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:9998;width:38px;height:38px;border-radius:50%;border:0;background:#0009;color:#fff;font:700 18px system-ui;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer}';
  d.head.appendChild(st);
  if(installed||!canFs||!touch)return;
  function isFs(){return !!(d.fullscreenElement||d.webkitFullscreenElement)}
  function want(){try{return localStorage.getItem(KEY)!=='off'}catch(e){return true}}
  function setWant(v){try{localStorage.setItem(KEY,v?'on':'off')}catch(e){}}
  function enter(){
    if(isFs())return;
    var p=el.requestFullscreen?el.requestFullscreen({navigationUI:'hide'}):el.webkitRequestFullscreen();
    if(p&&p.then)p.then(function(){try{screen.orientation.lock('portrait').catch(function(){})}catch(e){}}).catch(function(){});
  }
  function exit(){if(!isFs())return;(d.exitFullscreen||d.webkitExitFullscreen).call(d)}
  var b=d.createElement('button');b.className='hb-fs';b.setAttribute('aria-label','Full screen');
  function paint(){b.textContent=isFs()?'✕':'⛶';b.title=isFs()?'Leave full screen':'Full screen'}
  b.addEventListener('click',function(e){e.stopPropagation();if(isFs()){setWant(false);exit()}else{setWant(true);enter()}});
  d.addEventListener('fullscreenchange',paint);d.addEventListener('webkitfullscreenchange',paint);
  // first tap anywhere in the game goes full screen (browsers only allow it on a tap)
  d.addEventListener('pointerup',function(e){if(e.target===b||!want())return;var a=e.target.closest&&e.target.closest('a[href]');if(a)return;enter()},true);
  function add(){d.body.appendChild(b);paint()}
  if(d.body)add();else d.addEventListener('DOMContentLoaded',add);
})();
