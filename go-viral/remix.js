/* Go Viral! Remix Studio (HB, 1.1.0, Gary 2026-12-12: "Make Go Viral a game for all to edit and change").
   Any player can make their own version of Go Viral: rename it and the made-up app, change the creator, every card,
   creator friend, brand, studio, secret combo, cheer, and a few speed knobs. Each remix is its own copy with its own
   save, so the original Go Viral and its progress never change. Remixes live on this phone only (localStorage);
   "Share" makes a link that holds the whole remix, so friends open it, play it, and remix it again.
   Free on purpose: no server, no account, nickname only, no personal data. Text is cleaned (no HTML, short, simple
   word filter). Remixes are not listed on the hub; that would go through Gary/Erik's approval like Game Spark.
   API used by index.html: GVR.active() before the game starts, GVR.apply(rx, data), GVR.open(), GVR.esc(s). */
(function(){
  var LIST='goviral-remixes',ACT='goviral-active',MAX=12;
  function ls(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem(k)||'null');if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}}
  var BAD=/\b(fuck|shit|bitch|ass|asshole|dick|piss|cunt|damn|bastard|slut|whore|nigg\w*|fag\w*|retard\w*|sex\w*|porn\w*|kill\w*|die|drugs?|weed)\b/gi;
  function clean(s,max){s=String(s==null?'':s).replace(/[<>&"'`\\{}]/g,'').replace(/\s+/g,' ').trim();s=s.replace(BAD,'⭐');
    var a=Array.from(s);return a.slice(0,max||24).join('')}
  function emo(s,d){s=clean(s,4).replace(/\s/g,'');return s||d}
  function col(s,d){return /^#[0-9a-f]{6}$/i.test(s||'')?s.toLowerCase():d}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function uid(){return Math.random().toString(36).slice(2,8)+Date.now().toString(36).slice(-3)}
  function num(v,a,b,d){v=+v;return isFinite(v)?Math.max(a,Math.min(b,v)):d}

  // ---------- encode / decode share links (base64url of UTF-8 JSON) ----------
  function enc(o){var s=unescape(encodeURIComponent(JSON.stringify(o)));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
  function dec(t){try{t=t.replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(decodeURIComponent(escape(atob(t))))}catch(e){return null}}

  // ---------- sanitise a remix (from a link or storage) ----------
  function sane(r){if(!r||typeof r!=='object')return null;var o={id:clean(r.id,16).replace(/[^a-z0-9]/gi,'')||uid(),
      name:clean(r.name,22)||'My Go Viral',by:clean(r.by,16)||'a player',from:clean(r.from,40),app:clean(r.app,12)||'Buzzly',
      hero:null,cards:{},fr:[],brands:[],sets:[],combos:[],cheers:[],speed:{}};
    if(r.hero){o.hero={a:r.hero.k?emo(r.hero.a,''):emo(r.hero.a,'🦊'),h:emo(r.hero.h,''),c:col(r.hero.c,'#ff9a3d')};var k=window.GVP&&GVP.sane(r.hero.k);if(k){o.hero.k=k;o.hero.c=k.oc}}
    ['t','s','p'].forEach(function(k){o.cards[k]=((r.cards&&r.cards[k])||[]).slice(0,6).map(function(c){return c?[emo(c[0],''),clean(c[1],12)]:null})});
    o.fr=(r.fr||[]).slice(0,6).map(function(f){return f?[clean(f[0],16),emo(f[1],'')]:null});
    o.brands=(r.brands||[]).slice(0,6).map(function(b){return b?[emo(b[0],''),clean(b[1],24)]:null});
    o.sets=(r.sets||[]).slice(0,5).map(function(s){return s?[clean(s[0],16),col(s[1],''),col(s[2],'')]:null});
    o.combos=(r.combos||[]).slice(0,8).map(function(c){return c?[clean(c[0],18),clean(c[1],60),clean(c[2],10),clean(c[3],10),clean(c[4],10)]:null});
    o.cheers=(r.cheers||[]).slice(0,12).map(function(c){return clean(c,12)}).filter(Boolean);
    var sp=r.speed||{};o.speed={trend:num(sp.trend,20,180,60),power:num(sp.power,0.5,3,1),energy:num(sp.energy,5,30,15)};
    return o}

  // ---------- storage ----------
  function list(){return(ls(LIST)||[]).map(sane).filter(Boolean)}
  function put(r){var L=list().filter(function(x){return x.id!==r.id});L.unshift(r);if(L.length>MAX)L.length=MAX;ls(LIST,L)}
  function del(id){ls(LIST,list().filter(function(x){return x.id!==id}));try{localStorage.removeItem('goviral-save-r-'+id)}catch(e){}if(ls(ACT)===id)ls(ACT,null)}

  // a shared link (?remix=...) becomes a pending import the game offers on load
  var pending=null;
  (function(){try{var q=new URLSearchParams(location.search),t=q.get('remix');if(!t)return;pending=sane(dec(t));
    q.delete('remix');history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:'')+location.hash)}catch(e){}})();

  function active(){var id=ls(ACT);if(!id)return null;return list().find(function(x){return x.id===id})||null}

  // ---------- apply a remix onto the game's data (arrays are changed in place) ----------
  function apply(r,D){if(!r)return;var rows={t:D.TOP,s:D.STY,p:D.PRO};
    ['t','s','p'].forEach(function(k){(r.cards[k]||[]).forEach(function(c,i){var t=rows[k][i];if(!c||!t)return;if(c[0])t[1]=c[0];if(c[1])t[2]=c[1]})});
    r.fr.forEach(function(f,i){var t=D.FR[i];if(!f||!t)return;if(f[0])t[1]=f[0];if(f[1])t[2]=f[1]});
    r.brands.forEach(function(b,i){var t=D.BRANDS[i];if(!b||!t)return;if(b[0])t[0]=b[0];if(b[1])t[1]=b[1]});
    r.sets.forEach(function(s,i){var t=D.SETS[i];if(!s||!t)return;if(s[0])t[0]=s[0];if(s[1])t[1]=s[1];if(s[2])t[2]=s[2]});
    var ids={t:D.TOP.map(function(c){return c[0]}),s:D.STY.map(function(c){return c[0]}),p:D.PRO.map(function(c){return c[0]})};
    r.combos.forEach(function(c,i){var t=D.COMBOS[i];if(!c||!t)return;if(c[0])t[1]=c[0];if(c[1])t[5]=c[1];
      if(ids.t.indexOf(c[2])>=0)t[2]=c[2];if(ids.s.indexOf(c[3])>=0)t[3]=c[3];if(ids.p.indexOf(c[4])>=0)t[4]=c[4]});
    if(r.cheers.length){D.CHEERS.length=0;r.cheers.forEach(function(c){D.CHEERS.push(c)})}}

  // ---------- ready-made remixes to start from (teach by showing) ----------
  var PRESETS=[
   {name:'Space Streamer',app:'Orbitly',hero:{a:'👽',h:'🪐',c:'#7a5cff',k:{sk:4,hs:4,hc:6,ey:2,ou:2,oc:'#7a5cff',ac:12}},
    cards:{t:[['🚀','Rockets'],['👾','Aliens'],['🌙','Moon'],['☄️','Comets'],['🛸','UFOs'],['🌌','Galaxies']],
      s:[['📚','How-to'],['🏆','Challenge'],['🐢','Zero-G'],['👯','Duet'],['🎤','Song'],['⏱️','Speed run']],
      p:[['🧑‍🚀','Helmet'],['✨','Stardust'],['🎈','Moon ball'],['🤖','Rover'],['🛰️','Satellite'],['🧀','Moon cheese']]},
    fr:[['Captain Zoom','🧑‍🚀'],['Zorp','👽'],['Dr. Nova','🔭'],['Comet Cat','🐱'],['Glitch','👾'],['Astra','🌟']],
    sets:[['Bunk Pod','#1b1f4a','#3a3a5a'],['Moon Base','#2a2a3a','#8a8a9a'],['Star Ship','#0d1a3a','#3a4a6a'],['Ring Station','#1a1040','#4a3a6a'],['Galaxy HQ','#2b0f4e','#1a1a3a']],
    cheers:['🚀','🌟','Out of this world!','👽','WOW','Again!','🪐','To the moon!','🤩','👏','Zoom!','🛸']},
   {name:'Ocean Stars',app:'Splashly',hero:{a:'🐙',h:'🎀',c:'#1fa3b8',k:{sk:1,hs:2,hc:5,ey:3,ou:4,oc:'#1fa3b8',ac:4}},
    cards:{t:[['🐠','Fish'],['🐬','Dolphins'],['🦀','Crabs'],['🐢','Turtles'],['🦈','Sharks'],['🐚','Shells']],
      s:[['📚','How-to'],['🏆','Challenge'],['🐌','Slow-mo'],['👯','Duet'],['🎤','Song'],['🌊','Surf race']],
      p:[['🫧','Bubbles'],['⭐','Starfish'],['🏖️','Bucket'],['🧜','Mermaid tail'],['🔱','Trident'],['🍉','Melon']]},
    fr:[['Finn Fins','🐟'],['Coral Kay','🪸'],['Professor Pinch','🦀'],['Shelly','🐢'],['Big Blue','🐳'],['Ink','🦑']],
    sets:[['Tide Pool','#1a5a7a','#d9c48a'],['Boat Dock','#2a6a8a','#7a5a3a'],['Reef House','#0f5f6f','#e0a070'],['Kelp Forest','#0a4a4a','#2a5a3a'],['Sea Palace','#103a6a','#c0a060']],
    cheers:['🐬','🌊','So splashy!','Again!','🐠','WOW','🫧','Fin-tastic!','🤩','👏','❤️','Yes!']}];

  // ---------- Remix Studio UI ----------
  var css='#gvr{position:fixed;inset:0;z-index:2147483100;background:#14123a;color:#f4f3ff;overflow-y:auto;font:15px/1.4 system-ui,sans-serif;padding:calc(10px + env(safe-area-inset-top)) 10px 90px}'+
   '#gvr .in{max-width:540px;margin:0 auto}#gvr h2{margin:4px 0 2px;font-size:22px}#gvr .sm{color:#aeb0e0;font-size:13px}'+
   '#gvr .bx{background:#211e55;border:1px solid #3b3888;border-radius:12px;padding:10px;margin:8px 0}'+
   '#gvr details{background:#211e55;border:1px solid #3b3888;border-radius:12px;margin:6px 0;padding:0 10px}#gvr summary{padding:11px 0;font-weight:800;cursor:pointer}'+
   '#gvr .ln{display:flex;gap:6px;align-items:center;margin:5px 0}#gvr .ln .lb{width:70px;flex:none;font-size:12px;color:#aeb0e0}'+
   '#gvr input,#gvr select{background:#0f0d2e;border:1px solid #3b3888;color:#fff;border-radius:8px;padding:8px;font:15px system-ui;min-width:0}'+
   '#gvr input.e{width:50px;flex:none;text-align:center;font-size:20px;padding:4px}#gvr input.t{flex:1}#gvr input[type=color]{width:44px;height:38px;padding:2px;flex:none}'+
   '#gvr input[type=range]{flex:1}#gvr select{flex:1;font-size:13px;padding:6px 4px}'+
   '#gvr button{border:0;border-radius:10px;padding:10px 12px;font-weight:800;font-size:15px;background:#3fe0ff;color:#06222a}'+
   '#gvr button.alt{background:#2d2a70;color:#fff;border:1px solid #3b3888}#gvr button.warm{background:linear-gradient(90deg,#ffb030,#ff6a3d);color:#2a0d00}'+
   '#gvr .bar{position:fixed;left:0;right:0;bottom:0;background:#14123aee;border-top:1px solid #3b3888;padding:8px 10px calc(8px + env(safe-area-inset-bottom));display:flex;gap:6px;justify-content:center;z-index:2147483101}'+
   '#gvr .bar button{flex:1;max-width:180px}#gvr .rl{display:flex;gap:6px;align-items:center;padding:6px 0;border-bottom:1px solid #ffffff12}'+
   '#gvr .rl:last-child{border:0}#gvr .rl b{flex:1}#gvr .rl button{padding:7px 9px;font-size:13px}#gvr .pre{display:flex;gap:6px;flex-wrap:wrap}#gvr .pre button{flex:1}'+
   '#gvrIn{position:fixed;inset:0;z-index:2147483102;background:#000b;display:grid;place-items:center;padding:16px}#gvrIn .b{background:#1c1a4a;border:2px solid #3fe0ff;border-radius:16px;padding:16px;max-width:380px;width:100%;text-align:center;color:#fff;font:15px system-ui}'+
   '#gvrIn button{width:100%;margin-top:8px;border:0;border-radius:12px;padding:12px;font-weight:800;font-size:16px;background:#3fe0ff;color:#06222a}#gvrIn button.alt{background:#2d2a70;color:#fff}';
  function addCss(){if(document.getElementById('gvrCss'))return;var s=document.createElement('style');s.id='gvrCss';s.textContent=css;document.head.appendChild(s)}

  var D=null; // original game data (a snapshot taken before any remix is applied)
  function snap(d){D=JSON.parse(JSON.stringify(d))}

  // a full remix filled in from the original data, then overlaid with r
  function full(r){r=r||{};var o=sane(r)||sane({});var base=function(L,i,f){return L[i]?f(L[i]):null};
    var me=nick();o.by=r.by?o.by:me;
    if(!o.hero){var h=window.HB&&HB.hero&&HB.hero(),sv=null;try{sv=JSON.parse(localStorage.getItem('goviral-save-v1')||'null')}catch(e){}
      o.hero={a:(sv&&sv.buddy)||'',h:'',c:(h&&h.c)||'#ff9a3d',k:(sv&&sv.look)||{sk:2,hs:0,hc:1,ey:0,ou:0,oc:(h&&h.c)||'#ff9a3d',ac:1}}}
    if(window.GVP){o.hero.k=GVP.from(o.hero,o.id);o.hero.c=o.hero.k.oc}
    var rows={t:D.TOP,s:D.STY,p:D.PRO};
    ['t','s','p'].forEach(function(k){o.cards[k]=rows[k].map(function(c,i){var x=o.cards[k][i];return[(x&&x[0])||c[1],(x&&x[1])||c[2]]})});
    o.fr=D.FR.map(function(f,i){var x=o.fr[i];return[(x&&x[0])||f[1],(x&&x[1])||f[2]]});
    o.brands=D.BRANDS.map(function(b,i){var x=o.brands[i];return[(x&&x[0])||b[0],(x&&x[1])||b[1]]});
    o.sets=D.SETS.map(function(s,i){var x=o.sets[i];return[(x&&x[0])||s[0],(x&&x[1])||s[1],(x&&x[2])||s[2]]});
    o.combos=D.COMBOS.map(function(c,i){var x=o.combos[i];return[(x&&x[0])||c[1],(x&&x[1])||c[5],(x&&x[2])||c[2],(x&&x[3])||c[3],(x&&x[4])||c[4]]});
    if(!o.cheers.length)o.cheers=D.CHEERS.slice();
    return o}
  function nick(){try{var m=JSON.parse(localStorage.getItem('hb-me')||'null');if(m&&(m.nick||m.n))return clean(m.nick||m.n,16)}catch(e){}return ls('goviral-nick')||''}

  var ed=null; // the remix being edited
  function inp(cls,val,key,ph,max){return '<input class="'+cls+'" data-f="'+key+'" value="'+esc(val)+'" placeholder="'+esc(ph||'')+'" maxlength="'+(max||24)+'">'}
  function colI(val,key){return '<input type="color" data-f="'+key+'" value="'+esc(val)+'">'}
  function sel(val,key,L){return '<select data-f="'+key+'">'+L.map(function(c,i){return '<option value="'+c[0]+'"'+(c[0]===val?' selected':'')+'>'+esc(ed.cards[key.charAt(key.length-1)][i].join(' '))+'</option>'}).join('')+'</select>'}
  function render(){var r=ed,h='<div class="in"><h2>✏️ Remix Studio</h2><div class="sm">Make your own Go Viral. Change anything, then play it or share it with friends. The original game stays the same.</div>';
    var L=list();
    if(L.length){h+='<div class="bx"><b>🎮 My remixes</b>';L.forEach(function(x){h+='<div class="rl"><b>'+esc(x.name)+'</b><button data-play="'+x.id+'">▶ Play</button><button class="alt" data-edit="'+x.id+'">✏️</button><button class="alt" data-del="'+x.id+'">🗑</button></div>'});h+='</div>'}
    h+='<div class="bx"><b>✨ Start from</b><div class="pre" style="margin-top:6px"><button class="alt" data-pre="-1">📣 Original</button>'+PRESETS.map(function(p,i){return '<button class="alt" data-pre="'+i+'">'+p.hero.a+' '+esc(p.name)+'</button>'}).join('')+'</div></div>';
    h+='<details open><summary>🏷️ Name and creator</summary>'+
      '<div class="ln"><span class="lb">Game name</span>'+inp('t',r.name,'name','My Go Viral',22)+'</div>'+
      '<div class="ln"><span class="lb">Video app</span>'+inp('t',r.app,'app','Buzzly',12)+'</div>'+
      '<div class="ln"><span class="lb">Your nickname</span>'+inp('t',r.by,'by','Nickname only',16)+'</div>'+
      creatorUI(r)+
      '<div class="sm" style="margin-bottom:8px">Nicknames only, please. No real names or schools.</div></details>';
    [['t','📌 Topic cards'],['s','🎬 Style cards'],['p','🎁 Prop cards']].forEach(function(g){h+='<details><summary>'+g[1]+'</summary>';
      r.cards[g[0]].forEach(function(c,i){h+='<div class="ln">'+inp('e',c[0],'cards.'+g[0]+'.'+i+'.0','',4)+inp('t',c[1],'cards.'+g[0]+'.'+i+'.1','',12)+'</div>'});h+='</details>'});
    h+='<details><summary>🤝 Creator friends</summary>';r.fr.forEach(function(f,i){h+='<div class="ln">'+inp('e',f[1],'fr.'+i+'.1','',4)+inp('t',f[0],'fr.'+i+'.0','',16)+'</div>'});h+='</details>';
    h+='<details><summary>🛍️ Brand deals</summary><div class="sm">Made-up brands only (they always show #ad).</div>';r.brands.forEach(function(b,i){h+='<div class="ln">'+inp('e',b[0],'brands.'+i+'.0','',4)+inp('t',b[1],'brands.'+i+'.1','',24)+'</div>'});h+='</details>';
    h+='<details><summary>🏠 Studios</summary><div class="sm">Name, wall color, floor color.</div>';r.sets.forEach(function(s,i){h+='<div class="ln">'+inp('t',s[0],'sets.'+i+'.0','',16)+colI(s[1],'sets.'+i+'.1')+colI(s[2],'sets.'+i+'.2')+'</div>'});h+='</details>';
    h+='<details><summary>🔍 Secret combos</summary><div class="sm">Pick the 3 cards that go viral together, and write a clue.</div>';
    r.combos.forEach(function(c,i){h+='<div class="bx" style="margin:6px 0"><div class="ln">'+inp('t',c[0],'combos.'+i+'.0','Combo name',18)+'</div><div class="ln">'+inp('t',c[1],'combos.'+i+'.1','Clue',60)+'</div>'+
      '<div class="ln">'+sel(c[2],'combos.'+i+'.2.t',D.TOP)+sel(c[3],'combos.'+i+'.3.s',D.STY)+sel(c[4],'combos.'+i+'.4.p',D.PRO)+'</div></div>'});h+='</details>';
    h+='<details><summary>🎉 Cheers</summary><div class="sm">What fans shout on your posts.</div>';r.cheers.forEach(function(c,i){h+='<div class="ln">'+inp('t',c,'cheers.'+i,'',12)+'</div>'});h+='</details>';
    h+='<details><summary>⚙️ Speed</summary>'+
      '<div class="ln"><span class="lb">Trend lasts</span><input type="range" min="20" max="180" step="10" data-f="speed.trend" value="'+r.speed.trend+'"><span class="sm" id="gvT">'+r.speed.trend+'s</span></div>'+
      '<div class="ln"><span class="lb">Post power</span><input type="range" min="0.5" max="3" step="0.25" data-f="speed.power" value="'+r.speed.power+'"><span class="sm" id="gvP">x'+r.speed.power+'</span></div>'+
      '<div class="ln"><span class="lb">Rest time</span><input type="range" min="5" max="30" step="1" data-f="speed.energy" value="'+r.speed.energy+'"><span class="sm" id="gvE">'+r.speed.energy+'s</span></div></details>';
    h+='<div class="bx"><b>💡 Want a totally new game?</b><div class="sm">Type any idea in <a href="/builder/" style="color:#3fe0ff">⚡ Game Spark Builder</a> and get your own game.</div></div>';
    h+='</div><div class="bar"><button class="alt" id="gvBack">↩ Original</button><button class="alt" id="gvShare">🔗 Share</button><button class="warm" id="gvPlay">▶ Play it!</button></div>';
    var w=document.getElementById('gvr');w.innerHTML=h;wire(w)}
  function creatorUI(r){if(!window.GVP||!r.hero.k)return '<div class="ln"><span class="lb">Creator</span>'+inp('e',r.hero.a,'hero.a','🦊',4)+colI(r.hero.c,'hero.c')+'</div>';
    var O=GVP.OPTS,k=r.hero.k,ks=function(lb,f,L){return '<div class="ln"><span class="lb">'+lb+'</span><select data-f="hero.k.'+f+'" data-n="1">'+L.map(function(v,i){return '<option value="'+i+'"'+(k[f]===i?' selected':'')+'>'+v+'</option>'}).join('')+'</select></div>'},
      tones=['Light','Fair','Medium','Tan','Brown','Deep'],hcs=['Black','Brown','Auburn','Blonde','Pink','Blue','Purple','Silver'],eyes=['Brown','Dark','Blue','Green'];
    return '<div class="ln"><span class="lb">Creator</span><img id="gvFace" src="'+GVP.portrait(k,64)+'" style="width:64px;height:64px;border-radius:50%"><span class="sm">Pick a look below. Buddy is an optional pet emoji.</span></div>'+
      ks('Skin','sk',tones)+ks('Hair','hs',O.HS)+ks('Hair color','hc',hcs)+ks('Eyes','ey',eyes)+ks('Outfit','ou',O.OU)+ks('Extra','ac',O.AC)+
      '<div class="ln"><span class="lb">Color</span>'+colI(k.oc,'hero.k.oc')+'<span class="lb" style="width:auto">Buddy</span>'+inp('e',r.hero.a,'hero.a','🐶',4)+'</div>'}
  function setF(path,v){var p=path.split('.');if(p[0]==='combos'&&p.length===4)p.pop();var o=ed;for(var i=0;i<p.length-1;i++)o=o[p[i]];o[p[p.length-1]]=v}
  function wire(w){w.querySelectorAll('[data-f]').forEach(function(e){var ev=e.tagName==='SELECT'||e.type==='color'?'change':'input';e.addEventListener(ev,function(){
      var f=e.dataset.f,v=e.value;if(e.type==='range'){v=+v;var m={'speed.trend':['gvT',v+'s'],'speed.power':['gvP','x'+v],'speed.energy':['gvE',v+'s']}[f];document.getElementById(m[0]).textContent=m[1]}
      if(f==='by')ls('goviral-nick',clean(v,16));if(e.dataset.n)v=+v;setF(f,v);if(f.indexOf('hero.k')===0&&window.GVP){ed.hero.c=ed.hero.k.oc;var im=document.getElementById('gvFace');if(im)im.src=GVP.portrait(ed.hero.k,64)}})});
    w.querySelectorAll('[data-pre]').forEach(function(b){b.onclick=function(){var i=+b.dataset.pre;var p=i<0?{}:JSON.parse(JSON.stringify(PRESETS[i]));
      ed=full(Object.assign(p,{id:uid(),by:ed.by,from:i<0?'':p.name}));if(i<0)ed.name=(ed.by?ed.by+"'s ":'My ')+'Go Viral';render();w.scrollTop=0}});
    w.querySelectorAll('[data-play]').forEach(function(b){b.onclick=function(){go(b.dataset.play)}});
    w.querySelectorAll('[data-edit]').forEach(function(b){b.onclick=function(){var x=list().find(function(r){return r.id===b.dataset.edit});if(x){ed=full(x);render();w.scrollTop=0}}});
    w.querySelectorAll('[data-del]').forEach(function(b){b.onclick=function(){if(b.dataset.ok){del(b.dataset.del);render()}else{b.dataset.ok=1;b.textContent='Sure?'}}});
    document.getElementById('gvBack').onclick=function(){if(ls(ACT)){ls(ACT,null);location.reload()}else close()};
    document.getElementById('gvPlay').onclick=function(){var r=keep();if(r)go(r.id)};
    document.getElementById('gvShare').onclick=function(){var r=keep();if(!r)return;var u=location.origin+location.pathname+'?remix='+enc(slim(r));
      var t='Play my Go Viral remix "'+r.name+'"!';
      if(navigator.share)navigator.share({title:r.name,text:t,url:u}).catch(function(){});
      else if(navigator.clipboard)navigator.clipboard.writeText(u).then(function(){flash('🔗 Link copied! Send it to a friend.')},function(){prompt('Copy this link',u)});
      else prompt('Copy this link',u)}}
  function flash(t){var b=document.getElementById('gvShare');if(!b)return;var o=b.textContent;b.textContent=t.slice(0,22);setTimeout(function(){b.textContent=o},2200)}
  function keep(){var r=sane(ed);if(!r)return null;if(!r.by||r.by==='a player')r.by=nick()||'a player';put(r);ed=full(r);return r}
  // only what differs from the original goes in a link (short links)
  function slim(r){var o={id:r.id,name:r.name,by:r.by,from:r.from,app:r.app,hero:r.hero,cards:{},fr:[],brands:[],sets:[],combos:[],cheers:[],speed:r.speed},rows={t:D.TOP,s:D.STY,p:D.PRO};
    ['t','s','p'].forEach(function(k){o.cards[k]=r.cards[k].map(function(c,i){var b=rows[k][i];return b&&c[0]===b[1]&&c[1]===b[2]?0:c})});
    o.fr=r.fr.map(function(f,i){var b=D.FR[i];return b&&f[0]===b[1]&&f[1]===b[2]?0:f});
    o.brands=r.brands.map(function(f,i){var b=D.BRANDS[i];return b&&f[0]===b[0]&&f[1]===b[1]?0:f});
    o.sets=r.sets.map(function(f,i){var b=D.SETS[i];return b&&f[0]===b[0]&&f[1]===b[1]&&f[2]===b[2]?0:f});
    o.combos=r.combos.map(function(f,i){var b=D.COMBOS[i];return b&&f[0]===b[1]&&f[1]===b[5]&&f[2]===b[2]&&f[3]===b[3]&&f[4]===b[4]?0:f});
    if(r.cheers.join('|')!==D.CHEERS.join('|'))o.cheers=r.cheers;return o}
  function go(id){ls(ACT,id);location.reload()}
  function open(){addCss();var w=document.getElementById('gvr');if(!w){w=document.createElement('div');w.id='gvr';document.body.appendChild(w)}
    var a=active();ed=full(a||{id:uid(),name:(nick()?nick()+"'s ":'My ')+'Go Viral'});render();w.style.display='block';w.scrollTop=0;try{history.pushState({gvr:1},'')}catch(e){}}
  function close(){var w=document.getElementById('gvr');if(w)w.style.display='none'}
  addEventListener('popstate',close);

  // offer a shared remix when the game opens from a link
  function offer(){if(!pending)return;addCss();var r=pending,x=document.createElement('div');x.id='gvrIn';
    x.innerHTML='<div class="b"><div style="font-size:44px">'+(window.GVP?'<img src="'+GVP.portrait(GVP.from(r.hero,r.id),80)+'" style="width:80px;height:80px;border-radius:50%">':esc((r.hero&&r.hero.a)||'📣'))+'</div><h2 style="margin:4px 0">'+esc(r.name)+'</h2><p>A Go Viral remix made by <b>'+esc(r.by)+'</b>.<br>Play it, then change it your way!</p>'+
      '<button id="gvIy">▶ Play this remix</button><button class="alt" id="gvIn">Not now</button></div>';
    document.body.appendChild(x);
    document.getElementById('gvIy').onclick=function(){var me=nick(),c=Object.assign({},r,{id:uid(),from:r.name+' by '+r.by});
      // a copy you can change; the maker's name stays as "from"
      if(me){c.by=me}put(sane(c));go(c.id)};
    document.getElementById('gvIn').onclick=function(){x.remove()}}

  window.GVR={active:active,apply:apply,open:open,offer:offer,snap:snap,esc:esc,list:list};
})();
