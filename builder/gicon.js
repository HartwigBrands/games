/* Game Spark Builder game icons (app v24, Gary 2026-12-12): players mix shape + colors + emblem + pattern.
   GICON.svg(spec,px) -> SVG string. GICON.auto(id,title) -> default spec. Spec: {s,c,e,p} (indexes + emoji). Free, no files. */
(function(){
var SH=['round','circle','shield','burst','hex','heart'];
var CO=[['#ff6a88','#ff99ac'],['#ff9a3a','#ffd23a'],['#3ad87a','#a8ff6a'],['#2a9aff','#6ae0ff'],['#8a5aff','#d08aff'],['#ff4a6a','#7a2aff'],['#1a1a4a','#4a3aaa'],['#ffd23a','#fff6a0'],['#2ac8a8','#2a6aff'],['#ff5ac8','#ffb0e0'],['#5a3a1a','#c8904a'],['#222','#666']];
var EM=['🦊','🐉','🦄','🐶','🐱','🐸','🦖','🐼','🐙','🦈','🐝','🦋','🧟','👻','🤖','👽','🧙','🥷','🦸','🧜','⚽','🏀','🏎️','🚀','🛸','🏰','🌋','🌊','🌲','🍓','🍕','🍩','💎','⭐','🔥','⚡','🎯','🎲','🗝️','👑','🎸','🌈'];
var PA=['none','dots','stripes','sparkles','rays'];
function h(s){var x=0;s=String(s||'');for(var i=0;i<s.length;i++)x=(x*31+s.charCodeAt(i))|0;return Math.abs(x)}
var KW=[[/fox/i,'🦊'],[/drag/i,'🐉'],[/unicorn/i,'🦄'],[/pup|dog/i,'🐶'],[/cat|kitt/i,'🐱'],[/frog/i,'🐸'],[/dino/i,'🦖'],[/zomb/i,'🧟'],[/ghost|spook/i,'👻'],[/robot/i,'🤖'],[/space|rocket/i,'🚀'],[/soccer|kick/i,'⚽'],[/basket/i,'🏀'],[/race|car/i,'🏎️'],[/ninja/i,'🥷'],[/castle|arena/i,'🏰'],[/ocean|sea|shark/i,'🦈'],[/strawberr|berry/i,'🍓'],[/snack|food/i,'🍩'],[/slot|spin|lucky|casino/i,'🎲'],[/squatch|bigfoot/i,'👣'],[/wood|forest|glimmer/i,'🌲'],[/quiz|trivia|krill/i,'🎯'],[/lantern|light/i,'🏮']];
function auto(id,title){var k=h(id),e=null;for(var i=0;i<KW.length;i++)if(KW[i][0].test(title||'')){e=KW[i][1];break}
  return{s:k%SH.length,c:(k>>3)%CO.length,e:e||EM[(k>>6)%EM.length],p:(k>>9)%PA.length}}
function shape(s){switch(SH[s]){
  case 'circle':return '<circle cx="50" cy="50" r="48"/>';
  case 'shield':return '<path d="M50 2 92 16v34c0 26-20 40-42 48C28 90 8 76 8 50V16z"/>';
  case 'burst':var p='';for(var i=0;i<24;i++){var a=i*Math.PI/12,r=i%2?40:49;p+=(i?'L':'M')+(50+Math.cos(a)*r).toFixed(1)+' '+(50+Math.sin(a)*r).toFixed(1)}return '<path d="'+p+'Z"/>';
  case 'hex':return '<path d="M50 2 92 26v48L50 98 8 74V26z"/>';
  case 'heart':return '<path d="M50 92C18 70 4 52 4 32 4 16 16 6 30 6c9 0 16 5 20 12 4-7 11-12 20-12 14 0 26 10 26 26 0 20-14 38-46 60z"/>';
  default:return '<rect x="2" y="2" width="96" height="96" rx="24"/>'}}
function pat(p){switch(PA[p]){
  case 'dots':var d='';for(var y=10;y<100;y+=16)for(var x=(y/16%2?18:10);x<100;x+=16)d+='<circle cx="'+x+'" cy="'+y+'" r="2.6"/>';return '<g fill="#fff" opacity=".22">'+d+'</g>';
  case 'stripes':var s='';for(var i=-100;i<100;i+=16)s+='<path d="M'+i+' 100 L'+(i+100)+' 0" stroke-width="6"/>';return '<g stroke="#fff" opacity=".18">'+s+'</g>';
  case 'sparkles':return '<g fill="#fff" opacity=".8"><path d="M22 20l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path d="M78 70l1.5 4.5 4.5 1.5-4.5 1.5L78 82l-1.5-4.5L72 76l4.5-1.5z"/><path d="M80 18l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/></g>';
  case 'rays':var r='';for(var k=0;k<12;k++){var a=k*Math.PI/6;r+='<path d="M50 50L'+(50+Math.cos(a-.12)*80).toFixed(1)+' '+(50+Math.sin(a-.12)*80).toFixed(1)+'L'+(50+Math.cos(a+.12)*80).toFixed(1)+' '+(50+Math.sin(a+.12)*80).toFixed(1)+'Z"/>'}return '<g fill="#fff" opacity=".14">'+r+'</g>';
  default:return ''}}
var n=0;
function svg(sp,px){sp=sp||{};var s=+sp.s||0,c=CO[+sp.c||0]||CO[0],id='gi'+(n++),e=String(sp.e||'⭐').slice(0,8);
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="'+(px||52)+'" height="'+(px||52)+'" role="img" aria-label="game icon"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+c[0]+'"/><stop offset="1" stop-color="'+c[1]+'"/></linearGradient><clipPath id="'+id+'c">'+shape(s)+'</clipPath></defs>'+
    '<g fill="url(#'+id+')">'+shape(s)+'</g><g clip-path="url(#'+id+'c)">'+pat(+sp.p||0)+'<ellipse cx="38" cy="18" rx="40" ry="16" fill="#fff" opacity=".22"/></g>'+
    '<g fill="none" stroke="rgba(0,0,0,.28)" stroke-width="3">'+shape(s)+'</g>'+
    '<text x="50" y="54" text-anchor="middle" dominant-baseline="middle" font-size="50" font-family="Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif">'+e.replace(/[<&>"]/g,'')+'</text></svg>'}
function ok(sp){return sp&&typeof sp==='object'&&sp.e!=null}
window.GICON={SH:SH,CO:CO,EM:EM,PA:PA,svg:svg,auto:auto,ok:ok,
  get:function(g){return ok(g.icon)?g.icon:auto(g.id||g.game||g.hid||'',g.title)}};
})();
