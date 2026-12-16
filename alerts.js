/* HB alerts: real push notifications + red badge counters, free (Web Push + our Google Sheet collector).
   Any page: <script src="/alerts.js"></script>, then
     HBalerts.mount(el, {topics:['f:<folder>','news:builder'], label:'🔔 Turn on alerts', sub:'Get a ding when your game is ready', cls:'btn', onText:'🔔 We\'ll ping you ✓'})
     HBalerts.add(['news:scrap-rocket'])  // adds topics if alerts are already on (no prompt)
   Topics: f:<player folder> (Game Builder: version ready, friend joined, hub), news (everything new),
   news:<game folder> (that game's new versions), news:builder, news:players (new hub games), admin (Gary/Erik).
   The sender is .github/workflows/push-alerts.yml. The service worker (/sw.js) shows the alert and the badge.
   Android: works in Chrome and installed apps. iPhone: only in the Home Screen app (iOS 16.4+), after a tap. */
(function(){
  if(window.HBalerts)return;
  var KEY='BOSgqN_dzF7B4seCzsQrAPiytEa9wvaza4q3FhuJBvP1SYVQ7cCqHQ1MS8kGLD84yYS4aR98G6Z3-k-TUUDapdE'; // VAPID public key
  var COL='https://script.google.com/macros/s/AKfycbxsiTSM1IgCLcqzo4pVlKYNQQCeCy4KhI3GWFUHaASggJOnXzRgQmq61OKS0-H4ctNq/exec';
  var LS='hb-alerts',mounts=[];
  var ua=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
  var standalone=(window.matchMedia&&(matchMedia('(display-mode: standalone)').matches||(matchMedia('(display-mode: fullscreen)').matches&&!document.fullscreenElement)))||navigator.standalone===true;
  var DEV=/Android/i.test(ua)?'Android':/iPhone|iPod/i.test(ua)?'iPhone':/iPad/i.test(ua)||ios?'iPad':/Mobi/i.test(ua)?'Other phone':'Computer';
  function st(){try{return JSON.parse(localStorage.getItem(LS))||{}}catch(e){return{}}}
  function save(s){try{localStorage.setItem(LS,JSON.stringify(s))}catch(e){}}
  function col(){return (window.HBcollect&&HBcollect.url)||COL}
  function can(){return 'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window}
  function state(){
    if(ios&&!standalone)return 'install';
    if(!can())return 'no';
    if(Notification.permission==='denied')return 'blocked';
    var s=st();return s.on&&Notification.permission==='granted'?'on':'off';
  }
  function b64(s){s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';var r=atob(s),a=new Uint8Array(r.length);for(var i=0;i<r.length;i++)a[i]=r.charCodeAt(i);return a}
  function reg(){return navigator.serviceWorker.register('/sw.js').then(function(){return navigator.serviceWorker.ready})}
  function post(p){try{return fetch(col(),{method:'POST',mode:'no-cors',body:new URLSearchParams(p),keepalive:true}).catch(function(){})}catch(e){return Promise.resolve()}}
  function uniq(a){var o={},r=[];(a||[]).forEach(function(t){t=String(t||'').trim().slice(0,40);if(t&&!o[t]){o[t]=1;r.push(t)}});return r.slice(0,20)}
  function tellSW(s){try{navigator.serviceWorker.ready.then(function(r){if(r.active)r.active.postMessage({hbAlerts:{topics:s.topics||[],col:col()}})})}catch(e){}}
  function sendSub(sub,s){
    var j=sub.toJSON?sub.toJSON():sub;s.ep=j.endpoint;s.sent=Date.now();save(s);tellSW(s);
    return post({action:'pushsub',sub:JSON.stringify({endpoint:j.endpoint,keys:j.keys}),topics:s.topics.join(','),dev:DEV});
  }
  // Must run from a tap (iPhone needs it). Resolves to the new state.
  function on(topics){
    if(state()==='install'||!can())return Promise.resolve(state());
    var ask=Notification.permission==='granted'?Promise.resolve('granted'):Notification.requestPermission();
    return Promise.resolve(ask).then(function(p){
      if(p!=='granted')return state();
      return reg().then(function(r){return r.pushManager.getSubscription().then(function(old){
        return old||r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(KEY)})})})
      .then(function(sub){var s=st();s.on=true;s.topics=uniq((s.topics||[]).concat(topics||[]));return sendSub(sub,s)})
      .then(function(){redraw();return state()});
    }).catch(function(){redraw();return state()});
  }
  function off(){var s=st();s.on=false;save(s);
    return (can()?reg().then(function(r){return r.pushManager.getSubscription()}).then(function(sub){
      if(!sub)return;post({action:'pushoff',endpoint:sub.endpoint});return sub.unsubscribe()}):Promise.resolve())
      .catch(function(){}).then(function(){redraw();return state()})}
  // Stop some topics; turns alerts off for this phone when none are left.
  function drop(topics){var s=st(),t=(s.topics||[]).filter(function(x){return (topics||[]).indexOf(x)<0});
    if(!t.length)return off();s.topics=t;save(s);s.sent=0;save(s);add([]);redraw();return Promise.resolve(state())}
  // Add topics without a prompt (only when already on). Re-sends every 3 days so the sheet stays fresh.
  function add(topics){if(state()!=='on')return;var s=st(),t=uniq((s.topics||[]).concat(topics||[]));
    var changed=t.length!==(s.topics||[]).length;s.topics=t;save(s);
    reg().then(function(r){return r.pushManager.getSubscription()}).then(function(sub){
      if(!sub){s.on=false;save(s);redraw();return}
      if(changed||sub.endpoint!==s.ep||Date.now()-(s.sent||0)>3*864e5)sendSub(sub,s);else tellSW(s)}).catch(function(){})}

  var css=document.createElement('style');
  css.textContent='.hba{margin:10px 0;text-align:center}.hba button{cursor:pointer}.hba .hba-b{width:100%;font-size:18px}'+
    '.hba small{display:block;opacity:.75;font-size:13px;margin-top:4px}.hba .hba-on{opacity:.75;font-size:13px}'+
    '.hba .hba-on button{background:none;border:0;color:inherit;text-decoration:underline;font:inherit;padding:0 0 0 6px}'+
    '.hba-def{background:#f2c14e;color:#1a0d05;border:0;border-radius:12px;padding:12px 16px;font:700 17px system-ui,sans-serif}';
  document.head.appendChild(css);
  function esc(t){return String(t==null?'':t).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function draw(m){var s=state(),o=m.o,el=m.el;
    if(s==='no'){el.innerHTML='';el.hidden=true;return}el.hidden=false;
    if(s==='on'){add(o.topics);el.innerHTML=o.hideOn?'':'<div class="hba"><span class="hba-on">'+esc(o.onText||'🔔 Alerts on ✓')+'<button type="button">turn off</button></span></div>';
      var x=el.querySelector('button');if(x)x.onclick=function(){off()};return}
    if(s==='install'){el.innerHTML='<div class="hba"><small>🔔 Want alerts? Tap Share <b>⬆︎</b> then <b>Add to Home Screen</b>, open it from there, and tap 🔔.</small></div>';return}
    if(s==='blocked'){el.innerHTML='<div class="hba"><small>🔕 Alerts are blocked. Turn them on in your phone\'s settings for this app.</small></div>';return}
    el.innerHTML='<div class="hba"><button type="button" class="hba-b '+esc(o.cls||'hba-def')+'">'+esc(o.label||'🔔 Turn on alerts')+'</button>'+(o.sub?'<small>'+esc(o.sub)+'</small>':'')+'</div>';
    el.querySelector('button').onclick=function(){this.disabled=true;this.textContent='🔔 …';on(o.topics).then(function(r){if(r==='on'&&o.onOn)o.onOn()})}}
  function redraw(){mounts=mounts.filter(function(m){return document.contains(m.el)});mounts.forEach(draw)}
  function mount(el,o){if(!el)return;mounts=mounts.filter(function(m){return m.el!==el});var m={el:el,o:o||{}};mounts.push(m);draw(m)}

  // Clear the red number on the app icon whenever the app is open and in front.
  function clearBadge(){if(document.hidden)return;try{if(navigator.clearAppBadge)navigator.clearAppBadge()}catch(e){}
    try{navigator.serviceWorker&&navigator.serviceWorker.ready.then(function(r){if(r.active)r.active.postMessage({hbBadge:0})})}catch(e){}}
  document.addEventListener('visibilitychange',clearBadge);clearBadge();
  if(state()==='on')add([]);

  window.HBalerts={mount:mount,on:on,off:off,add:add,drop:drop,state:state,
    isOn:function(){return state()==='on'},topics:function(){return (st().topics||[]).slice()}};
})();
