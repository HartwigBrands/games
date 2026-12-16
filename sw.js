/* HB Games service worker: loads games offline, but always tries the network first
   so new versions (and the update banner) come through right away. */
const C='hb-games-v18', A='hb-alerts';
const CORE=['/','/updates.js','/track.js','/install.js','/qrcode.js','/fullscreen.js','/alerts.js','/adboost.js','/fx.js','/ui-kit.css','/intro.js','/scrap-rocket/','/night-market/','/lighthouse/','/deep-root/','/critter-couture/','/snack-raid/','/hollow-keepers/','/critter-cup/','/pup-haven/','/turtle-town/','/tide-pop/','/go-viral/','/builder/'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)).catch(()=>{}))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C&&k!==A).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('changes.json'))return;
  /* manifests always come from the network, so phones see new app icons (Gary 2026-12-16) */
  if(u.pathname.endsWith('.webmanifest')){e.respondWith(fetch(r,{cache:'no-store'}).catch(()=>caches.match(r)));return}
  if(/\.(png|svg)$/.test(u.pathname)){
    /* icons: show the saved copy fast, but always refresh it so new icons show up */
    const net=fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res});
    e.respondWith(caches.match(r).then(m=>m||net));e.waitUntil(net.catch(()=>{}));return}
  e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(u.pathname==='/'||u.pathname.endsWith('/')?new Request(u.origin+u.pathname):r,cp))}return res})
    .catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match(u.origin+u.pathname))))});

/* Push alerts (free Web Push, sent by .github/workflows/push-alerts.yml). Payload: {t,b,u,tag,i}.
   Every push shows a notification (iPhone requires it) and bumps the red number on the app icon. */
function aGet(k){return caches.open(A).then(c=>c.match('/__'+k)).then(r=>r?r.json():null).catch(()=>null)}
function aSet(k,v){return caches.open(A).then(c=>c.put('/__'+k,new Response(JSON.stringify(v)))).catch(()=>{})}
function badge(n){try{if(self.navigator.setAppBadge)return n?self.navigator.setAppBadge(n):self.navigator.clearAppBadge()}catch(e){}return Promise.resolve()}
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(x){d={b:e.data?e.data.text():''}}
  e.waitUntil(aGet('badge').then(n=>{n=(+n||0)+1;return Promise.all([aSet('badge',n),badge(n).catch(()=>{}),
    self.registration.showNotification(d.t||'HB Games',{body:d.b||'Something new is ready!',icon:d.i||'/icon-192.png',
      tag:d.tag||undefined,renotify:!!d.tag,data:{u:d.u||'/'}})])}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const u=new URL((e.notification.data&&e.notification.data.u)||'/',self.location.origin).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    const hit=cs.find(c=>c.url.split('?')[0]===u.split('?')[0])||cs.find(c=>new URL(c.url).pathname.split('/')[1]===new URL(u).pathname.split('/')[1]);
    if(hit){return hit.focus().then(c=>(c&&c.url!==u&&c.navigate)?c.navigate(u).catch(()=>c):c)}return self.clients.openWindow(u)}))});
self.addEventListener('message',e=>{const m=e.data||{};
  if('hbBadge' in m)e.waitUntil(aSet('badge',0).then(()=>badge(0)));
  if(m.hbAlerts)e.waitUntil(aSet('cfg',m.hbAlerts))});
// The browser rotated the subscription: subscribe again and tell the sheet, using the topics saved by /alerts.js.
self.addEventListener('pushsubscriptionchange',e=>{e.waitUntil(aGet('cfg').then(cfg=>{if(!cfg||!cfg.col)return;
  const opt=(e.oldSubscription&&e.oldSubscription.options)||{userVisibleOnly:true,applicationServerKey:K()};
  return self.registration.pushManager.subscribe(opt).then(sub=>{const j=sub.toJSON();
    return fetch(cfg.col,{method:'POST',mode:'no-cors',body:new URLSearchParams({action:'pushsub',sub:JSON.stringify({endpoint:j.endpoint,keys:j.keys}),topics:(cfg.topics||[]).join(','),dev:'renew'})})})}).catch(()=>{}))});
function K(){const s='BOSgqN_dzF7B4seCzsQrAPiytEa9wvaza4q3FhuJBvP1SYVQ7cCqHQ1MS8kGLD84yYS4aR98G6Z3-k-TUUDapdE'.replace(/-/g,'+').replace(/_/g,'/');const r=atob(s);return Uint8Array.from(r,c=>c.charCodeAt(0))}
