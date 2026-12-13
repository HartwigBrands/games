/* Go Viral! people (HB original art, 1.2.0, Gary 2026-12-13: "better graphics and people models, the 2D animals aren't cutting it").
   Chibi kid creators drawn in code by HB in the house style (dark tinted outline, light from top-left, big head, no text),
   so HB owns every pixel. No outside art. Diverse on purpose: 6 skin tones, 8 hair styles, 8 hair colors, 7 outfits,
   13 extras. A "look" is a tiny object: {sk,hs,hc,ey,ou,oc,ac}. Old animal creators become a pet "buddy" emoji at the feet.
   API: GVP.draw(ctx,x,y,scale,look,pose), GVP.portrait(look,px) -> dataURL, GVP.sane(k), GVP.from(hero,seed), GVP.OPTS.
   pose: {t:seconds, hop:px, arm:'idle'|'phone'|'wave'|'cheer', face:'smile'|'open'|'sleep', buddy:'🐶'} */
(function(){
  var SKIN=['#ffe1cc','#f5c7a1','#e2a877','#c38452','#8e5a35','#5c3922'];
  var HAIRC=['#2a1d1b','#6a3d22','#a34f2a','#e8b54f','#ff86b8','#4aa3ff','#9a6bff','#ece6f4'];
  var EYEC=['#5a3418','#2a1a14','#2f7fd8','#2e9a5a'];
  var HS=['Spiky','Curly','Long','Pony','Buns','Braids','Swoop','Short'];
  var OU=['Hoodie','Tee','Jacket','Overalls','Dress','Jersey','Lab coat'];
  var AC=['None','Cap','Beanie','Headphones','Bow','Glasses','Crown','Chef hat','Cat ears','Beret','Top hat','Star clips','Space helmet'];
  var OC=['#ff9a3d','#ff5a7a','#3fb8ff','#7a5cff','#35c27a','#ffd14a','#ff7ad1','#2d3a66'];
  var OL='#2a1838';
  function hx(c){if(c.charAt(0)==='r')return c.match(/\d+/g).slice(0,3).map(Number);c=c.replace('#','');return[parseInt(c.substr(0,2),16),parseInt(c.substr(2,2),16),parseInt(c.substr(4,2),16)]}
  function mix(c,t,a){var p=hx(c),q=t==='w'?[255,255,255]:t==='k'?[20,10,40]:hx(t);return 'rgb('+p.map(function(v,i){return Math.round(v+(q[i]-v)*a)}).join(',')+')'}
  function clampI(v,n,d){v=Math.floor(+v);return v>=0&&v<n?v:d}
  function sane(k){if(!k||typeof k!=='object')return null;return{sk:clampI(k.sk,6,2),hs:clampI(k.hs,8,0),hc:clampI(k.hc,8,1),ey:clampI(k.ey,4,0),
    ou:clampI(k.ou,7,0),oc:/^#[0-9a-f]{6}$/i.test(k.oc||'')?k.oc.toLowerCase():'#ff9a3d',ac:clampI(k.ac,13,0)}}
  function hash(s){s=String(s||'');var h=7;for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h}
  var HATMAP={'🧢':1,'🎩':10,'👑':6,'🎀':4,'🕶️':5,'👓':5,'🎧':3,'⭐':11,'🌟':11,'🪐':12,'🧑‍🍳':7};
  // an old emoji hero {a,h,c} (or nothing) becomes a person look; the animal stays as a buddy
  function from(h,seed){h=h||{};if(h.k){var s0=sane(h.k);if(s0)return s0}var r=hash(seed||((h.a||'')+(h.h||'')+(h.c||'')));
    return{sk:r%6,hs:(r>>3)%8,hc:(r>>6)%4,ey:(r>>9)%4,ou:(r>>11)%3,oc:/^#[0-9a-f]{6}$/i.test(h.c||'')?h.c.toLowerCase():OC[(r>>13)%8],ac:h.h in HATMAP?HATMAP[h.h]:((r>>15)%2?1:0)}}

  var c=null; // current context
  function E(x,y,rx,ry,rot){c.beginPath();c.ellipse(x,y,rx,ry,rot||0,0,Math.PI*2)}
  function R(x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
  function G(col,y0,y1,x0,x1){var g=c.createLinearGradient(x0==null?-20:x0,y0,x1==null?20:x1,y1);g.addColorStop(0,mix(col,'w',.28));g.addColorStop(.45,col);g.addColorStop(1,mix(col,'k',.22));return g}
  function F(fill,lw){c.fillStyle=fill;c.fill();if(lw!==0){c.lineWidth=lw||2.2;c.strokeStyle=OL;c.lineJoin='round';c.stroke()}}
  function star(x,y,r,col){c.beginPath();for(var i=0;i<10;i++){var a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.45:r;c.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}c.closePath();F(col,1.4)}
  function limb(x0,y0,x1,y1,w,col){c.lineCap='round';c.strokeStyle=OL;c.lineWidth=w+3;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();c.strokeStyle=col;c.lineWidth=w;c.stroke()}

  // ---- hair ----
  function cap(edge){c.beginPath();c.moveTo(-29,-80);c.bezierCurveTo(-31,-117,31,-117,29,-80);var px=29,py=-80;
    edge.forEach(function(p){c.quadraticCurveTo((px+p[0])/2,Math.max(py,p[1])+5,p[0],p[1]);px=p[0];py=p[1]});c.closePath()}
  var BANGS=[[22,-91],[12,-86],[2,-93],[-8,-87],[-18,-92],[-29,-80]];
  function hairBack(k,col){var g=G(col,-110,-40);
    if(k.hs===2){R(-31,-96,62,66,24);F(g)}
    if(k.hs===3){c.save();c.translate(26,-98);c.rotate(.5);E(0,14,10,22);F(g);c.restore()}
    if(k.hs===4){E(-23,-104,12,12);F(g);E(23,-104,12,12);F(g)}
    if(k.hs===5){[-1,1].forEach(function(d){for(var i=0;i<4;i++){E(d*(30+i*1.5),-74+i*10,6.5-i*.4,6);F(g)}E(d*36,-38,4,3);F(mix(col,'w',.4))})}
    if(k.hs===1){c.lineWidth=2.2;var P=[];for(var i=0;i<11;i++){var a=Math.PI*(0.95+i*0.11);P.push([Math.cos(a)*30,-86+Math.sin(a)*28])}
      P.forEach(function(p){E(p[0],p[1],11,11);c.strokeStyle=OL;c.lineWidth=4.4;c.stroke()});P.forEach(function(p){E(p[0],p[1],11,11);c.fillStyle=col;c.fill()})}}
  function hairFront(k,col){var g=G(col,-112,-78);
    if(k.hs===0){[[-18,-104,-24,-118,-8,-108],[-6,-108,-4,-124,8,-109],[6,-108,16,-121,18,-103],[16,-102,28,-110,25,-94]].forEach(function(s){c.beginPath();c.moveTo(s[0],s[1]);c.lineTo(s[2],s[3]);c.lineTo(s[4],s[5]);c.closePath();F(g)});
      cap([[24,-88],[14,-90],[8,-84],[-2,-91],[-10,-85],[-20,-90],[-29,-80]]);F(g)}
    else if(k.hs===1){var P=[];for(var i=0;i<7;i++)P.push([-24+i*8,-96+(i%2)*3]);cap([[22,-94],[-22,-94],[-29,-80]]);F(g);P.forEach(function(p){E(p[0],p[1],6.5,6.5);F(g,1.6)})}
    else if(k.hs===2){cap([[20,-92],[6,-90],[-6,-94],[-20,-86],[-29,-80]]);F(g);[-1,1].forEach(function(d){R(d>0?22:-31,-86,9,34,4);F(g)})}
    else if(k.hs===3||k.hs===4){cap(BANGS);F(g);if(k.hs===3){E(21,-101,4,3,.5);F('#ff5a7a',1.4)}}
    else if(k.hs===5){cap([[16,-94],[2,-96],[0,-90],[-2,-96],[-16,-94],[-29,-80]]);F(g)}
    else if(k.hs===6){cap([[26,-88],[16,-84],[4,-86],[-10,-94],[-22,-98],[-29,-80]]);F(g);c.beginPath();c.moveTo(-26,-96);c.quadraticCurveTo(0,-112,24,-86);c.lineWidth=1.4;c.strokeStyle=mix(col,'w',.35);c.stroke()}
    else{c.beginPath();c.moveTo(-28,-84);c.bezierCurveTo(-30,-113,30,-113,28,-84);c.quadraticCurveTo(0,-98,-28,-84);c.closePath();F(G(col,-110,-86),1.8)}
    // shine top-left
    if(k.hs!==7){c.beginPath();c.ellipse(-12,-102,7,2.4,-.5,0,Math.PI*2);c.fillStyle='rgba(255,255,255,.35)';c.fill()}}

  // ---- extras ----
  function extra(k,t){var a=k.ac,oc=k.oc,dk=mix(oc,'k',.3);
    if(a===1){c.beginPath();c.moveTo(-28,-92);c.bezierCurveTo(-28,-122,28,-122,28,-92);c.closePath();F(G(oc,-118,-92));E(16,-92,20,5,.06);F(dk);E(0,-116,3,2);F(dk,1.2)}
    if(a===2){c.beginPath();c.moveTo(-29,-92);c.bezierCurveTo(-30,-126,30,-126,29,-92);c.closePath();F(G(oc,-122,-92));R(-30,-97,60,10,5);F(dk);E(0,-121,7,7);F(mix(oc,'w',.5))}
    if(a===3){c.beginPath();c.arc(0,-82,31,Math.PI*1.08,Math.PI*1.92);c.lineWidth=7;c.strokeStyle=OL;c.stroke();c.lineWidth=4;c.strokeStyle='#4a4a6a';c.stroke();[-1,1].forEach(function(d){R(d*30-6,-90,12,18,5);F(oc)})}
    if(a===4){c.save();c.translate(15,-104);c.rotate(.25);[-1,1].forEach(function(d){c.beginPath();c.moveTo(0,0);c.lineTo(d*13,-7);c.lineTo(d*13,7);c.closePath();F(oc)});E(0,0,4,4);F(dk,1.6);c.restore()}
    if(a===5){c.lineWidth=2.2;c.strokeStyle=OL;[-10,10].forEach(function(x){E(x,-76,8,7.5);c.fillStyle='rgba(180,230,255,.25)';c.fill();c.stroke()});c.beginPath();c.moveTo(-2,-77);c.lineTo(2,-77);c.stroke()}
    if(a===6){c.beginPath();c.moveTo(-17,-100);c.lineTo(-20,-120);c.lineTo(-9,-109);c.lineTo(0,-124);c.lineTo(9,-109);c.lineTo(20,-120);c.lineTo(17,-100);c.closePath();F(G('#ffd14a',-124,-100));E(0,-110,2.6,2.6);F('#ff5a7a',1)}
    if(a===7){R(-20,-104,40,10,3);F('#ffffff');[[-14,-112],[0,-118],[14,-112]].forEach(function(p){E(p[0],p[1],11,10)});c.lineWidth=4.4;c.strokeStyle=OL;[[-14,-112],[0,-118],[14,-112]].forEach(function(p){E(p[0],p[1],11,10);c.stroke()});[[-14,-112],[0,-118],[14,-112]].forEach(function(p){E(p[0],p[1],11,10);c.fillStyle='#fff';c.fill()});R(-20,-104,40,10,3);F('#f2f2fa')}
    if(a===8){[-1,1].forEach(function(d){c.beginPath();c.moveTo(d*10,-104);c.lineTo(d*22,-122);c.lineTo(d*25,-98);c.closePath();F('#3a2a4a');c.beginPath();c.moveTo(d*13,-104);c.lineTo(d*21,-116);c.lineTo(d*22,-101);c.closePath();F('#ff9ac8',0)});c.beginPath();c.arc(0,-82,28,Math.PI*1.1,Math.PI*1.9);c.lineWidth=3;c.strokeStyle='#3a2a4a';c.stroke()}
    if(a===9){E(-4,-104,26,9,-.18);F(G(dk,-112,-96));E(-4,-114,2.5,3);F(dk,1.2)}
    if(a===10){R(-15,-132,30,32,3);F(G('#2a2438',-132,-100));R(-15,-110,30,6,1);F(oc,1.4);E(0,-100,26,5);F('#2a2438')}
    if(a===11){star(18,-100,6,'#ffd14a');star(25,-90,4.5,'#ff86b8')}
    if(a===12){E(0,-82,40,40);c.fillStyle='rgba(170,230,255,.18)';c.fill();c.lineWidth=2.4;c.strokeStyle=OL;c.stroke();c.beginPath();c.ellipse(-16,-100,8,13,.6,0,Math.PI*2);c.fillStyle='rgba(255,255,255,.45)';c.fill();R(-24,-48,48,8,4);F('#cfd6ee')}}

  // ---- the whole kid. Origin = feet center; ~125 units tall at scale 1 ----
  function draw(ctx,x,y,s,k,p){k=sane(k)||from(null,'x');p=p||{};var t=p.t||0;c=ctx;c.save();c.translate(x,y);c.scale(s,s);
    var sk=SKIN[k.sk],hc=HAIRC[k.hc],oc=k.oc,hop=p.hop||0,br=Math.sin(t*2.2)*1.2;
    E(0,0,24,5.5);c.fillStyle='rgba(0,0,0,.28)';c.fill();
    c.translate(0,-hop);
    // legs + shoes
    var tuck=hop>2?3:0,pc=k.ou===3?mix(oc,'k',.15):'#3a4372',dress=k.ou===4;
    if(dress){limb(-7,-22,-8,-6+tuck,8,sk);limb(7,-22,8,-6+tuck,8,sk)}else{R(-14,-26,12,22-tuck,4);F(G(pc,-26,0));R(2,-26,12,22-tuck,4);F(G(pc,-26,0))}
    [-1,1].forEach(function(d){E(d*8.5,-4-tuck,9,5);F('#fbfbff');c.beginPath();c.moveTo(d*8.5-8,-2.5-tuck);c.lineTo(d*8.5+8,-2.5-tuck);c.lineWidth=2;c.strokeStyle=oc;c.stroke()});
    c.translate(0,br*.3);
    hairBack(k,hc);
    // hood behind neck
    if(k.ou===0){E(0,-57,21,8);F(mix(oc,'k',.15))}
    // torso
    var top=k.ou===3?'#fbfbff':k.ou===2?'#fbfbff':k.ou===6?mix(oc,'w',.2):oc;
    if(dress){c.beginPath();c.moveTo(-15,-57);c.lineTo(15,-57);c.lineTo(25,-20);c.quadraticCurveTo(0,-14,-25,-20);c.closePath();F(G(oc,-57,-18,-25,25));c.beginPath();c.moveTo(-23,-24);c.quadraticCurveTo(0,-18,23,-24);c.lineWidth=2.4;c.strokeStyle=mix(oc,'w',.5);c.stroke()}
    else{R(-17,-58,34,36,12);F(G(top,-58,-22,-17,17))}
    if(k.ou===0){R(-10,-38,20,10,4);F(mix(oc,'k',.12),1.6);c.lineWidth=1.6;c.strokeStyle='#fff';c.beginPath();c.moveTo(-4,-55);c.lineTo(-5,-45);c.moveTo(4,-55);c.lineTo(5,-45);c.stroke()}
    if(k.ou===1)star(0,-42,7,mix(oc,'w',.75));
    if(k.ou===2){[-1,1].forEach(function(d){c.beginPath();c.moveTo(d*3,-58);c.lineTo(d*17,-58);c.quadraticCurveTo(d*18,-30,d*16,-22);c.lineTo(d*5,-22);c.closePath();F(G(oc,-58,-22))});star(0,-36,4,'#ffd14a')}
    if(k.ou===3){R(-12,-46,24,24,5);F(G(oc,-46,-22));[-1,1].forEach(function(d){c.beginPath();c.moveTo(d*10,-46);c.lineTo(d*13,-58);c.lineWidth=4;c.strokeStyle=oc;c.stroke();E(d*9,-43,2,2);F('#ffd14a',1)})}
    if(k.ou===5){c.beginPath();c.moveTo(-6,-58);c.lineTo(0,-51);c.lineTo(6,-58);c.lineWidth=3;c.strokeStyle='#fff';c.stroke();R(-17,-36,34,4,2);c.fillStyle='rgba(255,255,255,.85)';c.fill()}
    if(k.ou===6){[-1,1].forEach(function(d){c.beginPath();c.moveTo(d*3,-58);c.lineTo(d*18,-58);c.lineTo(d*20,-16);c.lineTo(d*4,-16);c.closePath();F(G('#f6f7ff',-58,-16))});E(-11,-40,2,2);F('#3fb8ff',1)}
    // arms
    var arm=p.arm||'idle',sl=(k.ou===1||k.ou===3||k.ou===4)?sk:(k.ou===2?oc:k.ou===6?'#f6f7ff':oc),sw=Math.sin(t*2.2)*2,L,Rh;
    if(arm==='phone'){L=[-23,-30+sw*.3];Rh=[38,-60]}else if(arm==='cheer'){L=[-34,-90];Rh=[34,-90]}else if(arm==='wave'){L=[-30,-74+Math.sin(t*9)*5];Rh=[22,-30]}else{L=[-22,-30+sw*.4];Rh=[22,-30-sw*.4]}
    limb(-16,-52,L[0],L[1],9,sl);limb(16,-52,Rh[0],Rh[1],9,sl);
    if(sl===sk){[-1,1].forEach(function(d){E(d*16,-52,6.5,6);F(top==='#fbfbff'?'#fbfbff':oc,1.8)})}
    E(L[0],L[1],5.2,5.2);F(sk,1.8);E(Rh[0],Rh[1],5.2,5.2);F(sk,1.8);
    if(arm==='phone'){c.save();c.translate(Rh[0]+1,Rh[1]-6);c.rotate(-.2);R(-5,-9,10,17,2.5);F('#1d1b2e',1.6);R(-3.4,-7,6.8,12,1.5);c.fillStyle='#7fe7ff';c.fill();c.restore()}
    // head
    R(-5,-62,10,7,2);F(sk,0);
    E(-26,-78,5,7);F(sk);E(26,-78,5,7);F(sk);
    E(0,-80,27,25);F(G(sk,-105,-55,-27,27));
    // face
    var fc=p.face||'smile',bl=fc!=='sleep'&&(((t+1.7)%3.6)<.12);
    if(fc==='sleep'||bl){c.lineWidth=2.4;c.strokeStyle=OL;c.lineCap='round';[-10,10].forEach(function(ex){c.beginPath();c.arc(ex,-78,5,.15*Math.PI,.85*Math.PI);c.stroke()})}
    else{[-10,10].forEach(function(ex){E(ex,-77,6,7.4);F('#fff',1.8);E(ex+.6,-76,4.6,5.8);c.fillStyle=EYEC[k.ey];c.fill();E(ex+.6,-75.5,2.4,3.2);c.fillStyle='#120a18';c.fill();
      E(ex-1.2,-79,1.8,1.8);c.fillStyle='#fff';c.fill();E(ex+2.2,-73.5,.9,.9);c.fill();c.beginPath();c.arc(ex,-77,6.4,1.15*Math.PI,1.85*Math.PI);c.lineWidth=2.6;c.strokeStyle=OL;c.stroke()})}
    c.lineWidth=2;c.strokeStyle=mix(hc,'k',.25);c.lineCap='round';c.beginPath();c.moveTo(-14,-88);c.lineTo(-7,-89);c.moveTo(7,-89);c.lineTo(14,-88);c.stroke();
    E(-17,-68,4.6,2.6);c.fillStyle='rgba(255,105,140,.42)';c.fill();E(17,-68,4.6,2.6);c.fill();
    c.beginPath();c.arc(0,-71,1.6,.1*Math.PI,.9*Math.PI);c.lineWidth=1.4;c.strokeStyle=mix(sk,'k',.4);c.stroke();
    if(fc==='open'){c.beginPath();c.moveTo(-5,-66);c.quadraticCurveTo(0,-56,5,-66);c.closePath();F('#8a1f3a',1.6);E(0,-61.5,2.6,1.6);c.fillStyle='#ff8aa8';c.fill()}
    else{c.beginPath();c.arc(0,-67,4.6,.18*Math.PI,.82*Math.PI);c.lineWidth=2;c.strokeStyle=OL;c.stroke()}
    hairFront(k,hc);extra(k,t);
    c.restore();
    if(p.buddy){var bx=x+34*s,by=y-2*s-Math.abs(Math.sin(t*3))*4*s;ctx.save();ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();ctx.ellipse(bx,y,10*s,2.6*s,0,0,7);ctx.fill();
      ctx.fillStyle='#000';ctx.font=Math.round(26*s)+'px system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.fillText(p.buddy,bx,by);ctx.restore()}}

  // head-and-shoulders picture for lists and buttons
  var cache={};
  function portrait(k,px,bg){k=sane(k)||from(null,'x');px=px||44;var key=JSON.stringify(k)+px+(bg||'');if(cache[key])return cache[key];
    var d=2,cv=document.createElement('canvas');cv.width=cv.height=px*d;var x=cv.getContext('2d');x.scale(d,d);
    if(bg!=='none'){var g=x.createLinearGradient(0,0,px,px);g.addColorStop(0,mix(k.oc,'w',.55));g.addColorStop(1,mix(k.oc,'w',.15));x.fillStyle=g;x.beginPath();x.arc(px/2,px/2,px/2,0,7);x.fill()}
    x.save();x.beginPath();x.arc(px/2,px/2,px/2,0,7);x.clip();var s=px/78;draw(x,px/2,px+52*s,s,k,{t:0});x.restore();
    return cache[key]=cv.toDataURL()}

  window.GVP={draw:draw,portrait:portrait,sane:sane,from:from,mix:mix,OPTS:{SKIN:SKIN,HAIRC:HAIRC,EYEC:EYEC,HS:HS,OU:OU,AC:AC,OC:OC}};
})();
