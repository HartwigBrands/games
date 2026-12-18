/* Anonymous play log for every game in this repo.
   One row per play session goes to our own sheet via /collect.js (Jotform "Game Play Log" until it's switched on) when the player
   leaves or switches away. Nothing personal: a random player id, device type, time played,
   and how far they got (plus the pilot name only if the player typed one). */
(function(){
  if(!window.HBcollect&&!document.querySelector('script[src$="collect.js"]')){var c=document.createElement('script');c.src='/collect.js';document.head.appendChild(c)}
  var FORM='263440850989065';
  var game=(location.pathname.match(/\/([a-z0-9-]+)\/(index\.html)?$/)||[])[1]||'hub';
  var ua=navigator.userAgent;
  var device=/Android/i.test(ua)?'Android':/iPhone|iPod/i.test(ua)?'iPhone':(/iPad/i.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1))?'iPad':/Mobi/i.test(ua)?'Other phone':'Computer';
  var pid;try{pid=localStorage.getItem('play-id');if(!pid){pid=Math.random().toString(36).slice(2,10);localStorage.setItem('play-id',pid)}}catch(e){pid='none'}
  var ver=(document.querySelector('script[data-version]')||{getAttribute:function(){return''}}).getAttribute('data-version')||'';
  var start=Date.now(),active=0,lastVis=document.hidden?0:Date.now();
  /* Stats for HB Admin's Stats tab (2026-12-12): first-play day on this device, where the player came from,
     installed app or browser, and counters other scripts bump (adboost.js: placeholder ad taps). All anonymous. */
  var first;try{first=localStorage.getItem('play-first');if(!first){first=new Date().toISOString().slice(0,10);localStorage.setItem('play-first',first)}}catch(e){first=''}
  var from=(function(){try{var r=document.referrer;if(!r)return 'direct';var u=new URL(r);if(u.host!==location.host)return 'other site';
    var m=u.pathname.match(/^\/([a-z0-9-]+)\//);return m?(m[1]===game?'same game':m[1]):'hub'}catch(e){return ''}})();
  var app=(function(){try{return(matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches||navigator.standalone)?'1':'0'}catch(e){return ''}})();
  /* HB Pass / Game Spark nickname on this device (2026-12-12, Gary: show names in HB Admin, not "iPhone player").
     Nickname only, the same one players already chose; no real names. */
  function nick(){try{var m=JSON.parse(localStorage.getItem('hb-me')||'null'),g=JSON.parse(localStorage.getItem('gb-me')||'null');
    return String((m&&m.nick)||(g&&g.nickname)||'').replace(/[<>]/g,'').slice(0,20)}catch(e){return ''}}
  var C={};window.HBtrack={bump:function(k){C[k]=(C[k]||0)+1}};

  function n(x){x=+x||0;if(x<1000)return String(Math.round(x*10)/10);var u=['K','M','B','T','Qa','Qi','Sx','Sp','Oc','No','Dc'],i=Math.floor(Math.log10(x)/3),m=x/Math.pow(10,i*3);if(m>=999.95){m/=1000;i++}i--;
    /* past Dc: aa, ab, ac... (Erik saw 8.9e+62Qi km in feedback, 2026-12-18) */
    return m.toFixed(1)+(i<u.length?u[i]:String.fromCharCode(97+Math.floor((i-u.length)/26)%26)+String.fromCharCode(97+(i-u.length)%26))}
  function stats(){var o={};try{
    if(!window.__S)return o;var S=window.__S();
    if(game==='scrap-rocket'){
      o.best=n(S.best)+' km';o.launches=S.launches||0;o.name=S.name||'';
      var G=window.__SR?window.__SR():{};try{o.site=G.SITES[S.site||0].name}catch(e){}
      try{var m=G.MS.filter(function(x){return S.best>=x[0]});o.ms=m.length?m[m.length-1][1]:'none yet'}catch(e){}
      o.prog='Program '+((S.programs||0)+1)+', '+(S.bp||0)+' blueprints, rocket tiers E'+S.slots.e+' F'+S.slots.f+' N'+S.slots.n+', tutorial step '+(S.tut||0);
    }else if(game==='night-market'){
      o.best=n(S.earned)+' coins earned';o.site='City '+((S.city||0)+1);o.ms=(S.stars||0)+' stars';
      o.prog=Object.keys(S.lv||{}).length+' stalls open, '+Object.keys(S.decor||{}).length+' decor';
    }else if(game==='deep-root'){
      o.best=Math.floor((S.best||0)/25)+' m best';o.site='Tree '+((S.trees||0)+1);o.ms=(S.seeds||0)+' seeds';
      o.prog=Object.keys(S.fossils||{}).length+' fossils, '+Object.keys(S.secrets||{}).length+' secrets, now '+Math.floor((S.depth||0)/25)+' m, leaves '+(S.leaves||0)+', tutorial step '+(S.tut||0);
    }else if(game==='critter-couture'){
      o.best=n(S.fame)+' fame';o.site='Season '+(S.season||1);o.ms=(S.trophies||0)+' trophies';o.launches=S.walks||0;
      o.prog=Object.keys(S.own||{}).length+' pieces, '+(S.models||1)+' models, '+(S.boxes||0)+' boxes, '+Object.keys(S.secrets||{}).length+' secrets, tutorial step '+(S.tut||0);
    }else if(game==='snack-raid'){
      o.best=n(S.best)+' best night';o.site='Camp '+((S.campMax||0)+1);o.ms=(S.stars||0)+' stars';o.launches=S.nights||0;
      o.prog='belly '+(S.belly||0)+', quiet '+(S.quiet||0)+', buddies '+(S.bud||0)+', bear '+(S.bear||0)+', '+Object.keys(S.secrets||{}).length+' secrets, tutorial step '+(S.tut||0);
    }else if(game==='pup-haven'){
      o.best=(S.homes||0)+' pups homed';o.site='Shelter '+((S.adoptDays||0)+1);o.ms=(S.stars||0)+' stars';
      o.prog=(S.pups||[]).length+' pups now, '+Object.keys(S.album||{}).length+' breeds, '+Object.values(S.rib||{}).reduce(function(a,b){return a+b},0)+' ribbons, '+Object.keys(S.secrets||{}).length+' secrets, goal '+(S.goal||0);
    }else if(game==='island-siege'){
      o.name=S.name||'';o.best=(S.wins||0)+' wins';o.site='Level '+(S.lv||1);o.ms=(S.cores||0)+' cores broken';o.launches=S.games||0;
      o.prog=(S.kos||0)+' knock-offs, '+(S.kills||0)+' beaten, '+(S.ideas||0)+' ideas sent, bots '+['easy','normal','hard'][S.skill||0]+', tutorial step '+(S.tut||0);
    }else if(game==='hollow-keepers'){
      o.best=n(S.total)+' glow';o.site='Grove '+((S.grove||0)+1);o.ms=(S.moons||0)+' moonstones';
      o.prog=(S.friends||[]).length+' friends, size '+(S.size||0)+', chapters '+(S.chapters||0)+', '+Object.keys(S.secrets||{}).length+' secrets, tutorial step '+(S.tut||0);
    }else if(game==='critter-cup'){
      o.best=n(S.total)+' coins';o.site='League '+((S.leagueMax||0)+1);o.ms=(S.stars||0)+' medals';o.launches=S.races||0;
      o.prog='racer '+(S.racer||'pup')+', shoes '+(S.shoes||0)+', coach '+(S.coach||0)+', '+Object.keys(S.secrets||{}).length+' secrets, tutorial step '+(S.tut||0);
    }else if(game==='tide-pop'){
      o.best='Level '+(S.best||1);o.site='Season '+(S.season||1);o.ms=(S.starsAll||0)+' stars';o.launches=S.plays||0;
      o.prog=Object.keys(S.crit||{}).length+' critters, '+Object.keys(S.reef||{}).length+' reef builds, '+Object.keys(S.secrets||{}).length+' secrets, streak '+(S.streak||0)+', wins '+(S.wins||0)+', tutorial step '+(S.tut||0);
    }else if(game==='go-viral'){
      o.name=S.name||'';o.best=n(S.total)+' fans';o.site='Channel '+((S.rebrands||0)+1);o.ms=(S.stars||0)+' stars';o.launches=S.posts||0;
      o.prog='studio '+((S.up||{}).set||0)+', crew '+Object.values(S.crew||{}).reduce(function(a,b){return a+b},0)+', '+Object.keys(S.found||{}).length+' combos, '+(S.deals||0)+' deals, '+(S.collabs||0)+' collabs, goal '+(S.q||0);
    }else if(game==='turtle-town'){
      o.best=n(S.total)+' coins';o.site='Sea '+((S.seas||0)+1);o.ms=(S.pearls||0)+' pearls';o.launches=S.scouts||0;
      o.prog='shell '+(S.shell||0)+', '+Object.keys(S.vis||{}).length+' visitors, '+Object.keys(S.found||{}).length+' places, '+Object.keys(S.secrets||{}).length+' secrets, '+(S.cards||[]).length+' postcards, quest '+(S.q||0);
    }else if(game==='lighthouse'){
      o.best=n(S.earned)+' coins earned';o.site='Coast '+((S.coast||0)+1);o.ms=(S.charts||0)+' charts';
      o.prog=Object.keys(S.up||{}).length+' upgrades, streak '+(S.streak||0);
    }
  }catch(e){}return o}

  /* HB Arcade high-score wall (/arcade/, Gary 2026-12-13): one best-score number per game, kept on this phone
     (hb-arcade-me) and sent as q23 with each play row. q24 = 1 when the player hid their nickname from HB boards. */
  var ARC={'scrap-rocket':function(S){return S.best},'night-market':function(S){return S.earned},'deep-root':function(S){return Math.floor((S.best||0)/25)},
    'critter-couture':function(S){return S.fame},'snack-raid':function(S){return S.best},'pup-haven':function(S){return S.homes},'island-siege':function(S){return S.wins},
    'hollow-keepers':function(S){return S.total},'critter-cup':function(S){return S.total},'tide-pop':function(S){return S.best},'go-viral':function(S){return S.total},
    'turtle-town':function(S){return S.total},'lighthouse':function(S){return S.earned}};
  function arcScore(){try{if(!ARC[game]||!window.__S)return '';var v=Math.floor(+ARC[game](window.__S())||0);if(!(v>0)||!isFinite(v))return '';
    var me=JSON.parse(localStorage.getItem('hb-arcade-me')||'{}');if(!me[game]||v>me[game].v){me[game]={v:v,at:Date.now()};localStorage.setItem('hb-arcade-me',JSON.stringify(me))}return v}catch(e){return ''}}
  function hidden(){try{return(JSON.parse(localStorage.getItem('hb-level')||'{}').hide)?'1':''}catch(e){return ''}}
  setInterval(arcScore,20000);

  function send(){
    if(lastVis){active+=Date.now()-lastVis;lastVis=0}
    if(active<10000)return; // skip quick bounces
    var s=stats(),v={},q=function(id,x){v['q'+id+'_f']=x==null?'':String(x)};
    q(2,game);q(3,device);q(4,pid);q(5,s.name||'');q(6,new Date(start).toISOString().replace('T',' ').slice(0,16)+' UTC');
    q(7,(active/60000).toFixed(1));q(8,s.best||'');q(9,s.site||'');q(10,s.ms||'');q(11,s.launches==null?'':s.launches);q(12,s.prog||'');q(13,ver);
    q(14,from);q(15,app);q(16,C.ad||0);q(17,window.HB&&HB.boost?Math.round((HB.boost()-1)*100):'');q(18,first);q(19,nick());
    /* HB Level (2026-12-12): player level, total XP and day streak from /level.js, for HB Admin and the anonymous rank spread */
    try{if(window.HBL){var li=HBL.info();q(20,li.lv);q(21,li.xp);q(22,li.streak)}}catch(e){}
    q(23,arcScore());q(24,hidden());
    if(window.HBcollect)HBcollect.send('play',v);else{var f=new FormData();f.append('formID',FORM);f.append('simple_spc',FORM+'-'+FORM);Object.keys(v).forEach(function(k){f.append(k,v[k])});try{navigator.sendBeacon('https://submit.jotform.com/submit/'+FORM,f)}catch(e){}}
    active=0;start=Date.now();C={};from='same game';
  }
  /* "Playing now" heartbeat for HB Admin: on open and every 60s while visible. Sheet only, never Jotform. */
  var sess=0,sessVis=document.hidden?0:Date.now();
  function beat(){
    if(document.hidden||!window.HBcollect||!HBcollect.usesSheet('live'))return;
    var s=stats(),mins=(sess+(sessVis?Date.now()-sessVis:0))/60000;
    HBcollect.send('live',{q2_id:pid,q3_name:s.name||'',q4_game:game,q5_title:document.title,q6_ver:ver,q7_screen:'',q8_device:device,q9_mins:mins.toFixed(1)});
  }
  /* Feedback auto-fill (2026-12-12): /feedback/ reads this so players only tap stars and type one note. */
  function ctx(){if(game==='hub'||game==='feedback')return;try{var s=stats(),mins=(sess+(sessVis?Date.now()-sessVis:0))/60000;
    localStorage.setItem('fb-ctx:'+game,JSON.stringify({ver:ver,mins:+mins.toFixed(1),best:s.best||'',name:s.name||'',at:Date.now()}))}catch(e){}}
  setTimeout(beat,3000);setInterval(beat,60000);setInterval(ctx,20000);setTimeout(ctx,3000);
  document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href*="/feedback/"]');if(a)ctx()},true);
  document.addEventListener('visibilitychange',function(){if(document.hidden){if(sessVis){sess+=Date.now()-sessVis;sessVis=0}}else{sessVis=Date.now();beat()}});
  document.addEventListener('visibilitychange',function(){if(document.hidden)send();else{lastVis=Date.now();start=Date.now()}});
  window.addEventListener('pagehide',function(){if(!document.hidden)send()});
  /* Quick vote (player data insights): after 5 minutes of real play, ask once a day per game
     "Play again tomorrow? 👍 👎". One tap, no typing. Goes to the sheet as a feedback row named "Quick vote". */
  (function(){
    if(game==='hub'||game==='admin'||game==='builder'||game==='feedback')return;
    var day=new Date().toISOString().slice(0,10),K='hb-vote:'+game;
    try{if(localStorage.getItem(K)===day)return}catch(e){return}
    var played=0,t0=document.hidden?0:Date.now();
    document.addEventListener('visibilitychange',function(){if(document.hidden){if(t0){played+=Date.now()-t0;t0=0}}else t0=Date.now()});
    var iv=setInterval(function(){var m=played+(t0?Date.now()-t0:0);if(m<300000)return;clearInterval(iv);show()},15000);
    function show(){
      var b=document.createElement('div');
      b.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:calc(64px + env(safe-area-inset-bottom));z-index:60;background:#111d;color:#fff;border:1px solid #fff4;border-radius:22px;padding:6px 8px 6px 14px;font:700 14px system-ui,sans-serif;display:flex;gap:6px;align-items:center;box-shadow:0 4px 14px #0008';
      b.innerHTML='Play again tomorrow? <button data-v="yes">👍</button><button data-v="no">👎</button><button data-v="x" aria-label="Close">✕</button>';
      [].forEach.call(b.querySelectorAll('button'),function(x){x.style.cssText='border:0;background:#fff2;color:#fff;border-radius:16px;padding:6px 10px;font:16px system-ui';x.onclick=function(){
        var v=x.getAttribute('data-v');try{localStorage.setItem(K,day)}catch(e){}
        if(v!=='x'&&window.HBcollect)HBcollect.send('feedback',{'q2_name[first]':'Quick vote','q2_name[last]':'',q3_game:document.title,q4_rating:'',q5_fun:v==='yes'?'Quick vote: yes, would play again tomorrow':'',q6_slow:v==='no'?'Quick vote: no, would not play again tomorrow':'',q7_bugs:'',q8_best:(stats().best||''),q9_device:device});
        b.innerHTML=v==='x'?'':'Thanks! 🙌';setTimeout(function(){b.remove()},v==='x'?0:1200)}});
      document.body.appendChild(b);setTimeout(function(){if(b.parentNode)b.remove()},20000)}
  })();
})();
