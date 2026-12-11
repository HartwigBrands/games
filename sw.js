/* HB Games service worker: loads games offline, but always tries the network first
   so new versions (and the update banner) come through right away. */
const C='hb-games-v3';
const CORE=['/','/updates.js','/track.js','/install.js','/qrcode.js','/scrap-rocket/','/night-market/','/lighthouse/','/deep-root/','/builder/'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)).catch(()=>{}))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('changes.json'))return;
  if(/\.(png|svg|webmanifest)$/.test(u.pathname)){
    e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{const cp=res.clone();caches.open(C).then(c=>c.put(r,cp));return res})));return}
  e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(u.pathname==='/'||u.pathname.endsWith('/')?new Request(u.origin+u.pathname):r,cp))}return res})
    .catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match(u.origin+u.pathname))))});
