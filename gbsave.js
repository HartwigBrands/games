/* Game Spark save bridge (Gary 2026-12-16: "some games the progress needs saved vs starting over every time").
   Player games run in a locked-down frame (sandbox, no same-origin) where the browser refuses localStorage, so the
   games' own save code fell back to memory and coins, unlocks, streaks and best scores were lost on every close.
   This hands the game a stand-in localStorage seeded from this phone, and keeps every change here under
   gb-save:<game id>. Same save in Game Spark and on the Player Games hub. Nothing leaves the phone.
   Use: html = GBSAVE.wrap(html, gameId) before srcdoc; GBSAVE.attach(iframe); GBSAVE.flush() on Back/Home. */
(function(){
  var MAX=300000,cur=null,P='gb-save:';
  function load(k){try{var d=JSON.parse(localStorage.getItem(P+k)||'{}');return d&&typeof d==='object'?d:{}}catch(e){return{}}}
  function flush(){if(!cur||!cur.dirty)return;cur.dirty=false;clearTimeout(cur.t);cur.t=0;
    try{var s=JSON.stringify(cur.data);if(s.length<=MAX)localStorage.setItem(P+cur.key,s)}catch(e){}}
  /* runs inside the game frame */
  function shim(D){var m={},q=0,H=Object.prototype.hasOwnProperty;Object.keys(D||{}).forEach(function(k){m[k]=String(D[k])});
    function post(){if(q)return;q=1;setTimeout(function(){q=0;try{parent.postMessage({gbSave:m},'*')}catch(e){}},0)}
    var st={getItem:function(k){k=String(k);return H.call(m,k)?m[k]:null},setItem:function(k,v){m[String(k)]=String(v);post()},
      removeItem:function(k){delete m[String(k)];post()},clear:function(){m={};post()},key:function(i){return Object.keys(m)[i]||null}};
    Object.defineProperty(st,'length',{get:function(){return Object.keys(m).length}});
    try{Object.defineProperty(window,'localStorage',{value:st,configurable:true})}catch(e){}
    /* last word when the player closes or switches away */
    document.addEventListener('visibilitychange',function(){if(document.hidden)try{parent.postMessage({gbSave:m,now:1},'*')}catch(e){}})}
  function script(k){flush();var d=load(k);cur={key:String(k),data:d,dirty:false,frame:null,t:0};
    return '<script>('+shim+')('+JSON.stringify(d).replace(/</g,'\\u003c')+')<\/script>'}
  window.GBSAVE={
    wrap:function(html,k){var s=script(k);return /<head[^>]*>/i.test(html)?html.replace(/<head[^>]*>/i,function(m){return m+s}):s+html},
    attach:function(fr){if(cur)cur.frame=fr},
    flush:flush,
    stop:function(){flush();cur=null}
  };
  addEventListener('message',function(e){
    if(!cur||!cur.frame||e.source!==cur.frame.contentWindow||!e.data||!e.data.gbSave||typeof e.data.gbSave!=='object')return;
    var m={};Object.keys(e.data.gbSave).forEach(function(k){m[k]=String(e.data.gbSave[k])});
    cur.data=m;cur.dirty=true;
    if(e.data.now||document.hidden)flush();else if(!cur.t)cur.t=setTimeout(flush,500)});
  document.addEventListener('visibilitychange',function(){if(document.hidden)flush()});
  addEventListener('pagehide',flush);
})();
