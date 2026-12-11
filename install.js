/* "Install app" button + phone-specific guide, shared by the hub and every game.
   Android/Chrome: one tap opens the real install prompt.
   iPhone: shows the Share -> Add to Home Screen steps with pictures. */
(function(){
  if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(function(){});
  var standalone=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone;
  if(standalone)return;
  var me=document.currentScript,label=me.getAttribute('data-name')||document.title.split(':')[0];
  var ua=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1),android=/Android/.test(ua);
  var iosOther=ios&&/CriOS|FxiOS|EdgiOS/.test(ua);
  var deferred=null;
  window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferred=e});
  window.addEventListener('appinstalled',function(){var b=document.getElementById('hb-inst');if(b)b.remove()});

  var css=document.createElement('style');
  css.textContent='.hbi-bar{display:flex;align-items:center;gap:8px;margin:0;padding:8px 12px;background:#f2c14e;color:#1a0d05;font:700 14px/1.2 system-ui,sans-serif;position:relative;z-index:20}'+
  '.hbi-bar button{border:0;background:#1a0d05;color:#f2c14e;font:700 14px system-ui,sans-serif;border-radius:16px;padding:7px 12px;min-height:0;cursor:pointer}'+
  '.hbi-bar .x{background:none;color:#1a0d05;padding:4px 6px;margin-left:auto;font-size:18px}'+
  '.hbi-big{display:block;width:100%;border:0;border-radius:14px;padding:16px;margin:0 0 16px;background:#f2c14e;color:#1a0d05;font:800 18px system-ui,sans-serif;cursor:pointer}'+
  '.hbi-wrap{position:fixed;inset:0;z-index:200;background:#000c;display:grid;place-items:center;padding:16px}'+
  '.hbi-card{background:#fff;color:#111;border-radius:18px;padding:18px;max-width:360px;width:100%;font:16px/1.4 system-ui,sans-serif;max-height:calc(100dvh - 32px);overflow-y:auto}'+
  '.hbi-card h2{margin:0 0 10px;font-size:21px}.hbi-step{display:flex;gap:12px;align-items:center;margin:12px 0}'+
  '.hbi-n{flex:none;width:28px;height:28px;border-radius:50%;background:#007aff;color:#fff;display:grid;place-items:center;font-weight:800}'+
  '.hbi-pic{flex:none;width:44px;height:44px;border-radius:10px;background:#f2f2f7;display:grid;place-items:center}'+
  '.hbi-card .ok{width:100%;margin-top:8px;padding:12px;border:0;border-radius:12px;background:#007aff;color:#fff;font:700 16px system-ui,sans-serif}'+
  '.hbi-note{font-size:13px;color:#666}';
  document.head.appendChild(css);

  var SHARE='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#007aff" stroke-width="2" stroke-linecap="round"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5v10h14V11h-1"/></svg>';
  var ADD='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#111" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
  var DOTS='<svg width="26" height="26" viewBox="0 0 24 24" fill="#111"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';
  var ICON='<img src="'+((document.querySelector('link[rel=apple-touch-icon]')||{}).href||'')+'" width="40" height="40" style="border-radius:9px">';
  function step(n,pic,txt){return '<div class="hbi-step"><div class="hbi-n">'+n+'</div><div class="hbi-pic">'+pic+'</div><div>'+txt+'</div></div>'}
  function guide(){
    var h='<h2>Install '+label+'</h2>';
    if(ios){h+=(iosOther?'<p class="hbi-note">Works best in <b>Safari</b>. In Chrome, the Share button is at the top right.</p>':'')+
      step(1,SHARE,'Tap the <b>Share</b> button at the bottom of Safari (square with an arrow).')+
      step(2,ADD,'Scroll down and tap <b>Add to Home Screen</b>.')+
      step(3,ICON,'Tap <b>Add</b>. The icon appears on your home screen. Tap it to play full screen.');}
    else if(android){h+=step(1,DOTS,'Tap the <b>⋮ menu</b> at the top right of Chrome.')+
      step(2,ADD,'Tap <b>Install app</b> or <b>Add to Home screen</b>.')+
      step(3,ICON,'Tap <b>Install</b>. Open it from your home screen or app drawer.');}
    else h+=step(1,ADD,'In Chrome or Edge, click the <b>install icon</b> at the right end of the address bar, then <b>Install</b>.')+
      '<p class="hbi-note">On a phone, open this page there to install it.</p>';
    h+='<p class="hbi-note">Your progress stays on this phone. Updates arrive on their own.</p><button class="ok">Got it</button>';
    var w=document.createElement('div');w.className='hbi-wrap';w.innerHTML='<div class="hbi-card" role="dialog">'+h+'</div>';
    w.querySelector('.ok').onclick=function(){w.remove()};w.onclick=function(e){if(e.target===w)w.remove()};
    document.body.appendChild(w);
  }
  function go(){if(deferred){deferred.prompt();deferred.userChoice.then(function(){deferred=null})}else guide()}
  window.hbInstall=go;

  var slot=document.querySelector('[data-install-slot]');
  if(slot){var b=document.createElement('button');b.className='hbi-big';b.id='hb-inst';b.textContent='📲 Install '+label+' on this phone';b.onclick=go;slot.appendChild(b);return}
  var KEY='hbi-hide:'+location.pathname;
  try{if(+localStorage.getItem(KEY)>Date.now())return}catch(e){}
  var bar=document.createElement('div');bar.className='hbi-bar';bar.id='hb-inst';
  bar.innerHTML='<span>📲 Play it like an app</span><button type="button">Install</button><button type="button" class="x" aria-label="Hide">×</button>';
  bar.children[1].onclick=go;
  bar.children[2].onclick=function(){bar.remove();try{localStorage.setItem(KEY,Date.now()+3*864e5)}catch(e){}};
  document.body.insertBefore(bar,document.body.firstChild);
})();
