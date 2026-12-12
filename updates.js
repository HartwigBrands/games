/* Shared update checker + "What's new" popup for every game in this repo.
   Each game page includes:
     <script src="../updates.js" data-version="N" data-save="SAVE_KEY"></script>
   and has a changes.json next to it: {"version":N,"log":[{"v":N,"title":"...","date":"...","items":["..."]}]}
   To ship a fix: add a log entry with the next number, bump "version" in changes.json,
   and bump data-version in index.html to the same number. */
(function(){
  var me=document.currentScript;
  var CUR=+me.getAttribute('data-version')||1;
  var SAVEKEY=me.getAttribute('data-save')||'';
  var SEEN='upd-seen:'+location.pathname.replace(/index\.html$/,'');
  var shown=false;
  // Push alerts for this game's new versions (/alerts.js). If alerts are on, playing a game adds its topic.
  var DIR=(location.pathname.split('/')[1]||''),TOPIC=/^[a-z0-9-]+$/.test(DIR)&&DIR!=='admin'&&DIR!=='builder'?'news:'+DIR:'';
  if(TOPIC&&!window.HBalerts){var al=document.createElement('script');al.src='/alerts.js';al.onload=function(){HBalerts.add([TOPIC])};document.head.appendChild(al)}
  else if(TOPIC)HBalerts.add([TOPIC]);

  var css=document.createElement('style');
  css.textContent=
  '.upd-bar{position:fixed;left:50%;top:calc(10px + env(safe-area-inset-top));transform:translateX(-50%);z-index:99;'+
  'background:#f2c14e;color:#1a0d05;font:700 15px/1.2 system-ui,sans-serif;padding:12px 18px;border-radius:24px;border:0;'+
  'box-shadow:0 4px 16px #0008;cursor:pointer;animation:updIn .35s ease-out;max-width:92vw}'+
  '@keyframes updIn{from{transform:translate(-50%,-30px);opacity:0}}'+
  '.upd-wrap{position:fixed;inset:0;z-index:100;background:#000b;display:grid;place-items:center;padding:20px}'+
  '.upd-card{background:#1e1410;color:#f6efe6;border:2px solid #f2c14e;border-radius:16px;padding:18px;max-width:380px;width:100%;'+
  'max-height:calc(100dvh - 40px);overflow-y:auto;font:15px/1.45 system-ui,sans-serif}'+
  '.upd-card h2{margin:0 0 4px;font-size:21px;color:#f2c14e}.upd-card .d{opacity:.7;font-size:13px;margin-bottom:10px}'+
  '.upd-card ul{margin:0 0 10px;padding-left:20px}.upd-card li{margin:6px 0}'+
  '.upd-card h3{font-size:13px;text-transform:uppercase;letter-spacing:.05em;opacity:.7;margin:12px 0 2px}'+
  '.upd-card button{width:100%;margin-top:8px;padding:12px;border:0;border-radius:10px;background:#f2c14e;color:#1a0d05;font:700 16px system-ui,sans-serif}';
  document.head.appendChild(css);

  function esc(s){return String(s).replace(/[&<>]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;'}[c]})}
  function get(cb){
    fetch('changes.json?_='+Date.now(),{cache:'no-store'}).then(function(r){return r.ok?r.json():null})
      .then(function(j){if(j)cb(j)}).catch(function(){});
  }

  // 1) Poll for a newer version and offer a refresh.
  function check(){
    if(shown||document.hidden)return;
    get(function(j){
      if(shown||!(j.version>CUR))return;
      shown=true;
      var b=document.createElement('button');b.className='upd-bar';
      b.textContent='✨ Update ready! Tap to refresh';
      b.onclick=function(){
        try{if(window.__save)window.__save()}catch(e){}
        // a query string skips any cached copy of the old page
        location.replace(location.pathname+'?v='+j.version+location.hash);
      };
      document.body.appendChild(b);
    });
  }
  setInterval(check,60000);
  document.addEventListener('visibilitychange',check);
  window.addEventListener('focus',check);
  window.addEventListener('pageshow',function(e){if(e.persisted)check()});
  setTimeout(check,5000);

  // 2) After an update, show what changed since this player last looked.
  var seen=null;try{seen=localStorage.getItem(SEEN)}catch(e){}
  var hadSave=false;try{hadSave=!!(SAVEKEY&&localStorage.getItem(SAVEKEY))}catch(e){}
  var last=seen!==null?+seen:(hadSave?0:CUR); // brand-new players skip the popup
  try{localStorage.setItem(SEEN,String(CUR))}catch(e){}
  if(last>=CUR)return;
  get(function(j){
    var news=(j.log||[]).filter(function(e){return e.v>last&&e.v<=CUR}).sort(function(a,b){return b.v-a.v});
    if(!news.length)return;
    var h='<h2>What’s new</h2><div class="d">Thanks for playing and sending notes. Here’s what changed:</div>';
    news.slice(0,3).forEach(function(e,i){
      if(news.length>1)h+='<h3>'+esc(e.title||e.date||('Update '+e.v))+'</h3>';
      h+='<ul>'+e.items.map(function(t){return'<li>'+esc(t)+'</li>'}).join('')+'</ul>';
    });
    h+='<div class="upd-al"></div><button type="button">Let’s play</button>';
    var w=document.createElement('div');w.className='upd-wrap';
    w.innerHTML='<div class="upd-card" role="dialog" aria-label="What’s new">'+h+'</div>';
    w.querySelector('button:last-child').onclick=function(){w.remove()};
    if(TOPIC&&window.HBalerts)HBalerts.mount(w.querySelector('.upd-al'),{topics:[TOPIC],label:'🔔 Ding me for new versions',cls:'hba-def',hideOn:true});
    // wait until any game popup (welcome back, etc.) is closed, so popups never stack
    (function show(){if(document.querySelector('dialog[open]'))return setTimeout(show,500);document.body.appendChild(w)})();
  });
})();
