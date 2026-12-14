/* HB Level: one player level + rank across every HB game (Gary, 2026-12-12: "like Wordle, a level the player keeps
   raising, so it's a stat and a challenge to be the highest rank").
   Loaded by /hb.js on every HB page (and directly on /feedback/). Free: localStorage + the HB Pass sync on our collector.
   XP comes from real play only, with daily caps so idling or leaving a game open does nothing:
     - Active play: 1 XP per minute with 3+ taps in it. Max 20 a day per game, 60 a day in all.
     - Daily check-in (2 active minutes): 15 XP + 3 per streak day (max +30). Streak goals 3/7/14/30/60/100 days pay extra.
     - First 3 minutes in a game you never played: 40 XP.
     - New record in a game (25%+ past your best): 10 XP, 3 a day. Big move (new city, tree, program...): 25 XP, 3 a day.
     - Daily challenge (rotates each day): 30 XP. Feedback or a quick vote: 15 XP, 2 a day.
   Levels: Lv n -> n+1 needs 50 + 10*(n-1) XP. Rank titles every few levels, rewards are hero looks, frames and a
   small HB Boost (+1% per 5 levels, max +10%). Never pay-to-win; nothing is bought.
   Leaderboard: HB Pass players (nickname only, opt out any time) via collector action=board. Kids: nickname only.
   API: HBL.level(), HBL.xp(), HBL.info(), HBL.event(kind) kinds pb|big|win|fb, HBL.open(tab), HBL.unlocked(kind,v),
        HBL.boost() (fraction), HBL.frame() (hero ring css), HBL.packet()/merge(o) (HB Pass sync), HBL.badgeHTML(). */
(function(){
  if(window.HBL)return;
  var d=document,KEY='hb-level';
  var HERE=(location.pathname.split('/')[1]||'').toLowerCase(),HUB=!HERE||HERE==='index.html',GAME=!HUB&&!/^(feedback|admin|privacy|store)$/.test(HERE);
  function ls(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem(k));localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}}
  function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  var pid;try{pid=localStorage.getItem('play-id');if(!pid){pid=Math.random().toString(36).slice(2,10);localStorage.setItem('play-id',pid)}}catch(e){pid='dev'}
  function today(){var t=new Date();return Math.floor((t.getTime()-t.getTimezoneOffset()*60000)/864e5)}

  // ---------- ladder ----------
  var RANKS=[[1,'Fresh Spark','✨','#9aa4b2'],[3,'Button Tapper','👆','#b9e4ff'],[5,'Game Hopper','🐸','#7dff9b'],[8,'Combo Crafter','🧩','#6bc5ff'],
    [12,'Record Breaker','🏅','#cd7f32'],[16,'Boss Beater','⚔️','#ff9f43'],[20,'Arcade Ace','🕹️','#c38bff'],[25,'Star Player','🌟','#ffd166'],
    [30,'Legend','🦁','#ff6b81'],[40,'Mythic','🐉','#2ee6c8'],[50,'Cosmic','🪐','#a98bff'],[75,'Galaxy Brain','🌌','#5ad1ff'],[100,'HB Grand Master','👑','#ffd700']];
  var REWARDS=[[2,'hat','🔥','Fire hat for your hero'],[3,'color','#f2c14e','Gold hero color'],[4,'hero','🦁','Lion hero'],
    [5,'frame','bronze','Bronze frame + 1% HB Boost'],[6,'hat','💎','Diamond hat'],[8,'hero','🐉','Dragon hero'],
    [10,'frame','silver','Silver frame + 2% HB Boost'],[12,'hat','🪐','Planet hat'],[14,'color','#2ee6c8','Mint hero color'],
    [15,'boost','3','3% HB Boost'],[16,'hero','🦚','Peacock hero'],[20,'frame','gold','Gold frame + 4% HB Boost'],
    [25,'hat','🌈','Rainbow hat + 5% HB Boost'],[30,'frame','rainbow','Rainbow frame + 6% HB Boost'],[35,'color','#ff4fd8','Neon pink hero color'],
    [40,'hat','🔱','Trident hat + 8% HB Boost'],[50,'frame','cosmic','Cosmic glow frame + 10% HB Boost'],[75,'hero','🦄','Golden unicorn hero'],[100,'hat','👑','Grand Master crown']];
  var FRAMES={bronze:'0 0 0 3px #cd7f32',silver:'0 0 0 3px #d8dde6',gold:'0 0 0 3px #ffd166,0 0 10px #ffd16699',
    rainbow:'0 0 0 2px #ff6b81,0 0 0 4px #ffd166,0 0 0 6px #6bc5ff',cosmic:'0 0 0 2px #fff,0 0 0 5px #a98bff,0 0 16px #5ad1ff'};
  function need(n){return 50+10*(n-1)}
  function lvOf(x){var n=1;while(x>=need(n)&&n<999){x-=need(n);n++}return{lv:n,into:x,need:need(n)}}
  function rankOf(lv){var r=RANKS[0];RANKS.forEach(function(x){if(lv>=x[0])r=x});return r}
  function nextRank(lv){return RANKS.filter(function(x){return x[0]>lv})[0]||null}
  function nextReward(lv){return REWARDS.filter(function(x){return x[0]>lv})[0]||null}
  function boostPct(lv){return lv>=50?10:lv>=40?8:Math.min(6,Math.floor(lv/5))}

  // ---------- state ----------
  var L=ls(KEY)||{};L.dev=L.dev||{};L.days=L.days||[];L.tried=L.tried||{};L.rec=L.rec||{};L.best=L.best||0;
  function T(){var n=today();if(!L.t||L.t.d!==n)L.t={d:n,tm:{},g:{},min:0,pb:0,big:0,fb:0,ch:0,ci:0,close:0};return L.t}
  var dirty=0;function save(){ls(KEY,L);dirty=1}
  function capDev(){var lim=400*(L.days.length+1);Object.keys(L.dev).forEach(function(k){L.dev[k]=Math.max(0,Math.min(lim,Math.floor(+L.dev[k]||0)))})}
  function xp(){var s=0;Object.keys(L.dev).forEach(function(k){s+=+L.dev[k]||0});return s}
  function streak(){var s=L.days.slice().sort(function(a,b){return b-a}),n=today();if(!s.length||s[0]<n-1)return 0;var c=1;for(var i=1;i<s.length;i++){if(s[i]===s[i-1]-1)c++;else if(s[i]!==s[i-1])break}return c}
  function info(){var x=xp(),o=lvOf(x),r=rankOf(o.lv);return{xp:x,lv:o.lv,into:o.into,need:o.need,left:o.need-o.into,rank:r[1],icon:r[2],color:r[3],
    next:nextRank(o.lv),reward:nextReward(o.lv),streak:streak(),best:Math.max(L.best||0,streak()),boost:boostPct(o.lv)}}

  // ---------- earning ----------
  var queue=[];
  function add(n,why,big){if(n<=0)return;var was=info().lv;L.dev[pid]=(L.dev[pid]||0)+n;capDev();save();var now=info();
    if(now.lv>was)levelUp(was,now);else if(big)pop('+'+n+' XP · '+why);
    else if(!T().close&&now.left<=Math.max(8,Math.round(now.need*.15))){T().close=1;save();pop('So close! '+now.left+' XP to Level '+(now.lv+1))}
    drawAll()}
  var CH=[['Play 2 different HB games',function(t){return Object.keys(t.g).length},2],['Play 10 minutes today',function(t){return t.min},10],
    ['Set a new record in any game',function(t){return t.pb},1],['Play 3 different HB games',function(t){return Object.keys(t.g).length},3],
    ['Play 15 minutes today',function(t){return t.min},15],['Send a quick vote or feedback',function(t){return t.fb},1],['Make a big move in any game',function(t){return t.big},1]];
  function chal(){var t=T(),c=CH[t.d%CH.length],v=Math.min(c[2],c[1](t));return{name:c[0],have:v,want:c[2],done:!!t.ch}}
  function checkChal(){var t=T(),c=chal();if(!t.ch&&c.have>=c.want){t.ch=1;save();add(30,'Daily challenge done! '+c.name,1)}}
  function checkIn(){var t=T();if(t.ci||t.min<2)return;t.ci=1;if(L.days.indexOf(t.d)<0)L.days.push(t.d);L.days=L.days.sort(function(a,b){return a-b}).slice(-90);
    var s=streak();if(s>(L.best||0))L.best=s;save();var bonus=Math.min(30,3*(s-1));
    add(15+bonus,s>1?'🔥 '+s+' day streak!':'Daily check-in',1);
    var goals={3:25,7:50,14:100,30:200,60:300,100:500};if(goals[s]&&!(L.sg||{})[s]){L.sg=L.sg||{};L.sg[s]=1;add(goals[s],'🔥 '+s+'-day streak goal!',1)}}
  var taps=0;['pointerdown','keydown'].forEach(function(e){d.addEventListener(e,function(){taps++},{passive:true,capture:true})});
  if(GAME)setInterval(function(){var t=T();if(d.hidden||taps<3){taps=0;return}taps=0; // a minute only counts with 3+ taps in it
    t.min++;t.g[HERE]=1;var all=0;Object.keys(t.tm).forEach(function(k){all+=t.tm[k]});
    if((t.tm[HERE]||0)<20&&all<60){t.tm[HERE]=(t.tm[HERE]||0)+1;add(1,'')}
    var tr=L.tried[HERE]=(L.tried[HERE]||0)+1;if(tr===3)add(40,'New game tried!',1);
    save();checkIn();checkChal()},60000);

  // records and big moves, read from each game's save state (window.__S) without touching the games
  var REC={'scrap-rocket':['best','programs'],'night-market':['earned','city'],'deep-root':['best','trees'],'critter-couture':['fame','season'],
    'snack-raid':['best','campMax'],'pup-haven':['homes','stars'],'island-siege':['wins','lv'],'hollow-keepers':['total','grove'],
    'critter-cup':['total','leagueMax'],'turtle-town':['total','seas'],'go-viral':['total','rebrands'],'lighthouse':['earned','coast']};
  function event(k){var t=T();
    if(k==='pb'){t.pb++;save();if(t.pb<=3)add(10,'🏅 New record!',1)}
    else if(k==='big'||k==='win'){t.big++;save();if(t.big<=3)add(25,k==='win'?'🏆 Big win!':'🚀 Big move!',1)}
    else if(k==='fb'){t.fb++;save();if(t.fb<=2)add(15,'Thanks for the feedback!',1)}
    checkChal()}
  if(REC[HERE])setInterval(function(){if(d.hidden||!window.__S)return;var S;try{S=window.__S()}catch(e){return}if(!S)return;
    var m=REC[HERE],v=+S[m[0]]||0,s=+S[m[1]]||0,r=L.rec[HERE];
    if(!r){L.rec[HERE]={v:v,s:s};save();return}
    if(v>r.v*1.25&&v>=r.v+1){r.v=v;save();event('pb')}else if(v>r.v){r.v=v;save()}
    if(s>r.s){r.s=s;save();event('big')}},30000);
  // feedback and quick votes count, wherever they're sent from
  (function hook(n){var C=window.HBcollect;if(!C){if(n<40)setTimeout(function(){hook(n+1)},500);return}if(C._lv)return;C._lv=1;var o=C.send;
    C.send=function(src){if(src==='feedback')try{event('fb')}catch(e){}return o.apply(C,arguments)}})(0);

  // ---------- HB Pass sync (hb.js calls these) ----------
  function packet(nick){var i=info();return{dev:L.dev,days:L.days.slice(-60),best:i.best,b:L.hide?0:1,n:L.hide?'':String(nick||'').replace(/[<>"'&]/g,'').slice(0,14),x:i.xp,s:i.streak}}
  function merge(o){if(!o||typeof o!=='object')return false;var ch=false,was=info().lv;
    Object.keys(o.dev||{}).slice(0,8).forEach(function(k){var v=+o.dev[k]||0;if(v>(+L.dev[k]||0)){L.dev[k]=v;ch=true}});
    (o.days||[]).forEach(function(x){x=+x;if(x>0&&L.days.indexOf(x)<0){L.days.push(x);ch=true}});
    if((+o.best||0)>(L.best||0)){L.best=+o.best;ch=true}
    if(ch){L.days.sort(function(a,b){return a-b});L.days=L.days.slice(-90);capDev();save();drawAll();if(info().lv>was)pop('⬆️ Your level came over from your other phone: Level '+info().lv)}return ch}

  // ---------- UI ----------
  var css=d.createElement('style');
  css.textContent=
   '.hbl-pill{position:absolute;left:50%;bottom:-9px;transform:translateX(-50%);min-width:26px;height:15px;border-radius:8px;font:800 10px/15px system-ui;color:#1a0d05;padding:0 4px;box-shadow:0 1px 4px #0008;white-space:nowrap;pointer-events:none}'+
   '.hbl-card{display:block;width:100%;text-align:left;background:linear-gradient(135deg,#2b1a3a,#1a2440);border:1px solid #5b4a8a;border-radius:14px;padding:10px 12px;margin-bottom:10px;color:#f3ecff;font:14px/1.3 system-ui,sans-serif;cursor:pointer;box-sizing:border-box}'+
   '.hbl-row{display:flex;align-items:center;gap:10px}.hbl-badge{flex:none;position:relative;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;font:900 17px system-ui;color:#1a0d05;box-shadow:inset 0 -4px 0 #0003,0 0 0 3px #ffffff30}'+
   '.hbl-badge small{position:absolute;bottom:-6px;right:-6px;font-size:16px}.hbl-t{flex:1;min-width:0}.hbl-t b{display:block;font-size:15px}.hbl-t span{font-size:12px;color:#cbbfe8}'+
   '.hbl-bar{height:10px;border-radius:6px;background:#0006;overflow:hidden;margin:8px 0 4px}.hbl-bar i{display:block;height:100%;border-radius:6px;background:linear-gradient(90deg,#7dff9b,#ffd166);transition:width .6s}'+
   '.hbl-bar.close i{animation:hblGlow 1s ease-in-out infinite alternate}@keyframes hblGlow{to{filter:brightness(1.5);box-shadow:0 0 10px #ffd166}}'+
   '.hbl-sub{display:flex;justify-content:space-between;font-size:12px;color:#cbbfe8;gap:8px}.hbl-ch{margin-top:8px;background:#0003;border-radius:10px;padding:6px 8px;font-size:12px;display:flex;gap:8px;align-items:center}'+
   '.hbl-ch .hbl-bar{flex:1;height:7px;margin:0}.hbl-ch.done{color:#7dff9b}'+
   '.hbl-wrap{position:fixed;inset:0;z-index:10003;background:#000a;display:none;align-items:flex-end;justify-content:center}.hbl-wrap.on{display:flex}'+
   '.hbl-sheet{background:#17122a;color:#f3ecff;border:1px solid #5b4a8a;border-bottom:0;border-radius:18px 18px 0 0;width:100%;max-width:480px;max-height:88dvh;overflow-y:auto;padding:14px 14px calc(16px + env(safe-area-inset-bottom));font:15px/1.35 system-ui,sans-serif;box-sizing:border-box}'+
   '.hbl-top{display:flex;align-items:center;gap:8px;margin-bottom:10px}.hbl-top h2{margin:0;font-size:20px;flex:1;color:#ffd9a8}.hbl-x{border:0;background:none;color:#f3ecff;font-size:24px;padding:4px 8px}'+
   '.hbl-tabs{display:flex;gap:6px;margin:4px 0 10px}.hbl-tabs button{flex:1;border:1px solid #5b4a8a;background:#241b3d;color:#f3ecff;border-radius:10px;font:700 13px system-ui;padding:8px 4px}.hbl-tabs button.on{background:#f2c14e;color:#1a0d05;border-color:#f2c14e}'+
   '.hbl-li{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:10px;background:#241b3d;margin-bottom:6px;font-size:14px}.hbl-li.me{outline:2px solid #f2c14e}.hbl-li.lock{opacity:.5}'+
   '.hbl-li .n{width:26px;text-align:center;font-weight:800;color:#ffd166}.hbl-li .e{font-size:22px;width:30px;text-align:center}.hbl-li .w{flex:1;min-width:0}.hbl-li .w small{display:block;color:#cbbfe8;font-size:12px}.hbl-li .r{font-weight:800}'+
   '.hbl-ways{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}.hbl-ways div{background:#241b3d;border-radius:10px;padding:7px 8px;font-size:12px}.hbl-ways b{display:block;font-size:14px;color:#7dff9b}'+
   '.hbl-opt{display:flex;align-items:center;gap:8px;font-size:13px;color:#cbbfe8;margin:10px 2px}.hbl-dim{color:#cbbfe8;font-size:13px;text-align:center;padding:10px}'+
   '.hbl-up{position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:10004;background:radial-gradient(circle at 50% 30%,#3b2a66,#17122a);border:2px solid #ffd166;border-radius:22px;padding:18px 22px;text-align:center;color:#fff;font:15px/1.35 system-ui,sans-serif;box-shadow:0 10px 40px #000a,0 0 30px #ffd16655;animation:hblPop .45s cubic-bezier(.2,1.6,.4,1);width:min(320px,86vw);box-sizing:border-box}'+
   '@keyframes hblPop{from{transform:translateX(-50%) scale(.3);opacity:0}}.hbl-up .hbl-badge{width:74px;height:74px;font-size:28px;margin:0 auto 8px}.hbl-up h3{margin:0 0 2px;font-size:24px;color:#ffd166}.hbl-up p{margin:4px 0;color:#e8defc}'+
   '.hbl-toast{position:fixed;left:50%;top:calc(110px + env(safe-area-inset-top));transform:translateX(-50%);z-index:10002;background:#2b1a3a;color:#f3ecff;border:1px solid #8a6cff;font:700 14px/1.3 system-ui,sans-serif;padding:9px 14px;border-radius:14px;max-width:90vw;width:max-content;box-shadow:0 4px 14px #0008;animation:hblPop .3s ease-out}'+
   '.hbl-hub{max-width:520px;margin:0 auto 14px}';
  (d.head||d.documentElement).appendChild(css);

  function badgeHTML(px,i){i=i||info();px=px||46;return '<span class="hbl-badge" style="width:'+px+'px;height:'+px+'px;font-size:'+Math.round(px*.37)+'px;background:'+i.color+'">'+i.lv+'<small>'+i.icon+'</small></span>'}
  function barHTML(i){var p=Math.round(i.into/i.need*100),close=i.left<=Math.max(8,Math.round(i.need*.15));return '<div class="hbl-bar'+(close?' close':'')+'"><i style="width:'+Math.max(3,p)+'%"></i></div>'}
  function cardHTML(){var i=info(),c=chal(),close=i.left<=Math.max(8,Math.round(i.need*.15));
    return '<div class="hbl-row">'+badgeHTML(46,i)+'<div class="hbl-t"><b>Level '+i.lv+' · '+esc(i.rank)+'</b><span>'+(i.streak?'🔥 '+i.streak+' day streak · ':'')+'🏆 Tap for rankings</span></div></div>'+
      barHTML(i)+'<div class="hbl-sub"><span>'+(close?'So close! ':'')+i.left+' XP to Level '+(i.lv+1)+'</span><span>'+(i.reward?'Lv '+i.reward[0]+': '+esc(i.reward[3].split(' +')[0]):'')+'</span></div>'+
      '<div class="hbl-ch'+(c.done?' done':'')+'">'+(c.done?'✅':'🎯')+' <span>'+esc(c.name)+'</span><div class="hbl-bar"><i style="width:'+Math.round(c.have/c.want*100)+'%"></i></div><span>'+(c.done?'+30':c.have+'/'+c.want)+'</span></div>'}
  var cards=[];
  function card(el){if(!el)return;if(cards.indexOf(el)<0){cards.push(el);el.addEventListener('click',function(){open('me')})}el.className='hbl-card';el.innerHTML=cardHTML()}
  var pills=[];
  function pill(btn){if(!btn)return;var p=btn.querySelector('.hbl-pill');if(!p){p=d.createElement('span');p.className='hbl-pill';btn.appendChild(p)}if(pills.indexOf(btn)<0)pills.push(btn);var i=info();p.style.background=i.color;p.textContent='Lv '+i.lv}
  function drawAll(){cards.forEach(function(el){if(el.isConnected)el.innerHTML=cardHTML()});pills.forEach(pill);if(wrap&&wrap.classList.contains('on'))fill()}

  function pop(msg){(function show(){if(d.querySelector('dialog[open],.upd-wrap,.hbl-up'))return setTimeout(show,900);if(!d.body)return setTimeout(show,500);
    var t=d.createElement('div');t.className='hbl-toast';t.textContent=msg;d.body.appendChild(t);setTimeout(function(){t.remove()},3800)})()}
  function levelUp(was,i){var got=REWARDS.filter(function(r){return r[0]>was&&r[0]<=i.lv}),rk=RANKS.filter(function(r){return r[0]>was&&r[0]<=i.lv}).pop(),nx=i.reward;
    (function show(){if(!d.body||d.querySelector('dialog[open],.upd-wrap,.hbl-up'))return setTimeout(show,900);
      var u=d.createElement('div');u.className='hbl-up';
      u.innerHTML=badgeHTML(74,i)+'<h3>Level '+i.lv+'!</h3>'+(rk?'<p>New rank: <b>'+esc(rk[2]+' '+rk[1])+'</b></p>':'<p>'+esc(i.icon+' '+i.rank)+'</p>')+
        got.map(function(r){return '<p>🎁 Unlocked: <b>'+esc((r[1]==='hero'||r[1]==='hat'?r[2]+' ':'')+r[3])+'</b></p>'}).join('')+
        (nx?'<p style="font-size:13px;color:#cbbfe8">Next at Level '+nx[0]+': '+esc(nx[3])+'</p>':'');
      d.body.appendChild(u);var x=u.getBoundingClientRect();
      try{if(window.HBFX){HBFX.sfx&&HBFX.sfx('win');HBFX.confetti&&HBFX.confetti();HBFX.ring&&HBFX.ring(x.left+x.width/2,x.top+50)}}catch(e){}
      var gone=function(){u.remove()};u.onclick=gone;setTimeout(gone,4200)})()}

  // rankings / rewards / how-to sheet
  var wrap,sheet,tab='me',BOARD=null,boardAt=0;
  var COL=function(){return (window.HBcollect&&HBcollect.url)||'https://script.google.com/macros/s/AKfycbxsiTSM1IgCLcqzo4pVlKYNQQCeCy4KhI3GWFUHaASggJOnXzRgQmq61OKS0-H4ctNq/exec'};
  function me(){var m=ls('hb-me');return m&&m.nick?m:null}
  /* one retry on a slow or failed call; a failed load is tried again the next time the board opens (2026-12-13) */
  function loadBoard(){if(BOARD&&!BOARD.err&&Date.now()-boardAt<120000)return;if(loadBoard.busy)return;loadBoard.busy=1;boardAt=Date.now();if(BOARD&&BOARD.err)BOARD=null;var i=info();
    function get(){return fetch(COL(),{method:'POST',body:new URLSearchParams({action:'board',x:String(i.xp),s:String(i.streak)})}).then(function(r){return r.json()}).then(function(j){if(!j||!j.ok)throw 0;return j})}
    get().catch(function(){return new Promise(function(r){setTimeout(r,2000)}).then(get)})
      .then(function(j){BOARD=j}).catch(function(){BOARD={err:1}}).then(function(){loadBoard.busy=0;fill()})}
  function rowHTML(n,e,name,sub,right,mine){return '<div class="hbl-li'+(mine?' me':'')+'"><span class="n">'+n+'</span><span class="e">'+e+'</span><div class="w">'+name+'<small>'+sub+'</small></div><span class="r">'+right+'</span></div>'}
  function boardHTML(kind){var i=info(),m=me(),nick=m?String(m.nick).slice(0,14).toLowerCase():'';
    if(!BOARD)return '<div class="hbl-dim">Loading the top players…</div>';
    if(BOARD.err)return '<div class="hbl-dim">Couldn\'t reach the leaderboard right now. Close this and open it again in a minute. Your level is saved.</div>';
    var list=(kind==='streak'?BOARD.streak:BOARD.top)||[],h='',mine=false,above=null;
    list.forEach(function(p,k){var isMe=nick&&String(p.n).toLowerCase()===nick;if(isMe)mine=true;if(!mine&&!isMe)above=p;var r=rankOf(p.lv);
      h+=rowHTML(k+1,esc(p.h||r[2]),esc(p.n),esc(r[2]+' '+r[1]),kind==='streak'?'🔥 '+p.s:'Lv '+p.lv,isMe)});
    var you=kind==='streak'?BOARD.meS:BOARD.me;
    if(!mine)h+=rowHTML(you?'#'+you:'·',hbHero()||i.icon,m?esc(m.nick)+' (you)':'You',m?(L.hide?'Hidden from the board':esc(i.icon+' '+i.rank)):'Sign in with HB Pass to join',kind==='streak'?'🔥 '+i.streak:'Lv '+i.lv,true);
    var gap='';if(!mine&&above&&kind!=='streak'){var need=Math.max(1,(above.x||0)-i.xp+1);gap='<div class="hbl-dim">'+(need<=60?'So close! ':'')+need+' XP to pass '+esc(above.n)+'</div>'}
    return (BOARD.players?'<div class="hbl-dim" style="padding:0 0 8px">'+BOARD.players+' HB players ranked</div>':'')+(h||'<div class="hbl-dim">No one on the board yet. Be the first!</div>')+gap+
      '<label class="hbl-opt"><input type="checkbox" data-hide '+(L.hide?'':'checked')+'> Show my nickname on the board</label>'}
  function hbHero(){try{var h=window.HB&&HB.hero&&HB.hero();return h?esc(h.a):''}catch(e){return ''}}
  function meHTML(){var i=info();
    return '<div class="hbl-card" style="cursor:default">'+cardHTML()+'</div>'+
      '<div class="hbl-ways"><div><b>+1 XP</b>each minute you play (with taps)</div><div><b>+15 XP</b>first play each day, more with a 🔥 streak</div>'+
      '<div><b>+30 XP</b>daily challenge 🎯</div><div><b>+40 XP</b>try a new HB game</div><div><b>+10 / +25</b>new record · big move</div><div><b>+15 XP</b>send feedback</div></div>'+
      '<div class="hbl-dim">Best streak 🔥 '+i.best+' days · '+i.xp+' XP in all · HB Boost from level +'+i.boost+'%</div>'}
  function rewardsHTML(){var lv=info().lv;return RANKS.map(function(r){return rowHTML('Lv '+r[0],r[2],'<b>'+esc(r[1])+'</b>','Rank title','',false).replace('hbl-li','hbl-li'+(lv>=r[0]?'':' lock'))}).join('').replace(/<span class="n">Lv /g,'<span class="n" style="width:40px">Lv ')
    .replace(/^/,'<div class="hbl-dim" style="padding:0 0 8px">Ranks</div>')+'<div class="hbl-dim">Rewards (looks for your hero, never pay-to-win)</div>'+
    REWARDS.map(function(r){var ok=lv>=r[0],ic=r[1]==='hero'||r[1]==='hat'?r[2]:r[1]==='color'?'<i style="display:inline-block;width:20px;height:20px;border-radius:6px;background:'+r[2]+'"></i>':r[1]==='frame'?'🖼️':'⚡';
      return '<div class="hbl-li'+(ok?'':' lock')+'"><span class="n" style="width:40px">Lv '+r[0]+'</span><span class="e">'+ic+'</span><div class="w">'+esc(r[3])+'</div><span class="r">'+(ok?'✅':'🔒')+'</span></div>'}).join('')}
  function fill(){if(!sheet)return;var tabs=[['me','⭐ Me'],['top','🏆 Top'],['streak','🔥 Streaks'],['rew','🎁 Rewards']];
    sheet.innerHTML='<div class="hbl-top"><h2>My HB Level</h2><button class="hbl-x" data-x aria-label="Close">×</button></div><div class="hbl-tabs">'+
      tabs.map(function(t){return '<button data-tab="'+t[0]+'" class="'+(tab===t[0]?'on':'')+'">'+t[1]+'</button>'}).join('')+'</div>'+
      (tab==='me'?meHTML():tab==='rew'?rewardsHTML():boardHTML(tab))}
  function open(t){tab=t||'me';if(!wrap){wrap=d.createElement('div');wrap.className='hbl-wrap';sheet=d.createElement('div');sheet.className='hbl-sheet';wrap.appendChild(sheet);d.body.appendChild(wrap);
    wrap.addEventListener('click',function(e){if(e.target===wrap||e.target.closest('[data-x]'))return wrap.classList.remove('on');var b=e.target.closest('[data-tab]');if(b){tab=b.getAttribute('data-tab');if(tab==='top'||tab==='streak')loadBoard();fill()}});
    wrap.addEventListener('change',function(e){if(e.target.hasAttribute('data-hide')){L.hide=e.target.checked?0:1;save();boardAt=0;if(window.HB&&HB.sync)HB.sync();fill()}})}
    if(tab==='top'||tab==='streak')loadBoard();fill();wrap.classList.add('on')}
  function unlocked(kind,v){var lv=info().lv,r=REWARDS.filter(function(x){return x[1]===kind&&x[2]===v})[0];return !r||lv>=r[0]}
  function lockLv(kind,v){var r=REWARDS.filter(function(x){return x[1]===kind&&x[2]===v})[0];return r?r[0]:0}
  function frame(){var lv=info().lv,f='';REWARDS.forEach(function(r){if(r[1]==='frame'&&lv>=r[0])f=FRAMES[r[2]]});return f}

  // hub page: a level card at the top of the game list
  function ready(fn){if(d.body)fn();else d.addEventListener('DOMContentLoaded',fn)}
  ready(function(){if(HUB){var m=d.querySelector('main'),p=m&&m.querySelector('p');if(m){var c=d.createElement('div');c.className='hbl-hub';var inner=d.createElement('div');c.appendChild(inner);if(p)p.after(c);else m.prepend(c);card(inner)}}});
  setInterval(drawAll,60000);
  window.HBL={level:function(){return info().lv},xp:xp,info:info,event:event,open:open,unlocked:unlocked,lockLv:lockLv,frame:frame,
    boost:function(){return info().boost/100},packet:packet,merge:merge,card:card,pill:pill,badgeHTML:badgeHTML,dirty:function(){var x=dirty;dirty=0;return x},
    _add:add,_L:function(){return L}};
})();
