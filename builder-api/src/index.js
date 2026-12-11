// Game Builder backend (Cloudflare Worker + D1 database + one Durable Object per build).
// Players sign in with a nickname + 4-digit code, describe a game, and Claude builds it.
// Every idea, request, version, rating and minute played is kept for Gary and Erik's dashboard.
import { DurableObject } from 'cloudflare:workers';
import Anthropic from '@anthropic-ai/sdk';
import { SYSTEM, firstBuildMessage, nextBuildMessage } from './prompt.js';
import { mockOutput } from './mock.js';

// $ per million tokens [input, output], for the cost estimate on the dashboard
const PRICES = {
  'claude-opus-5-5': [4, 20], 'claude-sonnet-5-5': [2, 10], 'claude-haiku-5-5': [0.1, 0.5],
  'claude-fable-5-2': [8, 40], 'claude-opus-5': [5, 25], 'claude-opus-4-8': [5, 25],
};
const STALE_MS = 8 * 60 * 1000; // a build still "building" after this is marked failed

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Admin-Key',
  'Access-Control-Max-Age': '86400',
};
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...CORS } });
const fail = (status, error) => json({ error }, status);
const now = () => Date.now();
const today = () => new Date().toISOString().slice(0, 10);
const uid = (p) => p + '_' + crypto.randomUUID().replace(/-/g, '').slice(0, 16);
const clip = (s, n) => String(s ?? '').trim().slice(0, n);

async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
function safeEq(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!a || !b || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function event(env, player_id, game_id, kind, detail) {
  await env.DB.prepare('INSERT INTO events (player_id, game_id, kind, detail, at) VALUES (?,?,?,?,?)')
    .bind(player_id || null, game_id || null, kind, detail == null ? null : clip(typeof detail === 'string' ? detail : JSON.stringify(detail), 2000), now()).run();
}
async function body(req) { try { return await req.json(); } catch { return {}; } }

async function authPlayer(req, env) {
  const t = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!t) return null;
  const row = await env.DB.prepare('SELECT p.* FROM tokens t JOIN players p ON p.id = t.player_id WHERE t.token_hash = ?').bind(await sha256(t)).first();
  return row || null;
}
async function newToken(env, player_id) {
  const t = crypto.randomUUID() + crypto.randomUUID();
  await env.DB.prepare('INSERT INTO tokens (token_hash, player_id, created_at) VALUES (?,?,?)').bind(await sha256(t), player_id, now()).run();
  return t;
}
const pinHash = (player_id, pin) => sha256('hb-builder:' + player_id + ':' + pin);

async function buildsLeft(env, player_id) {
  const d = today();
  const mine = await env.DB.prepare("SELECT COUNT(*) c FROM versions WHERE player_id=? AND day=? AND status!='failed'").bind(player_id, d).first('c');
  const all = await env.DB.prepare("SELECT COUNT(*) c FROM versions WHERE day=? AND status!='failed'").bind(d).first('c');
  const perPlayer = +env.DAILY_PER_PLAYER || 15, total = +env.DAILY_TOTAL || 120;
  return { left: Math.max(0, Math.min(perPlayer - mine, total - all)), perPlayer, everyoneOut: all >= total };
}

// ---------- player API ----------
async function join(req, env) {
  const b = await body(req);
  const nickname = clip(b.nickname, 20).replace(/[<>]/g, '');
  const pin = String(b.pin || '');
  if (!nickname) return fail(400, 'Type a nickname first.');
  if (!/^\d{4}$/.test(pin)) return fail(400, 'Your secret code needs 4 numbers.');
  const key = nickname.toLowerCase().replace(/\s+/g, ' ');
  const existing = await env.DB.prepare('SELECT * FROM players WHERE nick_key = ?').bind(key).first();
  if (existing) {
    if (existing.pin_hash !== await pinHash(existing.id, pin)) return fail(403, 'That name is taken, or the secret code is wrong. Try again or pick another name.');
    await env.DB.prepare('UPDATE players SET last_seen=? WHERE id=?').bind(now(), existing.id).run();
    await event(env, existing.id, null, 'login', clip(b.device, 30));
    return json({ token: await newToken(env, existing.id), player: { id: existing.id, nickname: existing.nickname }, returning: true });
  }
  const codes = String(env.ACCESS_CODE || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (codes.length && !codes.includes(String(b.code || '').trim().toLowerCase())) return fail(403, 'That builder code didn\'t work. Ask Gary or Erik for it.');
  const id = uid('p');
  await env.DB.prepare('INSERT INTO players (id, nickname, nick_key, pin_hash, device, created_at, last_seen) VALUES (?,?,?,?,?,?,?)')
    .bind(id, nickname, key, await pinHash(id, pin), clip(b.device, 30), now(), now()).run();
  await event(env, id, null, 'join', clip(b.device, 30));
  return json({ token: await newToken(env, id), player: { id, nickname }, returning: false });
}

async function me(env, p) {
  await expireStale(env);
  const games = (await env.DB.prepare('SELECT id, title, about, hero, action, extra, current_n, play_secs, created_at, updated_at FROM games WHERE player_id=? ORDER BY updated_at DESC').bind(p.id).all()).results;
  const versions = (await env.DB.prepare('SELECT id, game_id, n, base_n, request, status, title, notes, error, rating, created_at FROM versions WHERE player_id=? ORDER BY n').bind(p.id).all()).results;
  for (const g of games) g.versions = versions.filter((v) => v.game_id === g.id);
  return json({ player: { id: p.id, nickname: p.nickname }, games, quota: await buildsLeft(env, p.id), demo: !env.ANTHROPIC_API_KEY || env.MOCK === '1' });
}

async function startBuild(env, p, game, base, request) {
  const q = await buildsLeft(env, p.id);
  if (q.left <= 0) return fail(429, q.everyoneOut ? 'The builder is resting for today. Come back tomorrow!' : `You've used all ${q.perPlayer} builds for today. Play your game and come back tomorrow for more!`);
  const busy = await env.DB.prepare("SELECT id FROM versions WHERE game_id=? AND status='building'").bind(game.id).first();
  if (busy) return json({ version_id: busy.id, game_id: game.id, already: true });
  const n = (await env.DB.prepare('SELECT COALESCE(MAX(n),0)+1 n FROM versions WHERE game_id=?').bind(game.id).first('n'));
  const vid = uid('v');
  await env.DB.prepare("INSERT INTO versions (id, game_id, player_id, n, base_n, request, status, day, created_at) VALUES (?,?,?,?,?,?,'building',?,?)")
    .bind(vid, game.id, p.id, n, base ? base.n : null, request, today(), now()).run();
  await env.DB.prepare('UPDATE games SET updated_at=? WHERE id=?').bind(now(), game.id).run();
  await event(env, p.id, game.id, 'build', { n, request });
  const job = { vid, n, request, player: { id: p.id, nickname: p.nickname }, game, base: base ? { n: base.n, id: base.id } : null };
  const stub = env.RUNNER.get(env.RUNNER.idFromName(vid));
  await stub.fetch('https://runner/start', { method: 'POST', body: JSON.stringify(job) });
  return json({ version_id: vid, game_id: game.id, n });
}

async function newGame(req, env, p) {
  const b = await body(req);
  const g = { about: clip(b.about, 400), hero: clip(b.hero, 200), action: clip(b.action, 200), extra: clip(b.extra, 400) };
  if (!g.about) return fail(400, 'Tell me what your game is about first.');
  const q = await buildsLeft(env, p.id);
  if (q.left <= 0) return fail(429, 'No builds left today. Come back tomorrow!');
  const id = uid('g');
  await env.DB.prepare('INSERT INTO games (id, player_id, title, about, hero, action, extra, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(id, p.id, null, g.about, g.hero, g.action, g.extra, now(), now()).run();
  await event(env, p.id, id, 'new_game', g);
  return startBuild(env, p, { id, ...g }, null, `NEW GAME. About: ${g.about} | Hero: ${g.hero} | Does: ${g.action} | Extra: ${g.extra}`);
}

async function rebuild(req, env, p, gameId) {
  const b = await body(req);
  const request = clip(b.request, 800);
  if (!request) return fail(400, 'Tell me what to change.');
  const game = await env.DB.prepare('SELECT * FROM games WHERE id=? AND player_id=?').bind(gameId, p.id).first();
  if (!game) return fail(404, 'Game not found.');
  const base = b.from
    ? await env.DB.prepare("SELECT id, n FROM versions WHERE game_id=? AND n=? AND status='ready'").bind(gameId, +b.from).first()
    : await env.DB.prepare("SELECT id, n FROM versions WHERE game_id=? AND status='ready' ORDER BY n DESC LIMIT 1").bind(gameId).first();
  if (!base) return fail(400, 'There is no working version to build from yet.');
  return startBuild(env, p, game, base, request);
}

async function buildStatus(env, p, vid) {
  const v = await env.DB.prepare('SELECT id, game_id, n, status, title, notes, error, created_at FROM versions WHERE id=? AND player_id=?').bind(vid, p.id).first();
  if (!v) return fail(404, 'Not found.');
  if (v.status === 'building') {
    if (now() - v.created_at > STALE_MS) { await markFailed(env, vid, 'Took too long'); v.status = 'failed'; v.error = 'Took too long'; }
    else {
      try {
        const live = await (await env.RUNNER.get(env.RUNNER.idFromName(vid)).fetch('https://runner/status')).json();
        return json({ ...v, live });
      } catch { return json({ ...v, live: { phase: 'starting' } }); }
    }
  }
  return json(v);
}

async function getVersion(env, p, vid) {
  const v = await env.DB.prepare("SELECT id, game_id, n, title, notes, html, rating, status FROM versions WHERE id=? AND player_id=?").bind(vid, p.id).first();
  return v ? json(v) : fail(404, 'Not found.');
}

async function rate(req, env, p) {
  const b = await body(req);
  const r = Math.max(1, Math.min(5, Math.round(+b.rating || 0)));
  const v = await env.DB.prepare('SELECT id, game_id, n FROM versions WHERE id=? AND player_id=?').bind(b.version_id, p.id).first();
  if (!v) return fail(404, 'Not found.');
  await env.DB.prepare('UPDATE versions SET rating=? WHERE id=?').bind(r, v.id).run();
  await event(env, p.id, v.game_id, 'rate', { n: v.n, rating: r });
  return json({ ok: true });
}

async function crash(req, env, p) {
  const b = await body(req);
  await event(env, p.id, clip(b.game_id, 40), 'crash', { n: b.n, error: clip(b.error, 300) });
  return json({ ok: true });
}

// Heartbeat every ~20s while the app is open: adds time to the session, player, game and version.
async function ping(req, env, p) {
  const b = await body(req);
  const secs = Math.max(0, Math.min(60, Math.round(+b.secs || 0)));
  const sid = clip(b.sid, 40), mode = b.mode;
  if (!sid) return fail(400, 'no session');
  const t = now();
  const play = mode === 'play' ? secs : 0, build = mode === 'build' ? secs : 0;
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO sessions (id, player_id, device, started_at, last_at, secs, play_secs, build_secs) VALUES (?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET last_at=excluded.last_at, secs=secs+excluded.secs, play_secs=play_secs+excluded.play_secs, build_secs=build_secs+excluded.build_secs`)
      .bind(sid, p.id, clip(b.device, 30), t - secs * 1000, t, secs, play, build),
    env.DB.prepare('UPDATE players SET total_secs=total_secs+?, last_seen=? WHERE id=?').bind(secs, t, p.id),
    ...(play && b.game_id ? [env.DB.prepare('UPDATE games SET play_secs=play_secs+? WHERE id=? AND player_id=?').bind(play, b.game_id, p.id)] : []),
    ...(play && b.version_id ? [env.DB.prepare('UPDATE versions SET play_secs=play_secs+? WHERE id=? AND player_id=?').bind(play, b.version_id, p.id)] : []),
  ]);
  return json({ ok: true });
}

async function markFailed(env, vid, error) {
  const v = await env.DB.prepare("SELECT player_id, game_id, n FROM versions WHERE id=? AND status='building'").bind(vid).first();
  if (!v) return;
  await env.DB.prepare("UPDATE versions SET status='failed', error=? WHERE id=?").bind(clip(error, 300), vid).run();
  await event(env, v.player_id, v.game_id, 'build_failed', { n: v.n, error: clip(error, 300) });
}
async function expireStale(env) {
  const old = (await env.DB.prepare("SELECT id FROM versions WHERE status='building' AND created_at < ?").bind(now() - STALE_MS).all()).results;
  for (const r of old) await markFailed(env, r.id, 'Took too long');
}

// ---------- admin API (Gary + Erik) ----------
async function admin(req, env, path) {
  if (!env.ADMIN_KEY || !safeEq(req.headers.get('X-Admin-Key'), env.ADMIN_KEY)) return fail(401, 'Wrong admin key.');
  await expireStale(env);
  if (path === '/api/admin/overview') {
    const players = (await env.DB.prepare(`SELECT p.id, p.nickname, p.device, p.created_at, p.last_seen, p.total_secs,
      (SELECT COUNT(*) FROM sessions s WHERE s.player_id=p.id) sessions,
      (SELECT COUNT(*) FROM games g WHERE g.player_id=p.id) games,
      (SELECT COUNT(*) FROM versions v WHERE v.player_id=p.id AND v.status='ready') builds,
      (SELECT COALESCE(SUM(play_secs),0) FROM games g WHERE g.player_id=p.id) play_secs,
      (SELECT ROUND(AVG(rating),1) FROM versions v WHERE v.player_id=p.id AND rating IS NOT NULL) avg_rating,
      (SELECT ROUND(COALESCE(SUM(cost_cents),0),1) FROM versions v WHERE v.player_id=p.id) cost_cents
      FROM players p ORDER BY p.last_seen DESC`).all()).results;
    const recent = (await env.DB.prepare(`SELECT e.*, p.nickname, g.title game_title FROM events e LEFT JOIN players p ON p.id=e.player_id LEFT JOIN games g ON g.id=e.game_id ORDER BY e.id DESC LIMIT 150`).all()).results;
    const totals = await env.DB.prepare(`SELECT (SELECT COUNT(*) FROM players) players, (SELECT COUNT(*) FROM games) games,
      (SELECT COUNT(*) FROM versions WHERE status='ready') builds, (SELECT COUNT(*) FROM versions WHERE status='failed') failed,
      (SELECT COALESCE(SUM(secs),0) FROM sessions) secs, (SELECT COUNT(*) FROM sessions) sessions,
      (SELECT ROUND(COALESCE(SUM(cost_cents),0),1) FROM versions) cost_cents,
      (SELECT COUNT(*) FROM versions WHERE day=? AND status!='failed') today_builds`).bind(today()).first();
    return json({ players, recent, totals, limits: { perPlayer: +env.DAILY_PER_PLAYER || 15, total: +env.DAILY_TOTAL || 120 }, model: env.MODEL, demo: !env.ANTHROPIC_API_KEY || env.MOCK === '1' });
  }
  let m;
  if ((m = path.match(/^\/api\/admin\/player\/([\w-]+)$/))) {
    const player = await env.DB.prepare('SELECT id, nickname, device, created_at, last_seen, total_secs FROM players WHERE id=?').bind(m[1]).first();
    if (!player) return fail(404, 'Not found.');
    const games = (await env.DB.prepare('SELECT * FROM games WHERE player_id=? ORDER BY created_at').bind(m[1]).all()).results;
    const versions = (await env.DB.prepare('SELECT id, game_id, n, base_n, request, status, title, notes, error, rating, play_secs, model, tokens_in, tokens_out, cost_cents, build_ms, created_at FROM versions WHERE player_id=? ORDER BY game_id, n').bind(m[1]).all()).results;
    const sessions = (await env.DB.prepare('SELECT * FROM sessions WHERE player_id=? ORDER BY started_at DESC LIMIT 100').bind(m[1]).all()).results;
    for (const g of games) g.versions = versions.filter((v) => v.game_id === g.id);
    return json({ player, games, sessions });
  }
  if ((m = path.match(/^\/api\/admin\/version\/([\w-]+)$/))) {
    const v = await env.DB.prepare('SELECT id, n, title, notes, html FROM versions WHERE id=?').bind(m[1]).first();
    return v ? json(v) : fail(404, 'Not found.');
  }
  if (path === '/api/admin/export') {
    const rows = (await env.DB.prepare(`SELECT v.created_at, p.nickname, g.id game_id, COALESCE(g.title,'') game, v.n version, v.status, v.request, v.notes, v.rating, v.play_secs, v.build_ms, v.tokens_in, v.tokens_out, v.cost_cents, v.model
      FROM versions v JOIN players p ON p.id=v.player_id JOIN games g ON g.id=v.game_id ORDER BY v.created_at`).all()).results;
    const cols = Object.keys(rows[0] || { created_at: 0 });
    const esc = (x) => { x = x == null ? '' : String(x); return /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
    const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(c === 'created_at' ? new Date(r[c]).toISOString() : r[c])).join(','))].join('\n');
    return new Response(csv, { headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="game-builder-builds.csv"', ...CORS } });
  }
  return fail(404, 'Unknown admin path.');
}

// ---------- router ----------
export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url), path = url.pathname;
    try {
      if (path === '/' || path === '/api/health') return json({ ok: true, service: 'hb-game-builder', demo: !env.ANTHROPIC_API_KEY || env.MOCK === '1' });
      if (path === '/api/join' && req.method === 'POST') return await join(req, env);
      if (path.startsWith('/api/admin/')) return await admin(req, env, path);
      const p = await authPlayer(req, env);
      if (!p) return fail(401, 'Please sign in again.');
      let m;
      if (path === '/api/me') return await me(env, p);
      if (path === '/api/games' && req.method === 'POST') return await newGame(req, env, p);
      if ((m = path.match(/^\/api\/games\/([\w-]+)\/build$/)) && req.method === 'POST') return await rebuild(req, env, p, m[1]);
      if ((m = path.match(/^\/api\/builds\/([\w-]+)$/))) return await buildStatus(env, p, m[1]);
      if ((m = path.match(/^\/api\/versions\/([\w-]+)$/))) return await getVersion(env, p, m[1]);
      if (path === '/api/rate' && req.method === 'POST') return await rate(req, env, p);
      if (path === '/api/crash' && req.method === 'POST') return await crash(req, env, p);
      if (path === '/api/ping' && req.method === 'POST') return await ping(req, env, p);
      return fail(404, 'Not found.');
    } catch (e) {
      console.error(e);
      return fail(500, 'Something went wrong on our side. Try again in a moment.');
    }
  },
};

// ---------- the builder: one Durable Object per build, so a build keeps going even if the phone sleeps ----------
export class BuildRunner extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.live = null; }

  async fetch(req) {
    const path = new URL(req.url).pathname;
    if (path === '/start') {
      await this.ctx.storage.put('job', await req.json());
      await this.ctx.storage.setAlarm(Date.now() + 5);
      this.live = { phase: 'starting' };
      return new Response('ok');
    }
    if (path === '/status') return Response.json(this.live || { phase: 'starting' });
    return new Response('?', { status: 404 });
  }

  async alarm() {
    const job = await this.ctx.storage.get('job');
    if (!job) return;
    await this.ctx.storage.delete('job'); // never re-run (and re-bill) a build if this alarm retries
    const env = this.env;
    try {
      await runBuild(env, job, (live) => { this.live = live; });
    } catch (e) {
      console.error('build failed', e);
      this.live = { phase: 'failed' };
      await markFailed(env, job.vid, e && e.message ? e.message : String(e));
    }
  }
}

function extract(text) {
  const tag = (t) => { const m = text.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)); return m ? m[1].trim() : null; };
  let html = tag('game');
  if (html) html = html.replace(/^```(?:html)?\s*/i, '').replace(/```\s*$/, '').trim();
  return { title: tag('title'), notes: tag('notes'), html };
}

async function runBuild(env, job, setLive) {
  const t0 = now();
  const db = env.DB;
  const player = job.player;
  const game = await db.prepare('SELECT * FROM games WHERE id=?').bind(job.game.id).first();
  let userMsg;
  if (!job.base) userMsg = firstBuildMessage(player, game);
  else {
    const base = await db.prepare('SELECT n, html, rating FROM versions WHERE id=?').bind(job.base.id).first();
    const history = (await db.prepare("SELECT n, request, rating FROM versions WHERE game_id=? AND status='ready' AND n<=? ORDER BY n").bind(game.id, base.n).all()).results
      .map((h, i) => ({ ...h, request: i === 0 ? 'the original idea' : h.request }));
    userMsg = nextBuildMessage(player, game, base, history, job.request, job.n);
  }

  let text = '', usage = { in: 0, out: 0 }, model = env.MODEL || 'claude-opus-5-5', lastPush = 0;
  const push = (phase, force) => {
    const t = now();
    if (!force && t - lastPush < 250) return;
    lastPush = t;
    const e = extract(text + '</notes></title>');
    const codeStart = text.indexOf('<game>');
    const code = codeStart >= 0 ? text.slice(codeStart + 6) : '';
    setLive({ phase, chars: code.length, lines: code ? code.split('\n').length : 0, title: e.title, notes: e.notes, tail: code.split('\n').slice(-7).join('\n').slice(-600) });
  };

  if (!env.ANTHROPIC_API_KEY || env.MOCK === '1') {
    model = 'demo';
    const out = mockOutput({ ...job, game });
    setLive({ phase: 'thinking' });
    await new Promise((r) => setTimeout(r, 1500));
    for (let i = 0; i < out.length; i += 90) { text = out.slice(0, i + 90); push('writing', true); await new Promise((r) => setTimeout(r, 60)); }
  } else {
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    setLive({ phase: 'thinking' });
    const stream = client.beta.messages.stream({
      model,
      max_tokens: 48000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      thinking: { type: 'adaptive' },
      output_config: { effort: env.EFFORT || 'low' },
      system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: userMsg }],
    });
    for await (const ev of stream) {
      if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') { text += ev.delta.text; push('writing'); }
    }
    const final = await stream.finalMessage();
    usage = { in: (final.usage.input_tokens || 0) + (final.usage.cache_read_input_tokens || 0) + (final.usage.cache_creation_input_tokens || 0), out: final.usage.output_tokens || 0 };
    if (final.stop_reason === 'refusal') throw new Error('The builder couldn\'t make that one. Try asking a different way.');
    if (final.stop_reason === 'max_tokens') throw new Error('The game got too big to finish. Try a smaller change.');
  }

  const out = extract(text);
  if (!out.html || !/<script/i.test(out.html)) throw new Error('The build came out broken. Try again.');
  const [pi, po] = PRICES[model] || [4, 20];
  const cost = (usage.in * pi + usage.out * po) / 1e4; // cents
  const title = clip(out.title || game.title || 'My Game', 60);
  await db.batch([
    db.prepare("UPDATE versions SET status='ready', title=?, notes=?, html=?, model=?, tokens_in=?, tokens_out=?, cost_cents=?, build_ms=? WHERE id=?")
      .bind(title, clip(out.notes, 1000), out.html, model, usage.in, usage.out, Math.round(cost * 10) / 10, now() - t0, job.vid),
    db.prepare('UPDATE games SET title=?, current_n=?, updated_at=? WHERE id=?').bind(title, job.n, now(), game.id),
  ]);
  await event(env, player.id, game.id, 'build_done', { n: job.n, secs: Math.round((now() - t0) / 1000), cost_cents: Math.round(cost * 10) / 10 });
  text = text || '';
  push('done', true);
}
