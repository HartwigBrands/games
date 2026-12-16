/* Sends HB Games push alerts. Run by .github/workflows/push-alerts.yml.
   1) Gets the phones (and new-row counts for admin) from the collector sheet: POST action=pushdata.
   2) Finds what changed in this push (git diff BEFORE..AFTER):
      - builder/games/<folder>/index.json: new version (owner + invited friends), friend joined, hub live/not yet, build failed
      - games.json: new HB-made game (news, everyone with alerts on)
      - builder/hub/hub.json: new player game on the hub (news:players)
      - <game>/changes.json: new version of an HB game (news:<game>, builder = news:builder, admin = admin)
   3) Sends each phone at most 3 alerts per run. Phones that are gone (404/410) are dropped from the sheet.
   Alert text is short and kid-friendly; no nicknames except the game titles players chose. */
const fs = require('fs'), { execSync } = require('child_process'), webpush = require('web-push');
const cfg = JSON.parse(process.env.HB_PUSH);
const env = process.env, SITE = 'https://games.hartwigbrands.com';
webpush.setVapidDetails(SITE + '/', cfg.pub, cfg.priv);

function git(cmd) { try { return execSync('git ' + cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64e6 }); } catch (e) { return null; } }
function at(rev, path) { const t = git(`show ${rev}:${path}`); if (t == null) return null; try { return JSON.parse(t); } catch (e) { return null; } }
function collectorUrl() {
  for (const f of ['collect.js', 'alerts.js']) {
    try { const m = fs.readFileSync(f, 'utf8').match(/https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec/); if (m) return m[0]; } catch (e) {}
  }
  throw new Error('no collector URL');
}
async function col(params) {
  const r = await fetch(collectorUrl(), { method: 'POST', body: new URLSearchParams(params), redirect: 'follow' });
  const t = await r.text(); try { return JSON.parse(t); } catch (e) { throw new Error('collector said: ' + t.slice(0, 200)); }
}
const events = []; // {topic, t, b, u, tag, i}
function ev(topic, t, b, u, tag, i) { events.push({ topic, t, b, u, tag, i }); }

function builderEvents(before, after) {
  const diff = git(`diff --name-only ${before} ${after}`) || '';
  const files = diff.split('\n').filter(Boolean);
  for (const f of files) {
    let m = f.match(/^builder\/games\/([0-9a-f]{16})\/index\.json$/);
    if (m) {
      const folder = m[1], o = at(before, f) || { games: [] }, n = at(after, f); if (!n) continue;
      const og = {}; (o.games || []).forEach(g => og[g.id] = g);
      for (const g of n.games || []) {
        const old = og[g.id] || {}, ov = new Set((old.versions || []).map(v => v.n));
        const fresh = (g.versions || []).filter(v => !ov.has(v.n));
        const title = g.title || 'Your game';
        if (fresh.length) {
          const v = fresh[fresh.length - 1];
          const who = ['f:' + folder].concat((g.editors || []).map(e => 'f:' + e.folder));
          for (const t of who) ev(t, `🎉 ${title} v${v.n} is ready!`, v.n > 1 ? 'The update you asked for is done. Tap to play!' : 'Your new game is built. Tap to play!', '/builder/', 'gb-' + g.id, '/builder/icon-192.png');
        }
        const oe = new Set((old.editors || []).map(e => e.folder));
        if ((g.editors || []).some(e => !oe.has(e.folder))) ev('f:' + folder, `🤝 A friend joined ${title}!`, 'Build it together.', '/builder/', 'gbf-' + g.id, '/builder/icon-192.png');
      }
      const oh = o.hub || {}, nh = n.hub || {};
      for (const id of Object.keys(nh)) {
        const s = (nh[id] || {}).status, was = (oh[id] || {}).status; if (s === was) continue;
        const g = (n.games || []).find(x => x.id === id) || {}, title = g.title || 'Your game';
        if (s === 'live') ev('f:' + folder, `🌟 ${title} is on the Player Games hub!`, 'Everyone can play it now.', '/builder/hub/', 'gbh-' + id, '/builder/icon-192.png');
        if (s === 'rejected') ev('f:' + folder, `📝 ${title} isn't on the hub yet`, 'Tap to see why.', '/builder/', 'gbh-' + id, '/builder/icon-192.png');
      }
      const of = new Set((o.failed || []).map(x => x.rid));
      if ((n.failed || []).some(x => !of.has(x.rid))) ev('f:' + folder, '🛠 The builder needs a different idea', 'Tap to see what happened.', '/builder/', 'gbx-' + folder, '/builder/icon-192.png');
      continue;
    }
    if (f === 'games.json') { // new HB-made game added to the More HB Games shelf
      const o = at(before, f), n = at(after, f) || { games: [] }; if (!o) continue; // first commit of the list: no alerts
      const seen = new Set((o.games || []).map(g => g.id));
      for (const g of n.games || []) if (!seen.has(g.id) && !g.quiet) ev('news', `🎉 New HB game: ${g.name}`, (g.blurb || 'Tap to play!') + '. Playing it boosts your other HB games!', '/' + g.id + '/', 'new-' + g.id, '/' + g.id + '/icon-192.png');
      continue;
    }
    if (f === 'builder/hub/hub.json') {
      const o = at(before, f) || { games: [] }, n = at(after, f) || { games: [] }, seen = new Set((o.games || []).map(g => g.hid));
      for (const g of n.games || []) if (!seen.has(g.hid)) ev('news:players', `🌟 New player game: ${g.title}`, 'Made in Game Builder. Tap to play!', '/builder/hub/', 'hub-' + g.hid, '/builder/icon-192.png');
      continue;
    }
    m = f.match(/^([a-z0-9-]+)\/changes\.json$/);
    if (m) {
      const dir = m[1], o = at(before, f) || {}, n = at(after, f) || {};
      if (!(vcmp(n.version, o.version || 0) > 0)) continue;
      const entry = (n.log || []).find(e => vcmp(e.v, n.version) === 0) || {};
      if (entry.quiet) continue; // e.g. a plumbing-only version bump

      const man = at(after, dir + '/manifest.webmanifest') || {};
      const name = man.short_name || man.name || dir;
      const topic = dir === 'admin' ? 'admin' : 'news:' + dir;
      ev(topic, `✨ ${name} v${vfmt(n.version)} is ready!`, entry.title || 'Tap to see what\'s new.', '/' + dir + '/', 'v-' + dir, '/' + dir + '/icon-192.png');
    }
  }
}

/* Versions are MAJOR.MINOR.PATCH ("1.24.0"); old whole numbers N count as 1.N.0. Same rule as /updates.js. */
function vparse(x) { const s = String(x == null ? '' : x).trim().replace(/^v/i, '');
  if (/^\d+$/.test(s)) return +s > 0 ? [1, +s, 0] : [0, 0, 0];
  const m = s.split('.'); return [0, 1, 2].map(i => parseInt(m[i], 10) || 0); }
function vcmp(a, b) { a = vparse(a); b = vparse(b); for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1; return 0; }
function vfmt(x) { return vparse(x).join('.'); }

function adminEvent(counts) {
  const k = counts || {}, parts = [];
  const add = (n, one, many) => { if (n) parts.push(n + ' ' + (n === 1 ? one : many)); };
  add((k['builder:new'] || 0) + (k['builder:change'] || 0), 'build request', 'build requests');
  add(k['builder:suggest'] || 0, 'player idea', 'player ideas');
  add(k['builder:hubsubmit'] || 0, 'hub share to check', 'hub shares to check');
  add(k['builder:app'] || 0, 'app change', 'app changes');
  add(k.feedback || 0, 'feedback note', 'feedback notes');
  if (parts.length) ev('admin', '📥 HB Admin: ' + parts.join(', '), 'Tap to open HB Admin.', '/admin/', 'admin-new', '/admin/icon-192.png');
}

function wants(sub, topic) {
  const t = sub.topics || [];
  return t.includes(topic) || (topic.startsWith('news:') && t.includes('news'));
}

(async () => {
  const data = await col({ action: 'pushdata', key: cfg.key });
  if (!data.ok) throw new Error('pushdata: ' + data.error);
  if (env.EVENT === 'push' && env.AFTER) {
    let before = env.BEFORE;
    if (!before || /^0+$/.test(before) || git(`cat-file -e ${before}^{commit}`) == null) before = env.AFTER + '~1';
    builderEvents(before, env.AFTER);
  }
  if (env.EVENT === 'workflow_dispatch' && env.IN_TITLE) ev(env.IN_TOPIC || 'news', env.IN_TITLE, env.IN_BODY || '', env.IN_URL || '/', 'manual-' + Date.now());
  adminEvent(data.counts);
  console.log(`${data.subs.length} phones, ${events.length} alerts:`, events.map(e => e.topic + ' | ' + e.t).join(' ; ') || 'none');
  if (!events.length) return;
  const gone = [];
  let sent = 0, failed = 0;
  for (const s of data.subs) {
    if (!s.endpoint || !s.keys || !s.keys.p256dh) continue;
    const mine = events.filter(e => wants(s, e.topic)), tags = new Set();
    const pick = mine.filter(e => !tags.has(e.tag) && tags.add(e.tag)).slice(0, 3);
    for (const e of pick) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify({ t: e.t, b: e.b, u: e.u, tag: e.tag, i: e.i }), { TTL: 86400, urgency: 'normal' });
        sent++;
      } catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) { gone.push(s.endpoint); break; }
        failed++; console.log('send failed', err.statusCode || '', String(err.body || err.message).slice(0, 160));
      }
    }
  }
  if (gone.length) await col({ action: 'pushdrop', key: cfg.key, endpoints: JSON.stringify(gone) });
  console.log(`sent ${sent}, failed ${failed}, dropped ${gone.length}`);
})().catch(e => { console.error(e.message); process.exit(1); });
