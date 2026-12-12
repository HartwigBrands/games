/* HB Games collector (free replacement for Jotform). Lives in a Google Sheet:
   Extensions > Apps Script, paste this file, Deploy > New deployment > Web app,
   Execute as: Me, Who has access: Anyone. Copy the /exec URL into /collect.js.
   POST: src=play|feedback|builder|hub plus q-numbered fields -> one row (id, source, created UTC, fields JSON).
   GET:  ?ping=1 health check; ?code=<team code>&limit=60[&source=][&since=ISO] -> newest rows as JSON.
   POST action=read (same params) or action=buildnow (code, name) works too and keeps the code out of URLs.
   Read access needs a Gary/Erik team code (sha256('hb-team:'+CODE) in builder/team.json). */
var SHEET = 'rows';
var TEAM_URL = 'https://raw.githubusercontent.com/HartwigBrands/games/main/builder/team.json';
var SOURCES = ['play', 'feedback', 'builder', 'hub', 'live'];
var PRESENCE = 'presence'; // live heartbeats: one row per player id (q2), updated in place
var HIDE_Q8 = ['app', 'approve', 'teamset'];

function sheet_() {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(SHEET);
  if (!sh) { sh = ss.insertSheet(SHEET); sh.appendRow(['id', 'source', 'created', 'fields']); sh.setFrozenRows(1); }
  return sh;
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doPost(e) {
  var one = (e && e.parameter) || {};
  if (one.action === 'buildnow' || one.action === 'read') return doGet(e); // team-code actions; POST keeps the code out of URLs
  var p = (e && e.parameters) || {}, src = String((p.src || [''])[0]).toLowerCase();
  if (SOURCES.indexOf(src) < 0) return out_({ ok: false, error: 'bad src' });
  var f = {}, n = 0;
  Object.keys(p).forEach(function (k) {
    var m = k.match(/^q(\d+)/); if (!m || n > 40) return; n++;
    var key = 'q' + m[1], v = p[k].join(' ').slice(0, 5000);
    f[key] = f[key] ? (f[key] + ' ' + v).trim() : v;
  });
  if (src === 'live') return upsertLive_(f);
  var id = 'r' + String(Date.now()) + String(Math.floor(Math.random() * 1000)).padStart(3, '0');
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try { sheet_().appendRow([id, src, new Date().toISOString(), JSON.stringify(f)]); } finally { lock.releaseLock(); }
  return out_({ ok: true, id: id });
}

function teamOk_(code) {
  if (!code) return false;
  var cache = CacheService.getScriptCache(), team = cache.get('team');
  if (!team) { team = UrlFetchApp.fetch(TEAM_URL, { muteHttpExceptions: true }).getContentText(); cache.put('team', team, 300); }
  var members = {}; try { members = JSON.parse(team).members || {}; } catch (err) {}
  var h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'hb-team:' + code, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
  return Object.keys(members).some(function (k) { return members[k] && members[k] === h; });
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.ping) return out_({ ok: true, now: new Date().toISOString() });
  if (!teamOk_(String(p.code || ''))) return out_({ ok: false, error: 'team code needed' });
  if (p.action === 'buildnow') return buildNow_(String(p.name || 'team').slice(0, 40));
  var limit = Math.min(Math.max(parseInt(p.limit, 10) || 60, 1), 500), since = p.since ? new Date(p.since) : null;
  if (p.source === 'live') return readLive_(limit, since);
  var sh = sheet_(), last = sh.getLastRow(), rows = [];
  if (last > 1) {
    var start = Math.max(2, last - 2000), vals = sh.getRange(start, 1, last - start + 1, 4).getValues();
    for (var i = vals.length - 1; i >= 0 && rows.length < limit; i--) {
      var r = vals[i], src = r[1], created = r[2] instanceof Date ? r[2].toISOString() : String(r[2]);
      if (p.source && src !== p.source) continue;
      if (since && new Date(created) <= since) break;
      var f = {}; try { f = JSON.parse(r[3]); } catch (err) {}
      if (src === 'builder' && HIDE_Q8.indexOf(String(f.q4 || '').toLowerCase()) >= 0) delete f.q8;
      rows.push({ id: String(r[0]), source: src, created: created, fields: f });
    }
  }
  return out_({ ok: true, rows: rows });
}

/* "Build now" relay for HB Admin: fires the builder scheduled task. Gary sets Script Properties
   BUILD_FIRE_URL and BUILD_FIRE_TOKEN himself (Project Settings > Script Properties); never in code. */
function buildNow_(name) {
  var props = PropertiesService.getScriptProperties(), url = props.getProperty('BUILD_FIRE_URL'), token = props.getProperty('BUILD_FIRE_TOKEN');
  if (!url || !token) return out_({ ok: false, error: 'build fire not set up' });
  var cache = CacheService.getScriptCache();
  if (cache.get('buildnow')) return out_({ ok: false, error: 'pressed in the last 2 minutes, try again soon' });
  cache.put('buildnow', '1', 120);
  try {
    var r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + token, 'anthropic-version': '2026-10-21' },
      payload: JSON.stringify({ text: 'Build now pressed in HB Admin by ' + name }) });
    var c = r.getResponseCode();
    if (c >= 200 && c < 300) return out_({ ok: true });
    cache.remove('buildnow');
    return out_({ ok: false, error: 'fire returned ' + c });
  } catch (err) { cache.remove('buildnow'); return out_({ ok: false, error: String(err).slice(0, 120) }); }
}

function presence_() {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(PRESENCE);
  if (!sh) { sh = ss.insertSheet(PRESENCE); sh.appendRow(['id', 'last ping', 'fields']); sh.setFrozenRows(1); }
  return sh;
}
function upsertLive_(f) {
  var key = String(f.q2 || '').slice(0, 64); if (!key) return out_({ ok: false, error: 'q2 needed' });
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = presence_(), now = new Date().toISOString(), hit = sh.getRange('A:A').createTextFinder(key).matchEntireCell(true).findNext();
    if (hit) sh.getRange(hit.getRow(), 2, 1, 2).setValues([[now, JSON.stringify(f)]]);
    else sh.appendRow([key, now, JSON.stringify(f)]);
    if (sh.getLastRow() > 600) { // keep it small: drop rows quiet for 2+ days
      var vals = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues(), cut = Date.now() - 2 * 864e5;
      for (var i = vals.length - 1; i >= 0; i--) if (new Date(vals[i][1]).getTime() < cut) sh.deleteRow(i + 2);
    }
  } finally { lock.releaseLock(); }
  return out_({ ok: true });
}
function readLive_(limit, since) {
  var sh = presence_(), last = sh.getLastRow(), rows = [];
  if (last > 1) sh.getRange(2, 1, last - 1, 3).getValues().forEach(function (r) {
    var created = r[1] instanceof Date ? r[1].toISOString() : String(r[1]);
    if (since && new Date(created) <= since) return;
    var f = {}; try { f = JSON.parse(r[2]); } catch (err) {}
    rows.push({ id: String(r[0]), source: 'live', created: created, fields: f });
  });
  rows.sort(function (a, b) { return a.created < b.created ? 1 : -1; });
  return out_({ ok: true, rows: rows.slice(0, limit) });
}
