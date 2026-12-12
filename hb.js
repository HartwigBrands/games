/* HB Pass: links every HB game together. Free, no accounts beyond the Game Spark Builder nickname + 4-number code.
   Include on any HB page:  <script src="/hb.js"></script>
     data-button="off"   no floating 🎮 button (page shows tiles itself with HB.tiles(el))
     data-pos="br"       button corner: bl (default), br, tl, tr
   What it does:
   - 🎮 More HB Games shelf: tiles for the other HB games (list in /games.json), NEW tag on games you haven't played.
   - HB Boost (cross-game reward): every other HB game you play 3 min gives +5% earnings here, 10 min gives +10%.
     Games multiply their income by HB.boost(). Max +50%.
   - One HB login: the Game Spark Builder nickname + 4-number code. Signing in anywhere signs you in everywhere on this
     phone, and syncs your HB Pass (games played, picture emoji) through our Google Sheet collector, so iPhone
     home-screen apps (which don't share storage) and new phones get the same boost. Only a hash of name+code is sent.
   - Hub page: adds NEW tags to the hub's game tiles.
   - My Hero: players make one cartoon hero once (animal or kid, a hat, a color, a made-up name). It greets them in every
     HB game, sits on their HB Pass, and syncs with it. Games can draw it with HB.hero() / HB.heroHTML(px).
     Cartoon looks and made-up names only (kids), no photos.
   - HB Level (/level.js, loaded from here): one player level, rank title, streak and leaderboard across all HB games.
     Level pill on the 🎮 button, level card on the shelf, hero frames and extra hero looks unlocked by level.
   API: HB.boost(), HB.me(), HB.login(nick,pin), HB.tiles(el), HB.open(), HB.hero(), HB.heroHTML(px), HB.makeHero() */
(function(){
  if(window.HB)return;
  var me=document.currentScript,d=document,attr=function(k){return me&&me.getAttribute(k)};
  var COL=(window.HBcollect&&HBcollect.url)||'https://script.google.com/macros/s/AKfycbxsiTSM1IgCLcqzo4pVlKYNQQCeCy4KhI3GWFUHaASggJOnXzRgQmq61OKS0-H4ctNq/exec';
  var CAT=[{id:'builder',name:'Game Spark Builder',blurb:'Make your own game'},{id:'scrap-rocket',name:'Scrap Rocket',blurb:'Build a rocket to Mars'},
    {id:'lighthouse',name:'Lighthouse Keeper',blurb:'Guide ships home'},{id:'night-market',name:'Night Market',blurb:'Run a food market'},
    {id:'deep-root',name:'Deep Root',blurb:'Grow a giant tree'},
    {id:'pup-haven',name:'Pup Haven',blurb:'Rescue cute puppies'}];
  var HERE=(location.pathname.split('/')[1]||'').toLowerCase(),HUB=!HERE||HERE==='index.html';
  var T1=180,T2=600,STEP1=.05,STEP2=.10,MAX=.5;
  function ls(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem(k));localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}}
  var P=ls('hb-pass')||{};P.played=P.played||{};
  if(!window.HBL&&!d.querySelector('script[src^="/level.js"]')){var lvs=d.createElement('script');lvs.src='/level.js?v=1';lvs.onload=function(){draw()};(d.head||d.documentElement).appendChild(lvs)}
  function LV(){return window.HBL||null}
  function save(){P.upd=Date.now();ls('hb-pass',P);dirty=1}
  var dirty=0;
  function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  var HA=['🦊','🐱','🐶','🐼','🐸','🦄','🐯','🐰','🐻','🐵','🐧','🦉','🐙','🐲','🦖','🐝','🦈','🤖','👾','👻','🧒','👧','👦','🧚','🦸','🦁','🐉','🦚'];
  var HH=['','👑','🎩','🧢','🎀','🕶️','🎓','⛑️','🌸','⭐','🔥','💎','🪐','🌈','🔱'];
  var HC=['#ff6b81','#ffd166','#7dff9b','#6bc5ff','#c38bff','#ff9f43','#f2c14e','#2ee6c8','#ff4fd8'];
  // looks past the first ones unlock with HB Level (level.js REWARDS); 👑 and 🦄 were always free
  function lockLv(k,v){var L=LV();if(!L||(k==='a'&&v==='🦄')||(k==='h'&&v==='👑'))return 0;var lv=L.lockLv({a:'hero',h:'hat',c:'color'}[k],v);return lv>L.level()?lv:0}
  function okHero(h){return h&&HA.indexOf(h.a)>=0}
  function hero(){return okHero(P.hero)?P.hero:null}
  function heroHTML(px,h){h=h||hero();px=px||40;if(!h)return '';var c=HC.indexOf(h.c)>=0?h.c:HC[0];
    var fr=LV()?LV().frame():'';
    return '<span class="hb-hero" style="'+(fr?'box-shadow:'+fr+';':'')+'width:'+px+'px;height:'+px+'px;background:'+c+';font-size:'+Math.round(px*.62)+'px">'+esc(h.a)+(h.h?'<i style="font-size:'+Math.round(px*.42)+'px">'+esc(h.h)+'</i>':'')+'</span>'}
  function cleanName(n){return String(n||'').replace(/[<>"'&]/g,'').replace(/\s+/g,' ').trim().slice(0,14)}
  function sha(s){return crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)).then(function(b){return Array.from(new Uint8Array(b)).map(function(x){return x.toString(16).padStart(2,'0')}).join('')})}

  // ---------- who am I (shared with Game Spark Builder) ----------
  function who(){
    var m=ls('hb-me'),g=ls('gb-me');
    if(!m&&g&&g.nickname)m={nick:g.nickname,folder:g.folder};
    if(m&&m.folder){var av=ls('gb-av-'+m.folder);if(av)m.av=av;else if(P.av)m.av=P.av}
    return m||null}
  function login(nick,pin){nick=String(nick||'').replace(/[<>]/g,'').trim().slice(0,20);pin=String(pin||'');
    if(!nick||!/^\d{4}$/.test(pin))return Promise.reject(new Error('bad'));
    var norm=nick.toLowerCase().replace(/\s+/g,' ');
    return Promise.all([sha('hb-game-builder:'+norm+':'+pin),sha('hb-pass:'+norm+':'+pin)]).then(function(h){
      var m={nick:nick,folder:h[0].slice(0,16),sync:h[1]};ls('hb-me',m);
      if(!ls('gb-me'))ls('gb-me',{nickname:nick,folder:m.folder}); // one login: Game Spark Builder opens signed in too
      return sync().then(function(){draw();return m})})}
  function logout(){try{localStorage.removeItem('hb-me')}catch(e){}draw()}

  // ---------- play time + boost ----------
  function rec(id){return P.played[id]||(P.played[id]={t:0})}
  function boostFrom(id){var t=(P.played[id]||{}).t||0;return t>=T2?STEP2:t>=T1?STEP1:0}
  function boost(){var b=0;cat().forEach(function(g){if(g.id!==HERE)b+=boostFrom(g.id)});return 1+Math.min(MAX,b)+(LV()?LV().boost():0)} // + small HB Level boost (max +10%)
  var lastAct=Date.now();['pointerdown','keydown','touchstart'].forEach(function(e){d.addEventListener(e,function(){lastAct=Date.now()},{passive:true,capture:true})});
  if(!HUB){var r=rec(HERE);if(!r.first){r.first=Date.now();save()}
    setInterval(function(){if(d.hidden||Date.now()-lastAct>60000)return;var r=rec(HERE),was=boostLevel(r.t);r.t+=5;save();
      if(boostLevel(r.t)>was&&!panelOpen())toast(r.t>=T2?'⭐ 10 min here! +10% HB Boost in every other HB game':'✓ 3 min here! +5% HB Boost in every other HB game');},5000)}
  function boostLevel(t){return t>=T2?2:t>=T1?1:0}

  // ---------- sync through the collector (needs Code.gs pass block) ----------
  function merge(o){if(!o||!o.played)return false;var ch=false;
    Object.keys(o.played).forEach(function(id){var a=rec(id),b=o.played[id]||{};if((b.t||0)>(a.t||0)){a.t=b.t;ch=true}if(b.first&&(!a.first||b.first<a.first)){a.first=b.first;ch=true}if(b.seen&&!a.seen){a.seen=1;ch=true}});
    if(o.av&&!P.av){P.av=o.av;ch=true}if(okHero(o.hero)&&(!hero()||(o.hero.u||0)>(P.hero.u||0))){P.hero=o.hero;ch=true}if(o.lv&&LV())LV().merge(o.lv);if(ch)save();return ch}
  function post(p){return fetch(COL,{method:'POST',body:new URLSearchParams(p)}).then(function(r){return r.json()})}
  function sync(){var m=ls('hb-me');if(!m||!m.sync)return Promise.resolve();
    var w=who();if(w&&w.av&&w.av!==P.av)P.av=w.av;
    return post({action:'passget',k:m.sync}).then(function(j){if(j&&j.ok){merge(j.d);return post({action:'passput',k:m.sync,d:JSON.stringify({played:P.played,av:P.av||'',hero:hero()||'',lv:LV()?LV().packet(m.nick):''})})}})
      .then(function(){dirty=0;draw()}).catch(function(){})}
  setTimeout(sync,2500);setInterval(function(){if(dirty||(LV()&&LV().dirty()))sync()},120000);
  d.addEventListener('visibilitychange',function(){if(d.hidden&&(dirty||(LV()&&LV().dirty())))sync()});

  // ---------- catalog ----------
  function cat(){return CAT}
  fetch('/games.json?_='+Math.floor(Date.now()/600000),{cache:'no-store'}).then(function(r){return r.json()}).then(function(j){if(j&&j.games&&j.games.length){CAT=j.games;draw()}}).catch(function(){});
  function isNew(g){return g.id!==HERE&&!((P.played[g.id]||{}).t)}
  function others(){return cat().filter(function(g){return g.id!==HERE})}

  // ---------- UI ----------
  var css=d.createElement('style');
  css.textContent=
   '.hb-btn{position:fixed;z-index:9990;width:40px;height:40px;border-radius:12px;border:1px solid #ffffff40;background:#000a;color:#fff;font:20px/1 system-ui;display:flex;align-items:center;justify-content:center;padding:0;box-shadow:0 2px 10px #0007}'+
   '.hb-btn i{position:absolute;right:-4px;top:-4px;min-width:16px;height:16px;border-radius:8px;background:#ff3b30;color:#fff;font:700 10px/16px system-ui;font-style:normal;padding:0 3px}'+
   '.hb-wrap{position:fixed;inset:0;z-index:10001;background:#000a;display:none;align-items:flex-end;justify-content:center}.hb-wrap.on{display:flex}'+
   '.hb-sheet{background:#1e0d0a;color:#f6e3d0;border:1px solid #5a2f24;border-bottom:0;border-radius:18px 18px 0 0;width:100%;max-width:480px;max-height:88dvh;overflow-y:auto;padding:14px 14px calc(16px + env(safe-area-inset-bottom));font:15px/1.35 system-ui,sans-serif;animation:hbUp .25s ease-out}'+
   '@keyframes hbUp{from{transform:translateY(40px);opacity:0}}'+
   '.hb-sheet h2{margin:0;font-size:20px;color:#ffd9a8;flex:1}.hb-top{display:flex;align-items:center;gap:8px;margin-bottom:10px}.hb-x{border:0;background:none;color:#f6e3d0;font-size:24px;padding:4px 8px}'+
   '.hb-me{display:flex;align-items:center;gap:10px;background:#2c1611;border-radius:12px;padding:8px 10px;margin-bottom:10px}.hb-av{width:36px;height:36px;border-radius:10px;background:#3a2018;display:grid;place-items:center;font-size:22px;flex:none}'+
   '.hb-me b{display:block}.hb-me span{font-size:12px;color:#c9a58f}.hb-me button,.hb-in button{border:0;border-radius:10px;background:#f2c14e;color:#1a0d05;font:700 14px system-ui;padding:8px 12px}.hb-me .gh{background:none;color:#c9a58f;border:1px solid #5a2f24;font-weight:600}'+
   '.hb-in{display:flex;gap:6px;margin-bottom:10px}.hb-in input{flex:1;min-width:0;border:1px solid #5a2f24;border-radius:10px;background:#140a08;color:#fff;font:16px system-ui;padding:8px}.hb-in input.pin{flex:0 0 74px;letter-spacing:4px}'+
   '.hb-boost{display:flex;align-items:center;gap:10px;background:#183018;border:1px solid #2f6b3a;border-radius:12px;padding:8px 10px;margin-bottom:12px}.hb-boost b{font-size:22px;color:#7dff9b}.hb-boost span{font-size:13px;color:#cfe9d2}'+
   '.hb-tiles{display:grid;grid-template-columns:1fr 1fr;gap:8px}.hb-t{position:relative;display:block;background:#2c1611;border:1px solid #5a2f24;border-radius:14px;padding:10px;color:inherit;text-decoration:none;text-align:center}'+
   '.hb-t img{width:58px;height:58px;border-radius:14px;display:block;margin:0 auto 6px}.hb-t b{display:block;font-size:14px}.hb-t small{display:block;color:#c9a58f;font-size:12px}'+
   '.hb-t em{display:block;margin-top:6px;font:700 12px system-ui;font-style:normal;color:#7dff9b}.hb-t em.go{color:#ffd166}'+
   '.hb-new{position:absolute;left:8px;top:8px;background:#ff3b30;color:#fff;font:800 10px/1 system-ui;letter-spacing:.5px;border-radius:6px;padding:3px 5px}'+
   '.hb-toast{position:fixed;left:50%;top:calc(64px + env(safe-area-inset-top));transform:translateX(-50%);z-index:10002;background:#183018;color:#e9ffe9;border:1px solid #2f6b3a;font:700 14px/1.3 system-ui,sans-serif;padding:10px 14px;border-radius:14px;max-width:90vw;width:max-content;box-shadow:0 4px 14px #0008;animation:hbUp .3s ease-out}'+
   '.hb-hero{position:relative;display:inline-grid;place-items:center;border-radius:30%;flex:none;line-height:1;box-shadow:inset 0 -3px 0 #0003}.hb-hero i{position:absolute;top:-28%;left:50%;transform:translateX(-50%);font-style:normal}'+
   '.hb-mk{border:1px dashed #f2c14e;cursor:pointer}.hb-prev{display:flex;flex-direction:column;align-items:center;gap:8px;margin:18px 0 10px}.hb-prev small{color:#c9a58f;font-size:12px}'+
   '.hb-hn{width:70%;text-align:center;border:1px solid #5a2f24;border-radius:10px;background:#140a08;color:#fff;font:700 17px system-ui;padding:8px}'+
   '.hb-row{display:flex;gap:6px;overflow-x:auto;padding:6px 2px;margin-bottom:4px}.hb-row button{flex:none;width:44px;height:44px;border-radius:12px;border:2px solid #5a2f24;background:#2c1611;font-size:24px;padding:0}.hb-row button.on{border-color:#f2c14e;box-shadow:0 0 0 2px #f2c14e66}'+
   '.hb-row button{position:relative}.hb-row button.lk{opacity:.45}.hb-row button s{position:absolute;right:-2px;bottom:-3px;font:800 9px/1 system-ui;text-decoration:none;background:#000c;color:#ffd166;border-radius:5px;padding:2px 3px}'+
   '.hb-done{width:100%;margin-top:10px;border:0;border-radius:12px;background:#f2c14e;color:#1a0d05;font:800 17px system-ui;padding:12px}'+
   '.hb-tag{display:inline-block;margin-left:6px;background:#ff3b30;color:#fff;font:800 11px/1 system-ui;letter-spacing:.5px;border-radius:6px;padding:3px 6px;vertical-align:3px}';
  d.head.appendChild(css);

  function chip(g){var t=(P.played[g.id]||{}).t||0;
    if(t>=T2)return '<em>⭐ +10% boost</em>';if(t>=T1)return '<em>✓ +5% · '+Math.ceil((T2-t)/60)+' min → +10%</em>';
    return '<em class="go">▶ Play 3 min → +5%</em>'}
  function tileHTML(g){return '<a class="hb-t" href="/'+esc(g.id)+'/">'+(isNew(g)?'<span class="hb-new">NEW</span>':'')+
    '<img src="/'+esc(g.id)+'/'+(g.id==='builder'?'spark':'icon')+'-192.png" alt=""><b>'+esc(g.name)+'</b><small>'+esc(g.blurb||'')+'</small>'+chip(g)+'</a>'}
  var tileEls=[];
  function tiles(el){if(el&&tileEls.indexOf(el)<0)tileEls.push(el);drawTiles()}
  function drawTiles(){tileEls.forEach(function(el){el.innerHTML=(LV()?'<div class="hb-lvl"></div>':'')+boostHTML()+'<div class="hb-tiles">'+others().map(tileHTML).join('')+'</div>';if(LV())LV().card(el.querySelector('.hb-lvl'));
    if(el.hasAttribute('data-blank'))el.querySelectorAll('a').forEach(function(a){a.target='_blank';a.rel='noopener'})})}

  var btn,wrap,sheet;
  function panelOpen(){return wrap&&wrap.classList.contains('on')}
  function heroRow(){var h=hero();
    if(h)return '<div class="hb-me">'+heroHTML(40,h)+'<div style="flex:1;min-width:0"><b>'+esc(h.n||'My Hero')+'</b><span>Your hero, in every HB game</span></div><button class="gh" data-a="hero">✏️</button></div>';
    return '<div class="hb-me hb-mk" data-a="hero"><div class="hb-av">✨</div><div style="flex:1;min-width:0"><b>Make my hero</b><span>One hero for every HB game</span></div><button data-a="hero">Make</button></div>'}
  function makerHTML(){var h=E;
    function row(list,k,lab){return '<div class="hb-row">'+list.map(function(v){var lk=lockLv(k,v);return '<button data-pick="'+k+'" data-v="'+esc(v)+'"'+(lk?' data-lock="'+lk+'"':'')+' class="'+(h[k]===v?'on':'')+(lk?' lk':'')+'"'+(k==='c'?' style="background:'+v+'"':'')+'>'+(k==='c'?'':(v||'🚫'))+(lk?'<s>🔒'+lk+'</s>':'')+'</button>'}).join('')+'</div>'}
    return '<div class="hb-top"><h2>✨ My Hero</h2><button class="hb-x" data-a="back" aria-label="Back">×</button></div>'+
      '<div class="hb-prev">'+heroHTML(96,h)+'<input class="hb-hn" maxlength="14" placeholder="Hero name" value="'+esc(h.n||'')+'"><small>Make up a fun name. No real names.</small></div>'+
      row(HA,'a')+row(HH,'h')+row(HC,'c')+'<button class="hb-done" data-a="hsave">✓ Done</button>'}
  var E=null,inMaker=false;
  function makeHero(){if(!wrap)build();var h=hero(),m=who();E={a:h?h.a:(m&&HA.indexOf(m.av)>=0?m.av:HA[Math.floor(Math.random()*20)]),h:h?h.h:'',c:h?h.c:HC[Math.floor(Math.random()*6)],n:h?h.n:''};
    inMaker=true;sheet.innerHTML=makerHTML();wrap.classList.add('on')}
  function meHTML(){var m=who();
    if(m)return '<div class="hb-me"><div class="hb-av">'+(hero()?heroHTML(36):esc(m.av||'🙂'))+'</div><div style="flex:1;min-width:0"><b>'+esc(m.nick)+'</b><span>Your HB Pass works in every HB game</span></div><button class="gh" data-a="out">Switch</button></div>';
    return '<div class="hb-me"><div class="hb-av">🎟️</div><div style="flex:1;min-width:0"><b>HB Pass</b><span>Same name + code as Game Spark Builder</span></div><button data-a="in">Sign in</button></div><div class="hb-in" style="display:none"><input maxlength="20" placeholder="Nickname" autocomplete="off"><input class="pin" inputmode="numeric" maxlength="4" placeholder="••••" type="password"><button data-a="go">Go</button></div>'}
  function boostHTML(){var b=Math.round((boost()-1)*100);
    return '<div class="hb-boost"><b>+'+b+'%</b><span>'+(HUB||HERE==='builder'?'HB Boost: play each game to power up the others':'HB Boost on earnings here, from your other HB games')+'</span></div>'}
  function draw(){drawTiles();
    if(btn){var n=others().filter(isNew).length;btn.innerHTML='🎮'+(n?'<i>'+n+'</i>':'');if(LV())LV().pill(btn)}
    if(sheet&&panelOpen()&&!inMaker)fill()}
  function fill(){inMaker=false;sheet.innerHTML='<div class="hb-top"><h2>🎮 More HB Games</h2><button class="hb-x" data-a="x" aria-label="Close">×</button></div>'+'<div class="hb-lvl"></div>'+heroRow()+meHTML()+boostHTML()+'<div class="hb-tl"></div>';if(LV())LV().card(sheet.querySelector('.hb-lvl'));
    var tl=sheet.querySelector('.hb-tl');tl.innerHTML='<div class="hb-tiles">'+others().map(tileHTML).join('')+'</div>'}
  function open(){if(!wrap)build();if(!hero()&&!P.heroAsked){P.heroAsked=1;save();return makeHero()}fill();wrap.classList.add('on')}
  function build(){wrap=d.createElement('div');wrap.className='hb-wrap';sheet=d.createElement('div');sheet.className='hb-sheet';wrap.appendChild(sheet);d.body.appendChild(wrap);
    wrap.addEventListener('click',function(e){if(e.target===wrap)return wrap.classList.remove('on');var pk=e.target.closest('[data-pick]');if(pk&&pk.hasAttribute('data-lock')){toast('🔒 Reach HB Level '+pk.getAttribute('data-lock')+' to unlock this look');return}if(pk&&E){E.n=cleanName(sheet.querySelector('.hb-hn').value);E[pk.getAttribute('data-pick')]=pk.getAttribute('data-v');sheet.innerHTML=makerHTML();return}var a=e.target.closest('[data-a]');if(!a)return;var k=a.getAttribute('data-a');
      if(k==='x')wrap.classList.remove('on');
      if(k==='hero')makeHero();
      if(k==='back')fill();
      if(k==='hsave'){E.n=cleanName(sheet.querySelector('.hb-hn').value);E.u=Date.now();P.hero=E;save();sync();fill();toast(E.a+' '+(E.n||'Your hero')+' is ready for every HB game!')}
      if(k==='out'){logout();fill()}
      if(k==='in'){sheet.querySelector('.hb-in').style.display='flex';sheet.querySelector('.hb-in input').focus()}
      if(k==='go'){var f=sheet.querySelectorAll('.hb-in input');a.textContent='…';login(f[0].value,f[1].value).then(fill).catch(function(){a.textContent='Go';f[1].value='';f[1].placeholder='4 numbers'})}});
    wrap.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.classList.contains('pin')){var g=sheet.querySelector('[data-a="go"]');if(g)g.click()}})}
  function toast(msg){(function show(){if(d.querySelector('dialog[open],.upd-wrap'))return setTimeout(show,800);var t=d.createElement('div');t.className='hb-toast';t.textContent=msg;d.body.appendChild(t);setTimeout(function(){t.remove()},4500)})()}
  function ready(fn){if(d.body)fn();else d.addEventListener('DOMContentLoaded',fn)}
  ready(function(){
    if(HUB){ // hub page: NEW tags on game tiles
      var tag=function(){d.querySelectorAll('a.g[href]').forEach(function(a){var id=(a.getAttribute('href').split('/')[1]||'');var g=cat().filter(function(x){return x.id===id})[0];
        var old=a.querySelector('.hb-tag');if(old)old.remove();if(g&&isNew(g)){var b=a.querySelector('b');if(b)b.insertAdjacentHTML('beforeend','<span class="hb-tag">NEW</span>')}})};
      tag();var od=draw;draw=function(){od();tag()};return}
    if(attr('data-button')!=='off'){var pos=attr('data-pos')||'bl';btn=d.createElement('button');btn.className='hb-btn';btn.setAttribute('aria-label','More HB Games');
      var v=pos[0]==='t'?'top:calc(10px + env(safe-area-inset-top))':'bottom:calc(58px + env(safe-area-inset-bottom))',h=pos[1]==='r'?'right:10px':'left:10px';
      btn.style.cssText=v+';'+h;btn.onclick=open;d.body.appendChild(btn);draw()}
    var b=Math.round((boost()-1)*100),h=hero();
    if(HERE!=='builder'&&(b>0||h))setTimeout(function(){toast((h?h.a+(h.h||'')+' '+(h.n||'Your hero')+' is here! ':'')+(b>0?'🎮 HB Boost +'+b+'% from your other HB games':''))},3500);
  });
  window.HB={level:function(){return LV()?LV().info():null},boost:boost,me:who,login:login,tiles:tiles,open:open,sync:sync,hero:hero,heroHTML:heroHTML,makeHero:makeHero};
})();
