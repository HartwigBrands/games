/* HB Admin Stats tab (v9, 2026-12-12, asked by Gary): total play time, per game, per player, return rates,
   quick votes, ad-boost taps, Game Builder use, and an "export for investors" summary.
   Reads our free collector (rows tab) with the team code, 500 rows per read, and keeps a compact copy on this
   device so lifetime totals survive the 500-row window. The investor export is aggregate only: no nicknames, no ids.
   Uses globals from index.html: $, esc, ls, colRead, CODE_OK, PROCESSED. */
(function(){
'use strict';
var FAIL=false,CK='hba-stats-rows',DK='hba-stats-done',TK='hba-team-pids',R={},DONE={},TEAM={},lastPull=0,pulling=false,OLD_OK=true,PD=7,NOTEAM=true,CAT=[];
try{R=JSON.parse(ls(CK)||'{}')||{}}catch(e){R={}}
try{DONE=JSON.parse(ls(DK)||'{}')||{}}catch(e){DONE={}}
try{TEAM=JSON.parse(ls(TK)||'{}')||{}}catch(e){TEAM={}}
NOTEAM=ls('hba-stats-noteam')!=='0';
/* this device's own game id is a team device (same site, same storage) */
(function(){var me=ls('play-id');if(me&&TEAM[me]==null){TEAM[me]=1;saveTeam()}})();
function saveTeam(){ls(TK,JSON.stringify(TEAM))}
var KEEP={play:['q2','q3','q4','q5','q7','q13','q14','q15','q16','q17','q18','q19','q20','q21','q22'],feedback:['q2','q3','q4','q5','q6'],builder:['q3','q4','q5','q13','q14','q17','q19'],hub:['q2','q3','q4','q5']};
function compact(src,f){var o={};(KEEP[src]||[]).forEach(function(k){var v=f[k];if(v==null||v==='')return;v=String(v);
  if(src==='feedback'&&(k==='q5'||k==='q6'))v=v.slice(0,40);
  if(src==='feedback'&&k==='q2'&&v!=='Quick vote')return; // tester names aren't needed for stats
  o[k]=v.slice(0,60)});return o}
function save(){try{ls(CK,JSON.stringify(R))}catch(e){}}
function page(src,before,n){var o={source:src,limit:'500'};if(before)o.before=before;
  return colRead(o).then(function(rows){if(!rows){FAIL=true;return false}var fresh=0,minC=null,old=true;
    rows.forEach(function(x){if(before&&x.created>=before)old=false;if(!R[x.id]){R[x.id]={s:src,t:Date.parse(x.created)||0,f:compact(src,x.fields||{})};fresh++}if(!minC||x.created<minC)minC=x.created});
    if(before&&!old){OLD_OK=false;return true} // collector not updated yet: it ignores before
    if(rows.length<500){DONE[src]=1;return true}
    if((fresh||!DONE[src])&&n<40)return page(src,minC,n+1);return true})}
/* 2026-12-12 fix (Gary: Stats showed no play time): a read that failed or ran before the team code was checked
   used to block the next try for 10 minutes and left the tab empty. Now it retries in 30 s, says so on screen,
   and the first read starts as soon as the code is OK (index.html calls HBstats.pull when CODE_OK turns on). */
function pull(force){if(pulling||!window.CODE_OK)return Promise.resolve();if(!force&&Date.now()-lastPull<600000)return Promise.resolve();
  pulling=true;FAIL=false;lastPull=Date.now();$('stSub').textContent='Reading the collector…';
  var ch=Promise.resolve();['play','feedback','builder','hub'].forEach(function(s){ch=ch.then(function(){return page(s,null,0)})});
  return ch.then(function(){ls(DK,JSON.stringify(DONE));save()}).catch(function(){FAIL=true}).then(function(){pulling=false;
    if(FAIL){lastPull=Date.now()-570000;setTimeout(function(){pull(false)},31000)}draw()})}
function loadCat(){return fetch('/games.json',{cache:'no-store'}).then(function(r){return r.json()}).then(function(j){CAT=(j&&j.games)||[]}).catch(function(){})}

/* ---------- helpers ---------- */
function norm(s){return String(s||'').toLowerCase().replace(/[^a-z]/g,'')}
function gname(id){var g=CAT.find(function(x){return x.id===id});return g?g.name:(id||'?')}
function gameOf(title){var t=norm(title);if(t.length<4)return '';var hit=CAT.find(function(g){var a=norm(g.name),b=norm(g.id);return t.indexOf(a)===0||a.indexOf(t)===0||t.indexOf(b)===0||b.indexOf(t)===0});return hit?hit.id:''}
function day(t){var d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function addDays(ds,n){var d=new Date(ds+'T12:00:00');d.setDate(d.getDate()+n);return day(+d)}
function mm(m){return m<60?(m<10?m.toFixed(1):Math.round(m))+' min':(m/60).toFixed(m<600?1:0)+' h'}
function pct(a,b){return b?Math.round(a/b*100)+'%':'–'}
function med(a){if(!a.length)return 0;a=a.slice().sort(function(x,y){return x-y});var i=a.length>>1;return a.length%2?a[i]:(a[i-1]+a[i])/2}
function from(){if(!PD)return 0;if(PD===1){var d=new Date();d.setHours(0,0,0,0);return +d}return Date.now()-PD*864e5}
function periodName(){return PD===1?'today':PD?'the last '+PD+' days':'all time'}

/* ---------- the numbers ---------- */
function compute(noTeam){var t0=from(),all=Object.keys(R).map(function(k){return R[k]});
  var plays=all.filter(function(r){return r.s==='play'&&r.f.q2&&r.f.q4&&!(noTeam&&TEAM[r.f.q4])});
  /* first day per device: earliest of its first-play stamp (q18) and its earliest row */
  var first={},daysBy={};plays.forEach(function(r){var p=r.f.q4,d=day(r.t);var f=r.f.q18&&/^\d{4}-\d\d-\d\d$/.test(r.f.q18)?r.f.q18:d;if(!first[p]||f<first[p])first[p]=f;if(!first[p]||d<first[p])first[p]=d;(daysBy[p]||(daysBy[p]={}))[d]=1});
  var P=plays.filter(function(r){return r.t>=t0}),S={mins:0,n:P.length,pl:{},g:{},days:{},app:0,appN:0,ads:0,fromHB:0,boostSum:0,boostN:0,lens:[]};
  P.forEach(function(r){var m=parseFloat(r.f.q7)||0,p=r.f.q4,g=r.f.q2,d=day(r.t);S.mins+=m;S.lens.push(m);S.days[d]=(S.days[d]||0)+m;
    var pl=S.pl[p]||(S.pl[p]={mins:0,n:0,g:{},d:{},last:0,name:'',dev:r.f.q3||''});pl.mins+=m;pl.n++;pl.g[g]=(pl.g[g]||0)+m;pl.d[d]=1;if(!pl.first||r.t<pl.first)pl.first=r.t;if(r.t>pl.last){pl.last=r.t;if(r.f.q19||r.f.q5)pl.name=r.f.q19||r.f.q5}if(r.f.q20&&r.t>=(pl.lvT||0)){pl.lvT=r.t;pl.lv=+r.f.q20||1;pl.xp=+r.f.q21||0;pl.st=+r.f.q22||0}if(window.seeName)seeName(p,r.f.q19||r.f.q5,r.t,r.f.q3)
    var G=S.g[g]||(S.g[g]={mins:0,n:0,pl:{},yes:0,no:0,rs:0,rn:0,ads:0,lens:[]});G.mins+=m;G.n++;G.pl[p]=1;G.lens.push(m);
    if(r.f.q15!=null){S.appN++;if(r.f.q15==='1')S.app++}
    var a=+r.f.q16||0;S.ads+=a;G.ads+=a;
    if(r.f.q14&&r.f.q14!=='same game'&&r.f.q14!=='direct'&&r.f.q14!=='other site')S.fromHB++;
    if(r.f.q17!=null&&r.f.q17!==''){S.boostSum+=+r.f.q17||0;S.boostN++}});
  var pids=Object.keys(S.pl);S.players=pids.length;
  S.multi=pids.filter(function(p){return Object.keys(S.pl[p].g).length>1}).length;
  S.back=pids.filter(function(p){return Object.keys(daysBy[p]||{}).length>1}).length;
  /* return rates use each device's whole history, for devices that first played in this period */
  var today=day(Date.now()),d1e=0,d1=0,d7e=0,d7=0;
  pids.forEach(function(p){var f=first[p],ds=daysBy[p]||{};if(!f)return;
    if(addDays(f,1)<=today){d1e++;if(ds[addDays(f,1)])d1++}
    if(addDays(f,7)<=today){d7e++;if(Object.keys(ds).some(function(x){return x>=addDays(f,7)}))d7++}});
  S.d1=[d1,d1e];S.d7=[d7,d7e];
  S.newP=pids.filter(function(p){return first[p]&&new Date(first[p]+'T23:59:59')>=t0}).length;
  /* back another day, per game */
  Object.keys(S.g).forEach(function(g){var G=S.g[g],ps=Object.keys(G.pl);G.players=ps.length;
    G.back=ps.filter(function(p){var ds={};plays.forEach(function(r){if(r.f.q4===p&&r.f.q2===g)ds[day(r.t)]=1});return Object.keys(ds).length>1}).length});
  /* feedback: quick votes + star ratings */
  S.yes=0;S.no=0;S.rs=0;S.rn=0;S.fb=0;
  all.filter(function(r){return r.s==='feedback'&&r.t>=t0}).forEach(function(r){var g=gameOf(r.f.q3),G=g&&(S.g[g]||(S.g[g]={mins:0,n:0,pl:{},players:0,back:0,yes:0,no:0,rs:0,rn:0,ads:0,lens:[]}));
    if(r.f.q2==='Quick vote'){var y=/^Quick vote: yes/.test(r.f.q5||''),n=/^Quick vote: no/.test(r.f.q6||'');if(y){S.yes++;if(G)G.yes++}if(n){S.no++;if(G)G.no++};return}
    S.fb++;var st=+r.f.q4;if(st>=1&&st<=5){S.rs+=st;S.rn++;if(G){G.rs+=st;G.rn++}}});
  /* Game Builder */
  var B=all.filter(function(r){return r.s==='builder'&&r.t>=t0&&!/^TEST/i.test(r.f.q4||'')});S.b={nw:0,ch:0,boost:0,hub:0,mk:{},games:{},mins:0};var bm={};
  B.forEach(function(r){var k=r.f.q4;if(k==='new')S.b.nw++;else if(k==='change')S.b.ch++;else if(k==='boost')S.b.boost++;else if(k==='hubsubmit')S.b.hub++;
    if(r.f.q19&&/^(new|change|checkin|boost|hubsubmit)$/.test(k)){S.b.mk[r.f.q19]=1;if(r.f.q5)S.b.games[r.f.q5]=1;var kk=r.f.q19+day(r.t);bm[kk]=Math.max(bm[kk]||0,parseFloat(r.f.q14)||0)}});
  Object.keys(bm).forEach(function(k){S.b.mins+=bm[k]});S.b.makers=Object.keys(S.b.mk).length;S.b.ng=Object.keys(S.b.games).length;
  S.b.built=window.PROCESSED?Object.keys(PROCESSED).length:0;
  S.hub=all.filter(function(r){return r.s==='hub'&&r.t>=t0}).length;
  S.since=all.filter(function(r){return r.s==='play'}).reduce(function(a,r){return!a||r.t<a?r.t:a},0);
  return S}

/* ---------- drawing ---------- */
function tiles(x){return x.map(function(t){return'<div class="tile"><b>'+t[0]+'</b><span>'+t[1]+'</span></div>'}).join('')}
function draw(){if(!$('stats'))return;if($('stNeedCode'))$('stNeedCode').hidden=!!window.CODE_OK;var S=compute(NOTEAM),total=compute(false),avg=S.n?S.mins/S.n:0;
  $('stSub').textContent=(FAIL?'Could not reach the collector, trying again in 30 seconds (or tap Reload). ':'')+Object.keys(R).length+' rows on this device'+(S.since?', plays since '+new Date(S.since).toLocaleDateString():'')+(OLD_OK?'':'. Older rows need the collector update (see Setup)')+(NOTEAM?'. Team test devices left out.':'. Team devices included.');
  $('stTiles').innerHTML=tiles([[mm(S.mins),'play time, '+periodName()],[S.n,'play sessions'],[S.players,'players (devices)'],[S.newP,'new players'],[mm(avg),'average session'],[mm(med(S.lens)),'typical (median) session'],
    [S.players?mm(S.mins/S.players):'–','time per player'],[pct(S.multi,S.players),'played 2+ HB games'],[pct(S.back,S.players),'came back another day'],
    [pct(S.d1[0],S.d1[1]),'back next day ('+S.d1[1]+' eligible)'],[pct(S.d7[0],S.d7[1]),'back a week later ('+S.d7[1]+' eligible)'],
    [(S.yes+S.no)?pct(S.yes,S.yes+S.no):'–','"Play again tomorrow?" yes ('+(S.yes+S.no)+' vote'+((S.yes+S.no)===1?'':'s')+')'],[S.rn?(S.rs/S.rn).toFixed(1)+'★':'–','tester rating ('+S.rn+')'],
    [S.ads,'ad-boost taps (placeholder ads)'],[pct(S.fromHB,S.n),'sessions opened from another HB page'],[S.appN?pct(S.app,S.appN):'–','sessions in the installed app'],
    [S.b.nw,'Game Builder games started'],[S.b.ch,'Game Builder change requests'],[S.b.makers,'Game Builder makers'],[S.b.built,'Game Builder requests built (all time)']]);
  /* daily bars, last 14 days */
  var ds=[],mx=1;for(var i=13;i>=0;i--){ds.push(day(Date.now()-i*864e5))}
  var DM={};Object.keys(R).forEach(function(k){var r=R[k];if(r.s!=='play'||!r.f.q4||(NOTEAM&&TEAM[r.f.q4]))return;var d=day(r.t);DM[d]=(DM[d]||0)+(parseFloat(r.f.q7)||0)});
  ds.forEach(function(d){mx=Math.max(mx,DM[d]||0)});
  $('stDays').innerHTML=ds.map(function(d){var v=DM[d]||0;return'<div class="bar" title="'+d+': '+mm(v)+'"><i style="height:'+Math.max(2,Math.round(v/mx*100))+'%"></i><span>'+(+d.slice(8))+'</span></div>'}).join('');
  /* per game */
  var gs=Object.keys(S.g).sort(function(a,b){return S.g[b].mins-S.g[a].mins});
  $('stGames').innerHTML='<tr><th>Game</th><th>Time</th><th>Share</th><th>Sessions</th><th>Players</th><th>Avg session</th><th>Came back</th><th>👍 / 👎</th><th>★</th><th>Ad taps</th></tr>'+gs.map(function(g){var G=S.g[g];
    return'<tr><td>'+esc(gname(g))+'</td><td>'+mm(G.mins)+'</td><td>'+pct(G.mins,S.mins)+'</td><td>'+G.n+'</td><td>'+G.players+'</td><td>'+(G.n?mm(G.mins/G.n):'–')+'</td><td>'+pct(G.back,G.players)+'</td><td>'+G.yes+' / '+G.no+'</td><td>'+(G.rn?(G.rs/G.rn).toFixed(1):'–')+'</td><td>'+G.ads+'</td></tr>'}).join('')+
    (S.b.makers?'<tr><td>Game Builder (app)</td><td>'+mm(S.b.mins)+'</td><td colspan="8" class="dim">from check-ins: '+S.b.makers+' makers, '+S.b.ng+' games, '+S.b.nw+' new + '+S.b.ch+' change requests, '+S.b.boost+' ad boosts, '+S.b.hub+' hub shares</td></tr>':'');
  /* per player (admin only: nicknames stay in this app, never in exports) */
  var ps=Object.keys(total.pl).sort(function(a,b){return total.pl[b].mins-total.pl[a].mins}).slice(0,60);
  $('stPlayers').innerHTML=ps.map(function(p){var x=total.pl[p],tm=!!TEAM[p];
    var nm=window.pname?pname(p,x.name):(x.name||(x.dev+' player '+p.slice(0,4)));
    return'<div class="ev"><div class="ic">'+(tm?'🛠️':'👤')+'</div><div class="b"><div class="h">'+esc(nm)+(x.lv?' <span class="lvp">Lv '+x.lv+' '+rankName(x.lv)+(x.st?' · 🔥'+x.st:'')+'</span>':'')+' · '+mm(x.mins)+' <span class="dim">'+x.n+' sessions, '+Object.keys(x.d).length+' day'+(Object.keys(x.d).length===1?'':'s')+'</span> <button class="act" data-lbl="'+esc(p)+'" title="Name this device">✏️</button></div><div class="d dim">'+esc(x.dev||'?')+' · first seen '+(window.day0?day0(x.first):'')+' · last '+(window.day0?day0(x.last):'')+'</div><div class="d">'+
    Object.keys(x.g).sort(function(a,b){return x.g[b]-x.g[a]}).map(function(g){return esc(gname(g))+' '+mm(x.g[g])}).join(' · ')+'</div></div><button class="act'+(tm?' ok':'')+'" data-team="'+esc(p)+'">'+(tm?'team ✓':'team?')+'</button></div>'}).join('')||'<div class="ev dim">No plays in this period.</div>';
  $('stNoTeam').checked=NOTEAM;
  $('stOut').value=investor(S);
}
/* ---------- HB Level ranks (same ladder as /level.js) ---------- */
var RANKS=[[1,'Fresh Spark','✨'],[3,'Button Tapper','👆'],[5,'Game Hopper','🐸'],[8,'Combo Crafter','🧩'],[12,'Record Breaker','🏅'],[16,'Boss Beater','⚔️'],[20,'Arcade Ace','🕹️'],[25,'Star Player','🌟'],[30,'Legend','🦁'],[40,'Mythic','🐉'],[50,'Cosmic','🪐'],[75,'Galaxy Brain','🌌'],[100,'HB Grand Master','👑']];
function rankOf(lv){var r=RANKS[0];RANKS.forEach(function(x){if(lv>=x[0])r=x});return r}
function rankName(lv){var r=rankOf(lv);return r[2]+' '+r[1]}
/* anonymous rank spread: players (devices) per rank, latest level each, no names */
function rankSpread(S){var c={},n=0,st=0,sum=0;Object.keys(S.pl).forEach(function(p){var x=S.pl[p];if(!x.lv)return;n++;sum+=x.lv;if(x.st>=3)st++;var r=rankOf(x.lv);c[r[1]]=(c[r[1]]||0)+1});
  return{n:n,avg:n?sum/n:0,st3:st,rows:RANKS.filter(function(r){return c[r[1]]}).map(function(r){return[r,c[r[1]]]})}}
/* ---------- investor / case-study export: aggregate only ---------- */
function investor(S){var gs=Object.keys(S.g).filter(function(g){return S.g[g].n}).sort(function(a,b){return S.g[b].mins-S.g[a].mins}),d=new Date().toISOString().slice(0,10);
  var L=['# HB Games: play stats ('+periodName()+')','','As of '+d+'. Early test stage: family and friends playing rough mobile-web versions. All numbers are anonymous and counted per device (no accounts, no personal data).'+(NOTEAM?' Our own team test devices are left out.':''),'',
  '## Headline','',
  '- Total play time: **'+mm(S.mins)+'** across **'+S.n+'** play sessions by **'+S.players+'** players (devices).',
  '- Average session **'+mm(S.n?S.mins/S.n:0)+'** (median '+mm(med(S.lens))+'); **'+(S.players?mm(S.mins/S.players):'–')+'** per player.',
  '- **'+pct(S.back,S.players)+'** came back on another day. Next-day return **'+pct(S.d1[0],S.d1[1])+'** (of '+S.d1[1]+'), a week later **'+pct(S.d7[0],S.d7[1])+'** (of '+S.d7[1]+').',
  '- **'+pct(S.multi,S.players)+'** played two or more HB games (shared HB Boost and game shelf).',
  (S.yes+S.no)?'- "Play again tomorrow?" in-game vote: **'+pct(S.yes,S.yes+S.no)+' yes** ('+(S.yes+S.no)+' vote'+((S.yes+S.no)===1?'':'s')+').':'',
  S.ads?'- Optional ad-boost taps (placeholder ads, no ads served yet): **'+S.ads+'** ('+(S.n?(S.ads/S.n).toFixed(2):0)+' per session).':'',
  S.b.makers?'- Game Builder (players describe a game, we build it): **'+S.b.makers+'** makers, **'+S.b.nw+'** games started, **'+S.b.ch+'** change requests, **'+S.b.built+'** requests built so far.':'',
  '','## By game','','| Game | Play time | Share | Sessions | Players | Avg session | Came back | Votes yes |','|---|---|---|---|---|---|---|---|'];
  gs.forEach(function(g){var G=S.g[g];L.push('| '+gname(g)+' | '+mm(G.mins)+' | '+pct(G.mins,S.mins)+' | '+G.n+' | '+G.players+' | '+mm(G.mins/G.n)+' | '+pct(G.back,G.players)+' | '+((G.yes+G.no)?pct(G.yes,G.yes+G.no)+' of '+(G.yes+G.no):'–')+' |')});
  var RS=rankSpread(S);if(RS.n){L.push('','## Player levels (HB Level, all games)','','Every player has one level earned from real play across all HB games (active minutes, daily streaks, new games tried, records, challenges). Anonymous spread, latest level per player:','','| Rank | Levels | Players | Share |','|---|---|---|---|');
    RS.rows.forEach(function(x){var i=RANKS.indexOf(x[0]),nx=RANKS[i+1];L.push('| '+x[0][2]+' '+x[0][1]+' | '+x[0][0]+(nx?'-'+(nx[0]-1):'+')+' | '+x[1]+' | '+pct(x[1],RS.n)+' |')});
    L.push('','Average level **'+RS.avg.toFixed(1)+'**; **'+pct(RS.st3,RS.n)+'** of these players are on a 3+ day streak.')}
  L.push('','## How to read this','','- A session is one stretch of play of 10 seconds or more. A player is one device; one person on two devices counts twice.','- Return rates count only devices old enough to have had the chance (the "of" number).','- Small numbers: treat as early signals, not proof.');
  return L.join('\n').replace(/\n\n\n+/g,'\n\n')}

/* ---------- wiring ---------- */
document.querySelectorAll('#stChips button').forEach(function(b){b.onclick=function(){PD=+b.getAttribute('data-d');document.querySelectorAll('#stChips button').forEach(function(x){x.classList.toggle('on',x===b)});draw()}});
$('stNoTeam').onchange=function(){NOTEAM=$('stNoTeam').checked;ls('hba-stats-noteam',NOTEAM?'1':'0');draw()};
$('stPlayers').onclick=function(ev){var b=ev.target.closest&&ev.target.closest('[data-team]');if(!b)return;var p=b.getAttribute('data-team');if(TEAM[p])delete TEAM[p];else TEAM[p]=1;saveTeam();draw()};
$('stReload').onclick=function(){pull(true)};
$('stCopy').onclick=function(){var t=$('stOut').value;(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){toast('Copied. Paste it into a note, deck or email.')}).catch(function(){$('stOut').select();document.execCommand('copy');toast('Copied.')})};
$('stSave').onclick=function(){var d=new Date(),n=d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')+'_HB-Games-Play-Stats_RPT_R1.md',a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([$('stOut').value],{type:'text/markdown'}));a.download=n;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500)};
document.querySelector('nav button[data-s="stats"]').addEventListener('click',function(){draw();pull(false)});
setInterval(function(){if($('stats').classList.contains('on'))pull(false)},60000);
window.HBstats={rankName:rankName,rankSpread:rankSpread,pull:pull,draw:draw,compute:compute,investor:investor,_R:function(){return R}};
loadCat().then(function(){draw();setTimeout(function(){pull(false)},2500)});
})();
