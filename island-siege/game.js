// Island Siege: graphics, controls, menus and friend rooms. The match rules live in sim.js.
import * as THREE from './lib/three.min.js';
import { Sim, TEAMS, N, C, DT, SHOP, SWORDS, ARMOR, itemCost, CORE_HP, PLAYER_HP, STORM_AT, makeMap } from './sim.js';
import * as Net from './net.js';

const VERSION = 3;
// The lead designer gets her nickname here once she picks one (nickname only).
const DESIGNER = 'Addy';
const $ = (id) => document.getElementById(id);
const show = (id, on = true) => $(id).classList.toggle('hide', !on);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const TOUCH = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0;

// ---------------- save / profile ----------------
const SAVE = 'isg-save-v1';
const HATS = [
  { n: 'None', i: '🙂', lv: 1 }, { n: 'Cap', i: '🧢', lv: 2 }, { n: 'Horns', i: '😈', lv: 3 }, { n: 'Halo', i: '😇', lv: 4 },
  { n: 'Crown', i: '👑', lv: 6 }, { n: 'Antenna', i: '📡', lv: 8 }, { n: 'Dragon Spikes', i: '🐉', lv: 10 }, { n: 'Prism Visor', i: '🕶️', lv: 13 },
];
const DAILY = [
  { id: 'cores', t: 'Break an enemy Core', goal: 1 }, { id: 'kos', t: 'Knock 3 players into the clouds', goal: 3 },
  { id: 'placed', t: 'Place 60 blocks', goal: 60 }, { id: 'win', t: 'Win a match', goal: 1 },
  { id: 'chests', t: 'Crack a sky chest', goal: 1 }, { id: 'kills', t: 'Beat 6 players', goal: 6 },
];
const CLUES = [
  'Sky chests land on lonely rocks. Bridge out and smack them for Prisms.',
  'The middle island makes Prisms. Prisms buy the best blade in the game.',
  'Knock someone into the clouds and you take their Prisms.',
  'Fast Forge doubles your shards. Teams who buy it early snowball.',
  'Boom Berries blast through walls and cut bridges, people included.',
  'Stand still next to your Core and press BUILD to wall it in.',
  'Small rocks between islands have their own shard forges. Nobody guards them.',
];
let S = { name: '', xp: 0, lv: 1, games: 0, wins: 0, cores: 0, kos: 0, kills: 0, hat: 0, tut: 0, skill: 0, day: '', dch: 0, dprog: 0, ddone: 0, ideas: 0 };
try { Object.assign(S, JSON.parse(localStorage.getItem(SAVE) || '{}')); } catch (e) {}
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) {} };
window.__save = save;
// QA 2026-12-16: save the moment the phone locks or the app switches.
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
addEventListener('pagehide', save);
window.__S = () => S;
const need = (lv) => 60 + 40 * lv;
function today() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function daily() {
  if (S.day !== today()) { S.day = today(); const n = Math.floor(Date.now() / 864e5); S.dch = n % DAILY.length; S.dprog = 0; S.ddone = 0; save(); }
  return DAILY[S.dch];
}

// ---------------- three.js world ----------------
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, TOUCH ? 1.75 : 2));
renderer.shadowMap.enabled = !/noshadow/.test(location.search); renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 200);
{ // sky gradient
  const c = document.createElement('canvas'); c.width = 2; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#3d7bd9'); gr.addColorStop(0.55, '#8fc8ff'); gr.addColorStop(1, '#ffd9b0');
  g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t;
}
scene.fog = new THREE.Fog(0x9fd0ff, 28, 70);
const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x7a6248, 1.4); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
sun.position.set(C - 14, 30, C + 8); sun.target.position.set(C, 0, C); scene.add(sun, sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(TOUCH ? 1024 : 2048, TOUCH ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, near: 5, far: 70 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;

const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x3a86c8, roughness: 0.35, metalness: 0.1 }));
sea.rotation.x = -Math.PI / 2; sea.position.set(C, -22, C); scene.add(sea);

const clouds = [];
{
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
  const geo = new THREE.IcosahedronGeometry(1, 1);
  for (let k = 0; k < 16; k++) {
    const g = new THREE.Group();
    const n = 3 + ((Math.random() * 4) | 0);
    for (let j = 0; j < n; j++) { const m = new THREE.Mesh(geo, mat); m.position.set(j * 1.3 - n * 0.6, Math.random() * 0.6, Math.random() * 1.2); m.scale.setScalar(1 + Math.random() * 1.1); g.add(m); }
    g.position.set(Math.random() * 70 - 15, -9 - Math.random() * 8, Math.random() * 70 - 15); g.scale.set(1.5, 0.8, 1.2);
    g.userData.v = 0.3 + Math.random() * 0.5; scene.add(g); clouds.push(g);
  }
}

// shared geometry + materials
const BOX = new THREE.BoxGeometry(1, 1, 1);
const mStd = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85 }, o));
const COL = { grass: new THREE.Color(0x67c94f), grass2: new THREE.Color(0x58b845), dirt: new THREE.Color(0x8a5a35), stone: new THREE.Color(0xb7bfcc), stone2: new THREE.Color(0xa2abba), rock: new THREE.Color(0x8b8f99), plank: new THREE.Color(0xd9a066) };
const teamCol = TEAMS.map((t) => new THREE.Color(t.col));

const world = new THREE.Group(); scene.add(world);
let topMesh, bodyMesh, wallMesh, underMesh, deco;
const TOP_H = 0.32;
function buildTiles(V) {
  if (topMesh) { world.remove(topMesh, bodyMesh, wallMesh); topMesh.dispose(); bodyMesh.dispose(); wallMesh.dispose(); }
  topMesh = new THREE.InstancedMesh(BOX, mStd(0xffffff, { roughness: 0.9 }), N * N);
  bodyMesh = new THREE.InstancedMesh(BOX, mStd(0xffffff), N * N);
  wallMesh = new THREE.InstancedMesh(BOX, mStd(0xffffff, { roughness: 0.75 }), N * N);
  [topMesh, bodyMesh, wallMesh].forEach((m) => { m.castShadow = true; m.receiveShadow = true; world.add(m); });
  refreshTiles(V);
}
const _m = new THREE.Matrix4(), _c = new THREE.Color(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function hash(i) { let x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); }
function refreshTiles(V) {
  let a = 0, b = 0, w = 0;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const i = z * N + x, f = V.floor[i];
    if (f) {
      const h = hash(i);
      if (f === 3) { // plank, tinted with the team colour
        _c.copy(COL.plank).lerp(teamCol[V.fteam[i]], 0.45).offsetHSL(0, 0, (h - 0.5) * 0.06);
        _m.compose(_p.set(x, -0.45, z), _q.identity(), _s.set(0.96, 0.9, 0.96)); topMesh.setMatrixAt(a, _m); topMesh.setColorAt(a++, _c);
      } else {
        const top = f === 1 ? (h > 0.5 ? COL.grass : COL.grass2) : f === 2 ? (h > 0.5 ? COL.stone : COL.stone2) : COL.rock;
        _c.copy(top).offsetHSL(0, 0, (h - 0.5) * 0.05);
        _m.compose(_p.set(x, -TOP_H / 2, z), _q.identity(), _s.set(1, TOP_H, 1)); topMesh.setMatrixAt(a, _m); topMesh.setColorAt(a++, _c);
        _c.copy(f === 1 ? COL.dirt : COL.rock).offsetHSL(0, 0, (h - 0.5) * 0.08 - (f === 2 ? 0.05 : 0));
        _m.compose(_p.set(x, -TOP_H - 0.5, z), _q.identity(), _s.set(1, 1, 1)); bodyMesh.setMatrixAt(b, _m); bodyMesh.setColorAt(b++, _c);
      }
    }
    const wl = V.wall[i];
    if (wl) {
      _c.copy(wl === 2 ? COL.stone2 : COL.plank).lerp(teamCol[V.wteam[i]], wl === 2 ? 0.12 : 0.35);
      _m.compose(_p.set(x, 0.5, z), _q.identity(), _s.set(0.98, 1, 0.98)); wallMesh.setMatrixAt(w, _m); wallMesh.setColorAt(w++, _c);
    }
  }
  [[topMesh, a], [bodyMesh, b], [wallMesh, w]].forEach(([m, n]) => { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingSphere(); });
}
function buildUnder(V) { // floating-island roots, crystals and grass tufts (looks only)
  if (underMesh) { world.remove(underMesh, deco); }
  const list = [], dl = [];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const f = V.floor[z * N + x]; if (!f || f === 3) continue;
    let nb = 0; for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, zz = z + dz; if (xx >= 0 && zz >= 0 && xx < N && zz < N && V.floor[zz * N + xx] && V.floor[zz * N + xx] !== 3) nb++; }
    const depth = Math.max(0, Math.round((nb / 25) * (f === 4 ? 2 : 5) + hash(x * 7 + z) * 1.5));
    for (let k = 0; k < depth; k++) { const sc = 1 - (k + 1) / (depth + 1.5) * 0.85; list.push([x, -1.82 - k, z, sc, f, k]); }
    if (f === 1 && hash(x * 31 + z * 17) > 0.72) dl.push([x + (hash(x + z) - 0.5) * 0.6, z + (hash(x - z) - 0.5) * 0.6, hash(x * z)]);
  }
  underMesh = new THREE.InstancedMesh(BOX, mStd(0xffffff), list.length);
  list.forEach(([x, y, z, sc, f, k], j) => {
    _m.compose(_p.set(x, y, z), _q.identity(), _s.set(sc, 1, sc)); underMesh.setMatrixAt(j, _m);
    _c.copy(f === 1 ? COL.dirt : COL.rock).offsetHSL(0, 0, -0.04 * k - 0.03); underMesh.setColorAt(j, _c);
  });
  deco = new THREE.InstancedMesh(new THREE.ConeGeometry(0.09, 0.28, 4), mStd(0x7fe060), dl.length);
  dl.forEach(([x, z, h], j) => { _m.compose(_p.set(x, 0.12, z), _q.identity(), _s.setScalar(0.8 + h)); deco.setMatrixAt(j, _m); _c.set(h > 0.8 ? 0xffe066 : h > 0.6 ? 0xff8fb1 : 0x7fe060); deco.setColorAt(j, _c); });
  underMesh.receiveShadow = true; world.add(underMesh, deco);
}

// sprites for labels
function labelSprite(text, color = '#fff', size = 34, bg = '#0009') {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  g.font = '900 ' + size + 'px system-ui,sans-serif'; const w = Math.ceil(g.measureText(text).width) + 24;
  c.width = w; c.height = size + 16; g.font = '900 ' + size + 'px system-ui,sans-serif';
  g.fillStyle = bg; if (g.roundRect) { g.beginPath(); g.roundRect(0, 0, w, c.height, 12); g.fill(); } else g.fillRect(0, 0, w, c.height);
  g.fillStyle = color; g.textBaseline = 'middle'; g.fillText(text, 12, c.height / 2 + 1);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(w / c.height * 0.42, 0.42, 1); s.renderOrder = 5; return s;
}
function barSprite(color) {
  const g = new THREE.Group();
  const bg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x000000, opacity: 0.6, transparent: true, depthTest: false }));
  bg.scale.set(0.9, 0.11, 1); bg.renderOrder = 4;
  const fg = new THREE.Sprite(new THREE.SpriteMaterial({ color, depthTest: false })); fg.center.set(0, 0.5); fg.position.x = -0.43; fg.scale.set(0.86, 0.07, 1); fg.renderOrder = 5;
  g.add(bg, fg); g.userData.fg = fg; g.set = (f) => { fg.scale.x = Math.max(0.001, 0.86 * f); }; return g;
}

// objects: cores, forges, shops, chest
let objs = { cores: [], gens: [], shops: [], chest: null };
function buildObjects(V) {
  [...objs.cores, ...objs.gens, ...objs.shops].forEach((o) => world.remove(o.g)); if (objs.chest) world.remove(objs.chest);
  objs = { cores: [], gens: [], shops: [], chest: null };
  const map = V.layout;
  map.cores.forEach((c) => {
    const g = new THREE.Group(); g.position.set(c.x, 0, c.z);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.35, 8), mStd(0x3b3f55, { roughness: 0.6 })); ped.position.y = 0.17; ped.castShadow = true;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), new THREE.MeshStandardMaterial({ color: TEAMS[c.team].col, emissive: TEAMS[c.team].col, emissiveIntensity: 0.9, roughness: 0.2, metalness: 0.3, flatShading: true }));
    crystal.position.y = 1.0; crystal.scale.y = 1.5; crystal.castShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 6, 24), new THREE.MeshBasicMaterial({ color: TEAMS[c.team].col })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.5;
    const light = TOUCH ? new THREE.Group() : new THREE.PointLight(TEAMS[c.team].col, 6, 5, 1.6); light.position.y = 1.2;
    const bar = barSprite(TEAMS[c.team].col); bar.position.y = 2.0;
    g.add(ped, crystal, ring, light, bar); world.add(g);
    objs.cores.push({ g, crystal, ring, light, bar, team: c.team, hp: CORE_HP, shake: 0 });
  });
  map.gens.forEach((gd) => {
    const g = new THREE.Group(); g.position.set(gd.x, 0, gd.z);
    const prism = gd.kind === 'prism';
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.18, 6), mStd(prism ? 0x5b5f7a : 0x6b4a2b)); ped.position.y = 0.09; ped.receiveShadow = true;
    const col = prism ? 0x7cf5ff : 0xffa63d;
    const gem = new THREE.Mesh(prism ? new THREE.OctahedronGeometry(0.2) : new THREE.TetrahedronGeometry(0.2), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.7, flatShading: true }));
    gem.position.y = 0.6; gem.castShadow = true;
    const pile = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.09), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.4, flatShading: true }), 10); pile.count = 0;
    for (let k = 0; k < 10; k++) { _m.compose(_p.set(Math.cos(k * 2.4) * 0.22, 0.24 + Math.floor(k / 5) * 0.12, Math.sin(k * 2.4) * 0.22), _q.setFromEuler(new THREE.Euler(k, k * 2, 0)), _s.setScalar(1)); pile.setMatrixAt(k, _m); }
    g.add(ped, gem, pile); world.add(g); objs.gens.push({ g, gem, pile, kind: gd.kind });
  });
  map.shops.forEach((s) => {
    const g = new THREE.Group(); g.position.set(s.x, 0, s.z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), mStd(0x9a6a3c)); base.position.y = 0.35; base.castShadow = true;
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 0.96), mStd(0xe9d3a8)); top.position.y = 0.74;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.5, 4), mStd(TEAMS[s.team].col, { roughness: 0.6 })); roof.position.y = 1.35; roof.rotation.y = Math.PI / 4; roof.castShadow = true;
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.4, 0.07), mStd(0x6b4a2b)); p1.position.set(-0.4, 0.95, -0.4);
    const p2 = p1.clone(); p2.position.set(0.4, 0.95, 0.4); const p3 = p1.clone(); p3.position.set(-0.4, 0.95, 0.4); const p4 = p1.clone(); p4.position.set(0.4, 0.95, -0.4);
    const lab = labelSprite('🛒 SHOP', '#fff', 30, '#1f8a35dd'); lab.position.y = 1.95;
    g.add(base, top, roof, p1, p2, p3, p4, lab); world.add(g); objs.shops.push({ g });
  });
}
function setChest(x, z) {
  if (objs.chest) { world.remove(objs.chest); objs.chest = null; }
  if (x < 0) return;
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.45), mStd(0xc8862b, { roughness: 0.5 })); box.position.y = 0.2; box.castShadow = true;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 0.49), mStd(0xffd34d, { metalness: 0.5, roughness: 0.3 })); lid.position.y = 0.46;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 14, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff1a0, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 7;
  g.add(box, lid, beam); world.add(g); objs.chest = g;
}

// characters
const SKIN = 0xffd7b0;
function makeHat(h, col) {
  const g = new THREE.Group();
  if (h === 1) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.5), mStd(col)); const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.25), mStd(col)); b.position.set(0, -0.04, 0.3); g.add(c, b); }
  if (h === 2) { [-1, 1].forEach((s) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.28, 6), mStd(0xfff4e0)); m.position.set(s * 0.18, 0.08, 0); m.rotation.z = -s * 0.4; g.add(m); }); }
  if (h === 3) { const m = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffe066 })); m.rotation.x = Math.PI / 2; m.position.y = 0.22; g.add(m); }
  if (h === 4) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.16, 8, 1, true), mStd(0xffd34d, { metalness: 0.7, roughness: 0.25, side: THREE.DoubleSide })); m.position.y = 0.04; g.add(m); for (let k = 0; k < 5; k++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 4), m.material); const a = (k / 5) * Math.PI * 2; s.position.set(Math.cos(a) * 0.21, 0.16, Math.sin(a) * 0.21); g.add(s); } }
  if (h === 5) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3), mStd(0x333333)); st.position.y = 0.15; const b = new THREE.Mesh(new THREE.SphereGeometry(0.06), new THREE.MeshStandardMaterial({ color: 0xff3355, emissive: 0xff3355 })); b.position.y = 0.32; g.add(st, b); }
  if (h === 6) { for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 4), mStd(0x3cc47a)); s.position.set(0, 0.06, 0.18 - k * 0.14); s.rotation.x = -0.4; g.add(s); } }
  if (h === 7) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.06), new THREE.MeshStandardMaterial({ color: 0x7cf5ff, emissive: 0x2a9bbb, metalness: 0.6, roughness: 0.1 })); v.position.set(0, -0.15, 0.25); g.add(v); }
  return g;
}
function makeChar(team, name, hat, me) {
  const col = TEAMS[team].col, g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const shirt = mStd(col, { roughness: 0.7 }), pants = mStd(new THREE.Color(col).multiplyScalar(0.45)), skin = mStd(SKIN);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.28), shirt); torso.position.y = 0.72;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), skin); head.position.y = 1.2;
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x1a1a2a });
  [-0.1, 0.1].forEach((x) => { const e = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.02), eyeM); e.position.set(x, 1.22, 0.215); body.add(e); });
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.44), mStd(0x3a2a1e)); hair.position.y = 1.4;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 0.2), pants), legR = legL.clone();
  legL.geometry.translate(0, -0.23, 0); legL.position.set(-0.12, 0.47, 0); legR.position.set(0.12, 0.47, 0);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.44, 0.16), shirt); armL.geometry.translate(0, -0.2, 0);
  const armR = new THREE.Mesh(armL.geometry, shirt); armL.position.set(-0.31, 0.95, 0); armR.position.set(0.31, 0.95, 0);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.62), mStd(0xd0d6e0, { metalness: 0.6, roughness: 0.3 })); blade.position.set(0, -0.4, 0.3);
  armR.add(blade);
  const hatG = makeHat(hat, col); hatG.position.y = 1.45;
  body.add(torso, head, hair, legL, legR, armL, armR, hatG);
  body.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const tag = labelSprite(name, me ? '#ffe066' : TEAMS[team].css, 30); tag.position.y = 2.05;
  const bar = barSprite(me ? 0x55ff77 : TEAMS[team].col); bar.position.y = 1.82;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.48, 24), new THREE.MeshBasicMaterial({ color: me ? 0xffffff : col, transparent: true, opacity: me ? 0.9 : 0.5, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
  g.add(tag, bar, ring);
  return { g, body, legL, legR, armL, armR, blade, tag, bar, shirt, walk: 0 };
}
const BLADE_COL = [0xb08a5a, 0x9aa0a8, 0xe0e6f0, 0x7cf5ff];

// particles
const PMAX = 400;
const parts = new THREE.InstancedMesh(BOX, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, emissive: 0x222222 }), PMAX); parts.count = 0; parts.frustumCulled = false; scene.add(parts);
const plist = [];
function burst(x, y, z, color, n = 10, sp = 3, size = 0.12, life = 0.8, up = 3) {
  const col = new THREE.Color(color);
  for (let k = 0; k < n && plist.length < PMAX; k++) plist.push({ x, y, z, vx: (Math.random() - 0.5) * sp, vy: Math.random() * up + 1, vz: (Math.random() - 0.5) * sp, life, t: 0, size: size * (0.6 + Math.random() * 0.8), col });
}
function stepParts(dt) {
  for (let k = plist.length - 1; k >= 0; k--) { const p = plist[k]; p.t += dt; if (p.t > p.life) { plist.splice(k, 1); continue; } p.vy -= 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.05 && p.y > -0.5 && V && V.floor[Math.round(p.z) * N + Math.round(p.x)]) { p.y = 0.05; p.vy *= -0.3; p.vx *= 0.7; p.vz *= 0.7; } }
  plist.forEach((p, k) => { const s = p.size * (1 - p.t / p.life); _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(new THREE.Euler(p.t * 6, p.t * 4, 0)), _s.setScalar(s)); parts.setMatrixAt(k, _m); parts.setColorAt(k, p.col); });
  parts.count = plist.length; parts.instanceMatrix.needsUpdate = true; if (parts.instanceColor) parts.instanceColor.needsUpdate = true;
}
// pixel effects (PVFX Foundry, CC0, fx/PVFX-LICENSE.txt): [frame w, h, cols, frames, ms per frame]
const FXD = {hit:[64,64,8,8,80],rock:[64,56,8,18,60],wood:[50,40,8,14,60],break:[64,64,8,11,65],boom:[128,128,8,18,70],ko:[112,96,8,11,65],fw:[64,80,8,23,65],poof:[48,48,8,13,70],spawn:[64,64,8,15,65],chest:[72,80,8,18,70],coin:[32,32,8,10,60],gem:[40,48,8,15,60]};
const FXT = {}, fxl = [];
function fxTex(k) {
  if (!FXT[k]) { const img = new Image(), t = new THREE.CanvasTexture(img); img.onload = () => { t.needsUpdate = true; fxl.forEach((f) => { if (f.k === k) f.sp.material.map.needsUpdate = true; }); }; img.src = 'fx/' + k + '.png'; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = 1003; /* NearestFilter, not in our three build */ t.generateMipmaps = false; FXT[k] = t; }
  return FXT[k];
}
Object.keys(FXD).forEach(fxTex);
function vfx(k, x, y, z, size = 1) {
  const d = FXD[k]; if (!d || fxl.length > 40) return;
  const rows = Math.ceil(d[3] / d[2]), map = fxTex(k).clone(); map.repeat.set(1 / d[2], 1 / rows);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
  sp.scale.set(size * d[0] / 64, size * d[1] / 64, 1); sp.position.set(x, y, z); sp.renderOrder = 4; scene.add(sp);
  const f = { sp, d, rows, t: 0, k }; fxl.push(f); fxFrame(f, 0);
}
function fxFrame(f, i) { const d = f.d; f.sp.material.map.offset.set((i % d[2]) / d[2], 1 - (Math.floor(i / d[2]) + 1) / f.rows); }
function stepFx(dt) {
  for (let k = fxl.length - 1; k >= 0; k--) { const f = fxl[k]; f.t += dt; const i = Math.floor(f.t * 1000 / f.d[4]);
    if (i >= f.d[3]) { scene.remove(f.sp); f.sp.material.map.dispose(); f.sp.material.dispose(); fxl.splice(k, 1); } else fxFrame(f, i); }
}
const boomMeshes = [];
const boomGeo = new THREE.SphereGeometry(0.2, 12, 8), boomMat = new THREE.MeshStandardMaterial({ color: 0x8a3cff, emissive: 0x5a1ab0, roughness: 0.4 });
// guide arrow for the coach
const arrow = new THREE.Group();
{ const cone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.8, 4), new THREE.MeshBasicMaterial({ color: 0xffd166, depthTest: false })); cone.rotation.x = Math.PI; cone.renderOrder = 6;
  const ringM = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 32), new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.8, depthWrite: false })); ringM.rotation.x = -Math.PI / 2; arrow.add(cone, ringM); arrow.userData = { cone, ringM }; }
arrow.visible = false; scene.add(arrow);
// build preview
const ghost = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, depthWrite: false })); ghost.visible = false; scene.add(ghost);

// floating DOM text
function ftext(x, y, z, text, color = '#fff') {
  const v = new THREE.Vector3(x, y, z).project(camera); if (v.z > 1) return;
  const d = document.createElement('div'); d.className = 'ft'; d.textContent = text; d.style.color = color;
  d.style.left = ((v.x + 1) / 2) * innerWidth + 'px'; d.style.top = ((1 - v.y) / 2) * innerHeight + 'px';
  document.body.appendChild(d); setTimeout(() => d.remove(), 1000);
}
let toastT = 0;
function toast(t, ms = 2400) { const el = $('toast'); el.textContent = t; show('toast'); clearTimeout(toastT); toastT = setTimeout(() => show('toast', false), ms); }
function buzz(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }

// ---------------- audio (tiny synth, no files) ----------------
let AC = null;
function sfx(kind) {
  try {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.connect(g); g.connect(AC.destination);
    const P = { hit: [220, 90, 'square', 0.08, 0.12], place: [520, 380, 'triangle', 0.05, 0.07], get: [880, 1320, 'sine', 0.06, 0.12], break: [160, 60, 'sawtooth', 0.07, 0.2], core: [120, 30, 'sawtooth', 0.15, 0.7], buy: [660, 990, 'triangle', 0.07, 0.15], boom: [90, 30, 'sawtooth', 0.15, 0.5], swing: [300, 200, 'triangle', 0.03, 0.06], alarm: [700, 500, 'square', 0.05, 0.3], win: [523, 1046, 'triangle', 0.1, 0.8] }[kind];
    if (!P) return; o.type = P[2]; o.frequency.setValueAtTime(P[0], t); o.frequency.exponentialRampToValueAtTime(P[1], t + P[4]);
    g.gain.setValueAtTime(P[3], t); g.gain.exponentialRampToValueAtTime(0.0001, t + P[4]); o.start(t); o.stop(t + P[4] + 0.02);
  } catch (e) {}
}

// ---------------- match view (same for host and friends) ----------------
let V = null; // what this phone draws
let mode = 'menu', role = 'solo', sim = null, myId = 0;
let hostRoom = null, conns = [], lobby = null, conn = null, lastSnapAt = 0;
function newView(info) {
  const layout = makeLayout(info.seed);
  V = { floor: Uint8Array.from(info.floor), fteam: Uint8Array.from(info.fteam), wall: Uint8Array.from(info.wall), wteam: Uint8Array.from(info.wteam), layout, players: new Map(), cores: layout.cores.map(() => CORE_HP), gens: [], tf: [0, 0, 0, 0], time: 0, storm: 0, booms: [], inv: [0, 0, 12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], over: false, dirty: false, start: performance.now() };
  for (const p of info.players) {
    const ch = makeChar(p.team, p.name, p.hat, p.id === myId); scene.add(ch.g);
    V.players.set(p.id, Object.assign({}, p, { ch, x: 0, z: 0, tx: 0, tz: 0, face: 0, tface: 0, hp: PLAYER_HP, flags: 1, fall: 0, resp: 0, sword: 0, armor: 0, seen: false, lastSwing: 0 }));
  }
  buildTiles(V); buildUnder(V); buildObjects(V);
  if (info.chest) setChest(info.chest[0], info.chest[1]);
}
function makeLayout(seed) { const m = makeMap(seed); return { cores: m.cores, gens: m.gens, shops: m.shops, spawns: m.spawns }; }
function clearView() {
  if (!V) return;
  V.players.forEach((p) => scene.remove(p.ch.g)); boomMeshes.forEach((b) => scene.remove(b)); boomMeshes.length = 0;
  setChest(-1); V = null; plist.length = 0;
}
function applySnap(s) {
  if (!V) return;
  V.time = s.tm; V.storm = s.st; V.tf = s.tf; V.gens = s.g;
  s.c.forEach((hp, t) => { const o = objs.cores[t]; if (hp < V.cores[t]) o.shake = 0.3; V.cores[t] = hp; });
  for (const a of s.p) {
    const p = V.players.get(a[0]); if (!p) continue;
    p.tx = a[1] / 100; p.tz = a[2] / 100; p.tface = a[3] / 100; p.hp = a[4]; const was = p.flags; p.flags = a[5]; p.fall = a[6] / 100; p.resp = a[7]; p.sword = a[8]; p.armor = a[9];
    if (!p.seen || ((was & 1) === 0 && (p.flags & 1))) { p.x = p.tx; p.z = p.tz; p.face = p.tface; p.seen = true; }
    if ((p.flags & 4) && !(was & 4)) { p.lastSwing = performance.now(); if (p.id === myId || Math.hypot(p.x - camT.x, p.z - camT.z) < 8) sfx('swing'); }
  }
  V.booms = s.b || [];
  if (s.inv) V.inv = s.inv;
}
function applyEv(list) {
  if (!V) return;
  for (const e of list) {
    const k = e[0];
    if (k === 't') { const i = e[1]; V.floor[i] = e[2]; V.fteam[i] = e[3]; V.wall[i] = e[4]; V.wteam[i] = e[5]; V.dirty = true; }
    else if (k === 'fx') fx(e[1], e[2], e[3], e[4]);
    else if (k === 'm') feed(e[1], e[2]);
    else if (k === 'chest') { setChest(e[1], e[2]); }
    else if (k === 'alarm') { if (e[1] === myTeam()) { alarm(); } }
    else if (k === 'corebreak') { if (e[1] === myTeam()) { banner('💔 YOUR CORE BROKE', 'No more respawns. Stay alive!', '#ff6b6b'); buzz([100, 60, 200]); } else if (e[2] === myId) { banner('💥 CORE BROKEN!', TEAMS[e[1]].name + ' can\'t respawn now', '#ffd166'); buzz(80); } }
    else if (k === 'ko') { if (e[1] === myId) { ftext(me().x, 2, me().z, e[3] ? '🌀 KNOCK-OFF!' : '⚔️ KO!', '#ffd166'); buzz(40); } if (e[2] === myId) buzz(150); }
    else if (k === 'need') { if (e[1] === myId) toast('Out of planks! Buy more at your 🛒 shop', 1600); }
    else if (k === 'buy') { if (e[1] === myId) { sfx('buy'); flashItem(e[2]); } }
    else if (k === 'throw') { }
    else if (k === 'teamout') { if (e[1] === myTeam()) banner('☠️ TEAM OUT', 'Watch the rest of the match', '#ff8a8a'); }
    else if (k === 'over') { V.over = true; setTimeout(() => endMatch(e[1], e[2]), 1600); banner(e[1] === myTeam() ? '🏆 VICTORY!' : 'MATCH OVER', TEAMS[e[1]] ? 'Team ' + TEAMS[e[1]].name + ' wins' : '', e[1] === myTeam() ? '#ffd166' : '#cfe3ff'); if (e[1] === myTeam()) sfx('win'); }
  }
}
function fx(kind, x, z, c) {
  const near = !V || Math.hypot(x - camT.x, z - camT.z) < 14;
  const tc = c >= 0 && c < 4 ? TEAMS[c].col : 0xffffff;
  if (kind === 'hit') { burst(x, 0.9, z, 0xff3344, 6, 3, 0.1, 0.5); vfx('hit', x, 0.9, z, 1.1); if (near) sfx('hit'); }
  else if (kind === 'place') { burst(x, 0.1, z, 0xd9a066, 4, 1.5, 0.08, 0.4, 1); if (near) sfx('place'); }
  else if (kind === 'chip') { burst(x, 0.6, z, c === 2 ? 0xaaaaaa : 0xd9a066, 4, 2, 0.1, 0.5); vfx(c === 2 ? 'rock' : 'wood', x, 0.7, z, 1); if (near) sfx('hit'); }
  else if (kind === 'break') { burst(x, 0.4, z, tc, 12, 4, 0.16, 0.9); vfx('break', x, 0.7, z, 1.4); if (near) sfx('break'); }
  else if (kind === 'hitk') { burst(x, 1, z, tc, 6, 3, 0.1, 0.6); vfx('hit', x, 1, z, 1.2); if (near) sfx('hit'); }
  else if (kind === 'core') { burst(x, 1, z, tc, 40, 8, 0.2, 1.4, 6); vfx('ko', x, 1.2, z, 2.6); vfx('fw', x, 2.2, z, 2.4); sfx('core'); shakeCam(0.5); }
  else if (kind === 'boom') { burst(x, 0.4, z, 0xff8a2a, 18, 7, 0.18, 0.9, 5); burst(x, 0.4, z, 0x8a3cff, 10, 5, 0.14, 0.8); vfx('boom', x, 1.1, z, 1.9); sfx('boom'); if (near) shakeCam(0.35); }
  else if (kind === 'poof' || kind === 'spawn') { burst(x, 0.8, z, kind === 'spawn' ? tc : 0xffffff, 10, 3, 0.14, 0.7); vfx(kind, x, 0.9, z, kind === 'spawn' ? 1.6 : 1.5); }
  else if (kind === 'gets' || kind === 'getp') { if (c === myId) { sfx('get'); burst(x, 0.5, z, kind === 'getp' ? 0x7cf5ff : 0xffa63d, 6, 2, 0.08, 0.5); vfx(kind === 'getp' ? 'gem' : 'coin', x, 1, z, 1.2); } }
  else if (kind === 'chest') { burst(x, 0.6, z, 0xffd34d, 28, 6, 0.15, 1.2, 6); vfx('chest', x, 1, z, 1.8); if (c === myId) { ftext(x, 1.5, z, '+3 💎 +10 🔶', '#7cf5ff'); sfx('win'); } }
  else if (kind === 'hitc') { burst(x, 0.5, z, 0xffd34d, 6, 2, 0.1, 0.5); if (near) sfx('hit'); }
  else if (kind === 'fall') { }
  else if (kind === 'shield') { burst(x, 0.9, z, 0x9fe8ff, 5, 2, 0.08, 0.4); }
}
function feed(text, team) {
  const d = document.createElement('div'); d.textContent = text; d.style.borderRightColor = team >= 0 ? TEAMS[team].css : '#fff';
  const f = $('feed'); f.prepend(d); while (f.children.length > 4) f.lastChild.remove(); setTimeout(() => d.remove(), 6000);
}
let bannerT = 0;
function banner(t, sub, color) { const b = $('banner'); b.innerHTML = esc(t) + (sub ? '<small>' + esc(sub) + '</small>' : ''); b.style.color = color || '#fff'; show('banner'); b.style.animation = 'none'; b.offsetWidth; b.style.animation = ''; clearTimeout(bannerT); bannerT = setTimeout(() => show('banner', false), 2400); }
let alarmT = 0;
function alarm() { const a = $('alarm'); a.style.opacity = 1; setTimeout(() => (a.style.opacity = 0), 500); if (performance.now() - alarmT > 5000) { alarmT = performance.now(); toast('🚨 Your Core is under attack!', 1800); sfx('alarm'); buzz([60, 40, 60]); } }
const me = () => V && V.players.get(myId);
const myTeam = () => { const p = me(); return p ? p.team : -1; };

// ---------------- camera ----------------
const camT = new THREE.Vector3(C, 0, C); let shake = 0;
function shakeCam(a) { shake = Math.max(shake, a); }
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.fov = w < h ? 62 : 46; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------------- input ----------------
const IN = { mx: 0, mz: 0, atk: 0, bld: 0, boom: 0 };
const keys = {};
let stickId = null, stickO = null;
const zone = $('stickZone');
zone.addEventListener('pointerdown', (e) => { if (stickId !== null) return; stickId = e.pointerId; stickO = [e.clientX, e.clientY]; const st = $('stick'); st.style.left = e.clientX + 'px'; st.style.top = e.clientY + 'px'; show('stick'); $('knob').style.transform = ''; zone.setPointerCapture(e.pointerId); unlockAudio(); });
zone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== stickId) return;
  let dx = e.clientX - stickO[0], dy = e.clientY - stickO[1]; const d = Math.hypot(dx, dy), R = 52;
  if (d > R) { dx *= R / d; dy *= R / d; }
  $('knob').style.transform = `translate(${dx}px,${dy}px)`; IN.mx = dx / R; IN.mz = dy / R;
});
const stickUp = (e) => { if (e.pointerId !== stickId) return; stickId = null; IN.mx = IN.mz = 0; show('stick', false); };
zone.addEventListener('pointerup', stickUp); zone.addEventListener('pointercancel', stickUp);
function holdBtn(id, on, off) {
  const b = $(id);
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('down'); b.setPointerCapture(e.pointerId); on(); unlockAudio(); });
  const up = () => { b.classList.remove('down'); off && off(); };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
}
holdBtn('bAtk', () => (IN.atk = 1), () => (IN.atk = 0));
holdBtn('bBld', () => (IN.bld = 1), () => (IN.bld = 0));
holdBtn('bBoom', () => (IN.boom = 1));
$('bShop').addEventListener('pointerdown', (e) => { e.preventDefault(); shopOpen = !shopOpen; renderShop(); });
$('bMenu').onclick = () => { show('mPause'); $('pNote').textContent = role === 'solo' ? 'The match keeps going in the background.' : 'Online match: the game keeps going.'; };
$('bResume').onclick = () => show('mPause', false);
$('bQuit').onclick = () => { show('mPause', false); leaveMatch(); };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  keys[e.code] = 1; if (e.code === 'KeyJ' || e.code === 'Space') IN.atk = 1; if (e.code === 'KeyK') IN.bld = 1; if (e.code === 'KeyL') IN.boom = 1;
  if (e.code === 'KeyE' && nearShop) { shopOpen = !shopOpen; renderShop(); }
  unlockAudio();
});
addEventListener('keyup', (e) => { keys[e.code] = 0; if (e.code === 'KeyJ' || e.code === 'Space') IN.atk = 0; if (e.code === 'KeyK') IN.bld = 0; });
function keyMove() {
  if (stickId !== null) return;
  const x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), z = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
  const d = Math.hypot(x, z); IN.mx = d ? x / d : 0; IN.mz = d ? z / d : 0;
}
function unlockAudio() { try { if (!AC) sfx('none'); if (AC && AC.state === 'suspended') AC.resume(); } catch (e) {} }

// ---------------- shop ----------------
let shopOpen = false, nearShop = false;
function renderShop() {
  show('shop', shopOpen && nearShop);
  if (!(shopOpen && nearShop) || !V) return;
  const inv = V.inv, p = { sword: inv[5], armor: inv[6] }, T = { forge: V.tf[myTeam()] & 1, guard: V.tf[myTeam()] & 2 };
  $('shopRes').textContent = '🔶 ' + inv[0] + '  💎 ' + inv[1];
  $('items').innerHTML = SHOP.map((it) => {
    const cost = itemCost(it, p, T);
    let name = it.name;
    if (it.id === 'sword') name = p.sword < 3 ? SWORDS[p.sword + 1].name : SWORDS[3].name + ' ✓';
    if (it.id === 'armor') name = p.armor < 2 ? ARMOR[p.armor + 1].name : ARMOR[2].name + ' ✓';
    const can = cost && inv[0] >= cost[0] && inv[1] >= cost[1];
    const price = !cost ? 'Owned' : (cost[0] ? cost[0] + ' 🔶' : '') + (cost[1] ? ' ' + cost[1] + ' 💎' : '');
    return `<button class="item ${!cost ? 'done' : can ? '' : 'no'}" data-id="${it.id}"><i>${it.icon}</i><div><b>${esc(name)}</b><span>${price}</span><div class="small">${esc(it.tip)}</div></div></button>`;
  }).join('');
}
$('items').addEventListener('click', (e) => { const b = e.target.closest('.item'); if (!b) return; doBuy(b.dataset.id); });
function doBuy(id) {
  if (role === 'client') conn && conn.send({ t: 'buy', id });
  else if (sim) { const p = sim.players.find((q) => q.id === myId); if (!sim.buy(p, id)) toast('Not enough yet. Grab more from your forge 🔶', 1500); }
}
function flashItem(id) { renderShop(); const b = document.querySelector('.item[data-id="' + id + '"]'); if (b) b.classList.add('flash'); }

// ---------------- HUD ----------------
let hudKey = '';
function hud() {
  if (!V) return;
  const p = me(), inv = V.inv;
  const counts = TEAMS.map((_, t) => [...V.players.values()].filter((q) => q.team === t));
  const key = V.cores.join() + V.tf.join() + counts.map((l) => l.map((q) => q.flags & 1 || q.resp ? 1 : 0).join('')).join('|') + myTeam();
  if (key !== hudKey) {
    hudKey = key;
    $('cores').innerHTML = TEAMS.map((T, t) => {
      if (!counts[t].length) return '';
      const hp = V.cores[t], out = V.tf[t] & 4;
      const ppl = counts[t].map((q) => (q.flags & 1) ? '●' : q.resp ? '◐' : '○').join('');
      return `<div class="core ${hp <= 0 ? 'dead' : ''} ${t === myTeam() ? 'me' : ''}" style="border-color:${T.css}"><span style="color:${T.css}">${out ? '☠️' : hp > 0 ? '💎' : '💔'}</span>${hp > 0 ? Math.ceil(hp / CORE_HP * 100) + '%' : ''}<span class="ppl" style="color:${T.css}">${ppl}</span></div>`;
    }).join('');
  }
  const left = STORM_AT - V.time;
  const tm = $('timer'); tm.classList.toggle('storm', left < 30 || !!V.storm);
  tm.textContent = V.storm ? '⛈️ STORM: no respawns' : '⛈️ Storm in ' + Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0');
  const sw = inv[5];
  $('res').innerHTML = `<div>🔶 ${inv[0]}</div><div>💎 ${inv[1]}</div><div class="g">🗡️ ${SWORDS[sw].name.split(' ')[0]}${inv[6] ? ' · 🛡️' + inv[6] : ''}</div>`;
  $('cBld').textContent = inv[2] + (inv[3] ? '+' + inv[3] : '');
  show('bBoom', inv[4] > 0); $('cBoom').textContent = inv[4];
  // shop proximity
  const sh = V.layout.shops[myTeam()];
  const ns = p && (p.flags & 1) && sh && Math.hypot(sh.x - p.x, sh.z - p.z) < 1.9;
  if (ns !== nearShop) { nearShop = ns; shopOpen = ns; show('bShop', ns); renderShop(); }
  else if (shopOpen && nearShop && Math.random() < 0.1) renderShop();
  // death screen
  if (p && !(p.flags & 1) && !V.over) { show('dead'); $('dead').innerHTML = p.resp > 0 ? 'Back in ' + p.resp + '…' : (V.tf[p.team] & 4 ? 'Your team is out' : 'You\'re out! Your team is still fighting'); }
  else show('dead', false);
  coach();
}

// teach by showing: a few steps the first time
let coachKey = '';
function coach() {
  const p = me(), inv = V.inv; let txt = '', tgt = null;
  if (S.tut < 4 && p && (p.flags & 1)) {
    const L = V.layout, t = p.team;
    if (S.tut === 0) { txt = '🔶 Walk onto your forge to grab shards'; tgt = L.gens[t]; if (inv[0] >= 6) S.tut = 1; }
    else if (S.tut === 1) { txt = '🛒 Go to your shop and buy Planks'; tgt = L.shops[t]; if (inv[2] >= 20 || inv[10] > 0) S.tut = 2; }
    else if (S.tut === 2) { txt = '🧱 Hold BUILD and walk off the edge to bridge across'; tgt = { x: (L.spawns[t].x + C) / 2, z: (L.spawns[t].z + C) / 2 }; if (inv[10] >= 6) S.tut = 3; }
    else if (S.tut === 3) { txt = '⚔️ Find an enemy Core 💎 and smash it!'; const cs = L.cores.filter((c) => c.team !== t && V.cores[c.team] > 0).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); tgt = cs[0]; if (inv[9] > 0 || V.time > 150) { S.tut = 4; save(); toast('You got it! Now protect your own Core too 🛡️'); } }
  }
  if (txt !== coachKey) { coachKey = txt; $('coach').textContent = txt; show('coach', !!txt); }
  arrow.visible = !!tgt;
  if (tgt) { const tt = performance.now(); arrow.position.set(tgt.x, 0.04, tgt.z); arrow.userData.cone.position.y = 2.8 + Math.sin(tt / 200) * 0.3; arrow.userData.cone.rotation.y += 0.05; arrow.userData.ringM.scale.setScalar(1 + (tt % 1000) / 1000 * 0.5); }
}

// ---------------- render loop ----------------
let last = performance.now(), acc = 0, netAcc = 0, sendAcc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  keyMove();
  if (mode === 'play' && sim && (role === 'solo' || role === 'host')) {
    const p = sim.players.find((q) => q.id === myId);
    if (p) { p.in.mx = IN.mx; p.in.mz = IN.mz; p.in.atk = IN.atk; p.in.bld = IN.bld; if (IN.boom) { p.in.boom = 1; IN.boom = 0; } }
    acc += dt; let steps = 0;
    while (acc >= DT && steps < 5) { sim.step(); acc -= DT; steps++; netAcc++; }
    const ev = sim.ev.splice(0);
    const snap = sim.snapshot();
    applySnap(Object.assign(snap, { inv: p ? sim.inv(p) : V.inv })); applyEv(ev);
    if (role === 'host') { hostOut.push(...ev); if (netAcc >= 2) { netAcc = 0; broadcast(snap); } }
  }
  if (mode === 'play' && role === 'client' && conn) {
    sendAcc += dt;
    if (sendAcc > 0.05) { sendAcc = 0; conn.send({ t: 'in', mx: Math.round(IN.mx * 100) / 100, mz: Math.round(IN.mz * 100) / 100, atk: IN.atk, bld: IN.bld, boom: IN.boom }); IN.boom = 0; }
    $('ping').textContent = performance.now() - lastSnapAt > 1500 ? '⚠️ laggy connection' : '';
  }
  if (V) {
    if (V.dirty) { V.dirty = false; refreshTiles(V); }
    animate(dt, now);
    if (mode === 'play') hud();
  } else idleCam(now);
  for (const c of clouds) { c.position.x += c.userData.v * dt; if (c.position.x > 60) c.position.x = -20; }
  renderer.render(scene, camera);
}
function animate(dt, now) {
  const k = 1 - Math.exp(-dt * 14);
  V.players.forEach((p) => {
    const ch = p.ch, alive = p.flags & 1;
    const dx = p.tx - p.x, dz = p.tz - p.z; const moving = Math.hypot(dx, dz) > 0.01;
    p.x += dx * k; p.z += dz * k;
    let df = p.tface - p.face; df = Math.atan2(Math.sin(df), Math.cos(df)); p.face += df * Math.min(1, dt * 18);
    ch.g.visible = !!alive;
    const fy = p.flags & 2 ? -p.fall * p.fall * 9 : 0;
    ch.g.position.set(p.x, fy, p.z);
    ch.body.rotation.y = -p.face + Math.PI / 2;
    ch.walk += moving ? dt * 12 : 0;
    const sw = Math.sin(ch.walk) * (moving ? 0.7 : 0);
    ch.legL.rotation.x = sw; ch.legR.rotation.x = -sw; ch.armL.rotation.x = -sw * 0.8;
    const st = (now - p.lastSwing) / 250;
    ch.armR.rotation.x = st < 1 ? -2.6 + st * 2.0 : sw * 0.8;
    ch.body.position.y = moving ? Math.abs(Math.sin(ch.walk)) * 0.06 : 0;
    ch.blade.material.color.setHex(BLADE_COL[p.sword] || BLADE_COL[0]);
    ch.shirt.emissive.setHex(p.flags & 8 ? 0xff2222 : p.flags & 16 ? 0x2a6a8a : 0x000000);
    ch.bar.set(Math.max(0, p.hp) / PLAYER_HP); ch.bar.visible = p.hp < PLAYER_HP;
    ch.tag.visible = p.id !== myId;
  });
  // objects
  const t = now / 1000;
  objs.cores.forEach((o, i) => {
    const hp = V.cores[i], alive = hp > 0;
    o.crystal.visible = alive; o.ring.visible = alive; if (o.light.isLight) o.light.intensity = alive ? 6 : 0; o.bar.visible = alive && hp < CORE_HP;
    o.bar.set(hp / CORE_HP);
    o.shake = Math.max(0, o.shake - dt);
    o.crystal.rotation.y = t * 1.2; o.crystal.position.y = 1.0 + Math.sin(t * 2 + i) * 0.08;
    o.crystal.position.x = o.shake > 0 ? (Math.random() - 0.5) * 0.12 : 0;
    o.crystal.material.emissiveIntensity = 0.7 + Math.sin(t * 3) * 0.25 + (o.shake > 0 ? 1 : 0);
    o.ring.scale.setScalar(1 + Math.sin(t * 2) * 0.08);
  });
  objs.gens.forEach((o, i) => { o.gem.rotation.y = t * 2; o.gem.position.y = 0.62 + Math.sin(t * 3 + i) * 0.06; o.pile.count = Math.min(10, Math.ceil((V.gens[i] || 0) / (o.kind === 'prism' ? 1 : 4))); });
  if (objs.chest) { objs.chest.children[1].position.y = 0.46 + Math.abs(Math.sin(t * 4)) * 0.05; }
  // booms
  while (boomMeshes.length < V.booms.length) { const m = new THREE.Mesh(boomGeo, boomMat); scene.add(m); boomMeshes.push(m); }
  boomMeshes.forEach((m, i) => {
    const b = V.booms[i]; m.visible = !!b; if (!b) return;
    const f = Math.min(1, b[4] / 60); m.position.set(b[0] / 10 + (b[2] - b[0]) / 10 * f, 1 + Math.sin(f * Math.PI) * 2, b[1] / 10 + (b[3] - b[1]) / 10 * f);
  });
  stepParts(dt); stepFx(dt);
  // build preview + camera
  const p = me();
  ghost.visible = false;
  if (p && (p.flags & 1) && mode === 'play') {
    const c = Math.cos(p.face), s = Math.sin(p.face);
    const d = Math.abs(c) >= Math.abs(s) ? [Math.sign(c), 0] : [0, Math.sign(s)];
    const ax = Math.round(p.x) + d[0], az = Math.round(p.z) + d[1];
    if (ax >= 0 && az >= 0 && ax < N && az < N && !V.floor[az * N + ax] && V.inv[2] > 0) { ghost.position.set(ax, -0.45, az); ghost.scale.set(1, 0.9, 1); ghost.visible = true; ghost.material.opacity = 0.18 + Math.sin(t * 6) * 0.08; }
    camT.lerp(_p.set(p.x, 0, p.z), 1 - Math.exp(-dt * 6));
  } else if (p) { // spectate a teammate or the middle
    const mate = [...V.players.values()].find((q) => q.team === p.team && (q.flags & 1) && q.id !== myId);
    const tgt = mate ? _p.set(mate.x, 0, mate.z) : _p.set(C, 0, C);
    if (!(p.resp > 0)) camT.lerp(tgt, 1 - Math.exp(-dt * 2));
  }
  shake = Math.max(0, shake - dt);
  const portrait = innerWidth < innerHeight;
  camera.position.set(camT.x + (Math.random() - 0.5) * shake, (portrait ? 15 : 12.5), camT.z + (portrait ? 9 : 8.5) + (Math.random() - 0.5) * shake);
  camera.lookAt(camT.x, 0, camT.z - 0.5);
  sun.position.set(camT.x - 12, 28, camT.z + 8); sun.target.position.set(camT.x, 0, camT.z);
}
function idleCam(now) {
  const t = now / 9000;
  camera.position.set(C + Math.cos(t) * 30, 17, C + Math.sin(t) * 30); camera.lookAt(C, -2, C);
}

// ---------------- menu world (pretty background) ----------------
let menuSim = null;
function menuBackdrop() {
  clearView();
  menuSim = new Sim({ slots: [] });
  const m = menuSim.map;
  V = null;
  const fake = { floor: m.floor, fteam: m.fteam, wall: m.wall, wteam: m.wteam };
  buildTiles(fake); buildUnder(fake); buildObjects({ layout: m });
}

// ---------------- screens ----------------
const SCREENS = ['menu', 'friends', 'lobby', 'end'];
function screen(id) { SCREENS.forEach((s) => show(s, s === id)); const play = !id; show('hud', play); show('ctl', play && TOUCH || play); if (!play) { show('shop', false); arrow.visible = false; ghost.visible = false; } }
function lvInfo() { return { lv: S.lv, xp: S.xp, need: need(S.lv) }; }
function nextHat() { return HATS.find((h) => h.lv > S.lv); }
function drawMenu() {
  $('dsg').innerHTML = DESIGNER ? '🎨 Lead Designer: <b>' + esc(DESIGNER) + '</b>' : '🎨 Lead Designer: <b>this spot is open…</b>';
  const L = lvInfo(), nh = nextHat();
  $('prof').innerHTML = `<span style="font-size:24px">${HATS[S.hat].i}</span><div style="flex:1"><b>${esc(S.name || 'New player')}</b><div class="xpb"><i style="width:${Math.min(100, L.xp / L.need * 100)}%"></i></div><div class="small">${L.xp}/${L.need} XP${nh ? ' · ' + nh.i + ' ' + nh.n + ' at Lv ' + nh.lv : ''}</div></div><span class="lv">Lv ${L.lv}</span>`;
  $('skillRow').innerHTML = ['Easy', 'Normal', 'Hard'].map((n, i) => `<button class="chip ${S.skill === i ? 'on' : ''}" data-sk="${i}">${n} bots</button>`).join('');
  const d = daily(); $('daily').innerHTML = S.ddone ? '✅ Daily done: ' + esc(d.t) + '. New one tomorrow!' : '🎯 <b>Daily:</b> ' + esc(d.t) + ' (' + Math.min(S.dprog, d.goal) + '/' + d.goal + ') <b>+50 XP</b>';
  $('clue').textContent = '💡 ' + CLUES[Math.floor(Date.now() / 30000) % CLUES.length];
}
$('skillRow').addEventListener('click', (e) => { const b = e.target.closest('[data-sk]'); if (!b) return; S.skill = +b.dataset.sk; save(); drawMenu(); });
function needName(then) {
  if (S.name) return then();
  show('mName'); $('nameIn').value = ''; setTimeout(() => $('nameIn').focus(), 50);
  $('bName').onclick = () => {
    const n = $('nameIn').value.trim().replace(/[^\w \-.!]/g, '').slice(0, 12);
    if (n.length < 2) { $('nErr').textContent = 'At least 2 letters'; return; }
    S.name = n; save(); show('mName', false); drawMenu(); then();
  };
}
$('bSolo').onclick = () => needName(startSolo);
$('bFriends').onclick = () => needName(() => { screen('friends'); $('fErr').textContent = ''; });
$('bFBack').onclick = () => screen('menu');
$('bHow').onclick = () => show('mHow');
$('bLocker').onclick = () => { drawLocker(); show('mLocker'); };
$('bIdeas').onclick = () => openIdeas();
document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => b.closest('.modal').classList.add('hide')));

function drawLocker() {
  $('hats').innerHTML = HATS.map((h, i) => `<button class="hat ${S.hat === i ? 'on' : ''} ${S.lv < h.lv ? 'lock' : ''}" data-h="${i}"><i>${S.lv < h.lv ? '🔒' : h.i}</i>${esc(h.n)}<br><span class="small">Lv ${h.lv}</span></button>`).join('');
  $('lStats').innerHTML = `<div><b>${S.games}</b>Matches</div><div><b>${S.wins}</b>Wins</div><div><b>${S.cores}</b>Cores broken</div><div><b>${S.kills}</b>Beaten</div><div><b>${S.kos}</b>Knock-offs</div><div><b>${S.ideas}</b>Ideas sent</div>`;
}
$('hats').addEventListener('click', (e) => { const b = e.target.closest('[data-h]'); if (!b) return; const i = +b.dataset.h; if (S.lv < HATS[i].lv) { toast('Reach level ' + HATS[i].lv + ' to unlock'); return; } S.hat = i; save(); drawLocker(); drawMenu(); });

// ---------------- ideas (players shape the game; Gary + Erik approve) ----------------
const KINDS = ['New item', 'New map', 'New mode', 'Make it harder', 'Fix something', 'Other'];
let ideaKind = 'New item';
function openIdeas() {
  show('mIdeas'); $('iErr').textContent = '';
  $('ideaKinds').innerHTML = KINDS.map((k) => `<button class="chip ${k === ideaKind ? 'on' : ''}" data-k="${k}">${k}</button>`).join('');
  fetch('ideas.json?_=' + Date.now()).then((r) => r.json()).then((j) => {
    $('ideaList').innerHTML = (j.ideas || []).map((i) => `<div class="idea">${esc(i.idea)}<s>${esc(i.by)} · ${esc(i.status)}${i.v ? ' · v' + i.v : ''}</s></div>`).join('') || 'Nothing yet. Yours could be first!';
  }).catch(() => ($('ideaList').textContent = 'Could not load the list right now.'));
}
$('ideaKinds').addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b) return; ideaKind = b.dataset.k; openIdeas(); });
$('bIdeaSend').onclick = () => {
  const t = $('ideaIn').value.trim();
  if (t.length < 4) { $('iErr').textContent = 'Tell us a bit more'; return; }
  sendRow({ q4_rating: '', q5_fun: '💡 IDEA (' + ideaKind + '): ' + t, q8_best: 'idea · Lv ' + S.lv + ' · ' + S.games + ' matches' });
  S.ideas++; save(); $('ideaIn').value = ''; show('mIdeas', false); toast('💡 Sent! Thanks, designer. Watch for your name in What\'s new.', 3200);
};
function device() { const ua = navigator.userAgent; return /Android/i.test(ua) ? 'Android phone' : /iPhone|iPod/i.test(ua) ? 'iPhone' : /iPad/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPad' : /Mobi/i.test(ua) ? 'Other phone' : 'Computer'; }
function sendRow(f) {
  const base = { 'q2_name[first]': S.name || '', 'q2_name[last]': '', q3_game: 'Island Siege', q6_slow: '', q7_bugs: '', q9_device: device() + ' · v' + VERSION };
  try { window.HBcollect && HBcollect.send('feedback', Object.assign(base, f)); } catch (e) {}
}

// ---------------- solo ----------------
function slotsFor(humans, fill) {
  const slots = [];
  TEAMS.forEach((T, t) => {
    const hs = humans.filter((h) => h.team === t);
    hs.forEach((h) => slots.push({ name: h.name, team: t, hat: h.hat, owner: h.cid }));
    if (fill || hs.length) for (let k = hs.length; k < 2; k++) slots.push({ name: botName(), team: t, bot: true, hat: (Math.random() * 5) | 0 });
  });
  return slots;
}
const BOTN = ['Pebble', 'Gusty', 'Nimbus', 'Sprocket', 'Biscuit', 'Comet', 'Zippy', 'Mango', 'Pickles', 'Echo', 'Waffles', 'Bolt', 'Sunny', 'Drizzle', 'Turbo', 'Noodle'];
let usedBots = [];
function botName() { const left = BOTN.filter((n) => !usedBots.includes(n)); const n = left[(Math.random() * left.length) | 0] || 'Bot'; usedBots.push(n); return '🤖' + n; }
function startSolo() {
  role = 'solo'; usedBots = [];
  const humans = [{ name: S.name, team: 0, hat: S.hat, cid: 'me' }];
  // first match: easy bots, whatever the setting says
  const skill = S.games === 0 ? 0 : S.skill;
  sim = new Sim({ slots: slotsFor(humans, true), skill });
  myId = sim.players.find((p) => p.owner === 'me').id;
  startView(sim.startInfo());
}
function startView(info) {
  clearView(); menuSim = null; newView(info); mode = 'play'; screen(null); hudKey = ''; coachKey = '';
  const p = me(); if (p) { camT.set(p.x || V.layout.spawns[p.team].x, 0, p.z || V.layout.spawns[p.team].z); }
  banner('GUARD YOUR CORE!', 'Break the others. Last team standing wins.', TEAMS[myTeam()] ? TEAMS[myTeam()].css : '#fff');
  matchStart = { kills: 0 };
}
let matchStart = null;
function endMatch(winner, order) {
  if (mode !== 'play' || !V) return;
  mode = 'end';
  const t = myTeam(), inv = V.inv, won = winner === t;
  const place = won ? 1 : (() => { const o = order || []; const idx = o.indexOf(t); const teamsIn = TEAMS.filter((_, k) => [...V.players.values()].some((p) => p.team === k)).length; return idx < 0 ? 2 : teamsIn - idx; })();
  const st = { kills: inv[7], kos: inv[8], cores: inv[9], placed: inv[10], chests: inv[11], win: won ? 1 : 0 };
  let xp = 15 + st.kills * 5 + st.kos * 5 + st.cores * 20 + (won ? 40 : place === 2 ? 15 : 0) + Math.min(10, Math.floor(st.placed / 10)) + st.chests * 10;
  const lines = [['Match', 15], ['Players beaten', st.kills * 5], ['Knock-offs', st.kos * 5], ['Cores broken', st.cores * 20], [won ? 'Victory' : 'Placing', won ? 40 : place === 2 ? 15 : 0], ['Building', Math.min(10, Math.floor(st.placed / 10))], ['Sky chests', st.chests * 10]].filter((l) => l[1]);
  const d = daily();
  if (!S.ddone) { S.dprog += st[d.id] || 0; if (S.dprog >= d.goal) { S.ddone = 1; xp += 50; lines.push(['🎯 Daily challenge', 50]); } }
  S.games++; S.wins += st.win; S.cores += st.cores; S.kos += st.kos; S.kills += st.kills; S.xp += xp;
  const startLv = S.lv; while (S.xp >= need(S.lv)) { S.xp -= need(S.lv); S.lv++; }
  if (S.games >= 1 && S.skill === 0 && won) S.skill = 1; // won on easy: step up next time
  save();
  $('eTitle').textContent = won ? '🏆 VICTORY!' : '#' + place + ' place';
  $('eTitle').style.color = won ? '#ffd166' : '#cfe3ff';
  $('eSub').textContent = TEAMS[winner] ? 'Team ' + TEAMS[winner].name + ' won' : 'Time up';
  $('eStats').innerHTML = `<div><b>${st.kills}</b>Beaten</div><div><b>${st.kos}</b>Knock-offs</div><div><b>${st.cores}</b>Cores</div>`;
  $('eXp').innerHTML = lines.map((l) => `<div class="small" style="display:flex;justify-content:space-between"><span>${l[0]}</span><b style="color:#c8ff6a">+${l[1]} XP</b></div>`).join('') + `<div class="prof" style="margin-top:8px;width:100%"><span class="lv">Lv ${S.lv}</span><div class="xpb"><i style="width:${S.xp / need(S.lv) * 100}%"></i></div></div>`;
  const nh = nextHat(), togo = need(S.lv) - S.xp;
  $('eClose').innerHTML = S.lv > startLv ? '⭐ LEVEL UP! ' + (HATS.find((h) => h.lv === S.lv) ? 'New hat unlocked: ' + HATS.find((h) => h.lv === S.lv).i + ' ' + HATS.find((h) => h.lv === S.lv).n : '') : togo <= 40 ? 'So close! ' + togo + ' XP to Level ' + (S.lv + 1) + (nh && nh.lv === S.lv + 1 ? ' and the ' + nh.i + ' ' + nh.n : '') : nh ? nh.i + ' ' + nh.n + ' unlocks at Level ' + nh.lv : '';
  $('bAgain').textContent = role === 'client' ? 'Waiting for host…' : role === 'host' ? 'Back to room' : 'Play again';
  $('bAgain').disabled = role === 'client';
  screen('end'); rated = false;
}
let rated = false;
document.querySelectorAll('#end [data-r]').forEach((b) => (b.onclick = () => { if (rated) return; rated = true; sendRow({ q4_rating: b.dataset.r, q5_fun: b.dataset.r === '5' ? 'Fun match 👍' : '', q6_slow: b.dataset.r === '2' ? 'Not fun match 👎' : '', q8_best: 'match rating · Lv ' + S.lv }); toast('Thanks! 🙌'); }));
$('eIdea').onclick = () => openIdeas();
$('bAgain').onclick = () => { if (role === 'solo') startSolo(); else if (role === 'host') { backToLobby(); } };
$('bHome').onclick = () => leaveMatch();
function leaveMatch() {
  mode = 'menu'; const r = role; role = 'solo';
  if (r === 'host') { const h = hostRoom; hostRoom = null; lobby = null; const cs = conns; conns = []; cs.forEach((c) => { c.onclose = null; }); h && h.close(); }
  if (r === 'client') { const c = conn; conn = null; if (c) { c.onclose = null; c.close(); } }
  sim = null; clearView(); menuBackdrop(); drawMenu(); screen('menu');
}

// ---------------- friend rooms ----------------
let hostOut = [];
function broadcast(snap) {
  const ev = hostOut.splice(0);
  for (const c of conns) {
    if (!c.open || !c.pid) continue;
    const p = sim.players.find((q) => q.id === c.pid);
    c.send(Object.assign({}, snap, { ev, inv: p ? sim.inv(p) : null }));
  }
}
$('bHost').onclick = async () => {
  $('fErr').textContent = 'Opening a room…';
  try {
    role = 'host'; conns = [];
    lobby = { code: '', fill: true, skill: S.skill, players: [{ cid: 'host', name: S.name, hat: S.hat, team: 0 }] };
    hostRoom = await Net.host(onFriend);
    lobby.code = hostRoom.code; $('fErr').textContent = '';
    showLobby();
  } catch (e) { role = 'solo'; $('fErr').textContent = 'Could not open a room: ' + (e.type || e.message) + '. Check the internet and try again.'; }
};
let cidN = 0;
function onFriend(c) {
  c.cid = 'f' + ++cidN; conns.push(c);
  c.onmsg = (m) => {
    if (!m || !m.t) return;
    if (m.t === 'hello') {
      if (mode === 'play') { c.send({ t: 'busy' }); return; }
      if (lobby.players.length >= 8) { c.send({ t: 'full' }); return; }
      const team = [0, 1, 2, 3].sort((a, b) => lobby.players.filter((p) => p.team === a).length - lobby.players.filter((p) => p.team === b).length)[0];
      lobby.players.push({ cid: c.cid, name: String(m.name || 'Friend').slice(0, 12), hat: +m.hat || 0, team });
      toast('👋 ' + String(m.name || 'A friend').slice(0, 12) + ' joined'); pushLobby();
    } else if (m.t === 'team') setTeam(c.cid, m.team);
    else if (m.t === 'in' && sim && c.pid) { const p = sim.players.find((q) => q.id === c.pid); if (p && !p.bot) { p.in.mx = +m.mx || 0; p.in.mz = +m.mz || 0; p.in.atk = m.atk ? 1 : 0; p.in.bld = m.bld ? 1 : 0; if (m.boom) p.in.boom = 1; } }
    else if (m.t === 'buy' && sim && c.pid) { const p = sim.players.find((q) => q.id === c.pid); if (p && !sim.buy(p, m.id)) c.send({ t: 'toast', text: 'Not enough yet. Grab more from your forge 🔶' }); }
  };
  c.onclose = () => {
    conns = conns.filter((x) => x !== c);
    const lp = lobby && lobby.players.find((p) => p.cid === c.cid);
    if (lp) toast('👋 ' + lp.name + ' left');
    if (lobby) lobby.players = lobby.players.filter((p) => p.cid !== c.cid);
    if (sim && c.pid) { const p = sim.players.find((q) => q.id === c.pid); if (p) { p.bot = true; p.brain = { t: 0, role: 'raid', axis: 0, target: -1, walls: 0 }; p.in = { mx: 0, mz: 0, atk: 0, bld: 0, boom: 0 }; } }
    if (mode !== 'play') pushLobby();
  };
}
function setTeam(cid, team) {
  team = +team; if (!(team >= 0 && team < 4)) return;
  const p = lobby.players.find((x) => x.cid === cid); if (!p || p.team === team) return;
  if (lobby.players.filter((x) => x.team === team).length >= 2) return;
  p.team = team; pushLobby();
}
function pushLobby() {
  if (role !== 'host') return;
  const L = { t: 'lobby', code: lobby.code, players: lobby.players.map((p) => ({ cid: p.cid, name: p.name, team: p.team, hat: p.hat })), fill: lobby.fill, skill: lobby.skill };
  conns.forEach((c) => c.send(Object.assign({}, L, { you: c.cid })));
  drawLobby(Object.assign(L, { you: 'host' }));
}
function showLobby() { screen('lobby'); $('lErr').textContent = ''; pushLobby(); }
let lastLobby = null;
function drawLobby(L) {
  lastLobby = L;
  $('lTitle').textContent = role === 'host' ? 'Your room' : 'Friend\'s room';
  $('lCode').textContent = L.code;
  $('lTeams').innerHTML = TEAMS.map((T, t) => {
    const ps = L.players.filter((p) => p.team === t);
    const rows = ps.map((p) => `<div>${HATS[p.hat] ? HATS[p.hat].i : ''} ${esc(p.name)}${p.cid === L.you ? ' (you)' : ''}</div>`).join('');
    const bots = L.fill || ps.length ? 2 - ps.length : 0;
    return `<button class="team" data-t="${t}" style="border-color:${T.css}"><b style="color:${T.css}">${T.name}</b>${rows}${'<div class="small">🤖 bot</div>'.repeat(Math.max(0, bots))}</button>`;
  }).join('');
  show('lHost', role === 'host'); show('lWait', role !== 'host');
  $('lSkill').innerHTML = ['Easy', 'Normal', 'Hard'].map((n, i) => `<button class="chip ${L.skill === i ? 'on' : ''}" data-sk="${i}">${n} bots</button>`).join('');
  $('lFill').checked = !!L.fill;
}
$('lTeams').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; if (role === 'host') setTeam('host', b.dataset.t); else conn && conn.send({ t: 'team', team: +b.dataset.t }); });
$('lSkill').addEventListener('click', (e) => { const b = e.target.closest('[data-sk]'); if (!b || role !== 'host') return; lobby.skill = +b.dataset.sk; pushLobby(); });
$('lFill').onchange = () => { if (role !== 'host') return; lobby.fill = $('lFill').checked; pushLobby(); };
$('bShare').onclick = async () => {
  const code = lastLobby && lastLobby.code; if (!code) return;
  const url = location.origin + location.pathname + '?room=' + code;
  const text = 'Join my Island Siege room! Code ' + code;
  try { if (navigator.share) { await navigator.share({ title: 'Island Siege', text, url }); return; } } catch (e) { return; }
  try { await navigator.clipboard.writeText(text + ' ' + url); toast('Invite link copied'); } catch (e) { toast(url, 5000); }
};
$('bStart').onclick = () => {
  if (role !== 'host') return;
  const teamsUsed = new Set(lobby.players.map((p) => p.team));
  if (!lobby.fill && teamsUsed.size < 2) { $('lErr').textContent = 'Need at least 2 teams (or turn on bots)'; return; }
  usedBots = [];
  sim = new Sim({ slots: slotsFor(lobby.players, lobby.fill), skill: lobby.skill });
  myId = sim.players.find((p) => p.owner === 'host').id;
  const info = sim.startInfo();
  conns.forEach((c) => { const p = sim.players.find((q) => q.owner === c.cid); c.pid = p ? p.id : 0; c.send(Object.assign({}, info, { you: c.pid })); });
  hostOut = []; startView(info);
};
function backToLobby() { sim = null; clearView(); menuBackdrop(); mode = 'lobby'; conns.forEach((c) => (c.pid = 0)); conns.forEach((c) => c.send({ t: 'tolobby' })); showLobby(); }
$('bLLeave').onclick = () => leaveMatch();
$('codeIn').addEventListener('input', () => { $('codeIn').value = $('codeIn').value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); });
$('bJoin').onclick = () => joinRoom($('codeIn').value);
async function joinRoom(code) {
  if (String(code).length !== 4) { $('fErr').textContent = 'Room codes have 4 letters'; return; }
  $('fErr').textContent = 'Joining ' + code + '…';
  try {
    conn = await Net.join(code); role = 'client';
    conn.onmsg = onHostMsg;
    conn.onclose = () => { if (role !== 'client') return; toast('The host closed the room', 3000); leaveMatch(); };
    conn.send({ t: 'hello', name: S.name, hat: S.hat });
    $('fErr').textContent = '';
  } catch (e) { $('fErr').textContent = e.message || 'Could not join'; }
}
function onHostMsg(m) {
  if (!m || !m.t) return;
  if (m.t === 'lobby') { if (mode === 'play') return; mode = 'lobby'; screen('lobby'); drawLobby(m); }
  else if (m.t === 'start') { myId = m.you; startView(m); }
  else if (m.t === 's') { lastSnapAt = performance.now(); applySnap(m); if (m.ev) applyEv(m.ev); }
  else if (m.t === 'toast') toast(m.text, 1500);
  else if (m.t === 'tolobby') { clearView(); menuBackdrop(); mode = 'lobby'; }
  else if (m.t === 'busy') { toast('That match already started. Try again after it ends.', 3000); leaveMatch(); }
  else if (m.t === 'full') { toast('That room is full (8 players)', 3000); leaveMatch(); }
}

// ---------------- boot ----------------
menuBackdrop(); drawMenu(); screen('menu');
requestAnimationFrame(frame);
const qroom = new URLSearchParams(location.search).get('room');
if (qroom) needName(() => { screen('friends'); $('codeIn').value = qroom.toUpperCase().slice(0, 4); joinRoom($('codeIn').value); });
setInterval(() => { if (mode === 'menu') $('clue').textContent = '💡 ' + CLUES[Math.floor(Date.now() / 30000) % CLUES.length]; }, 5000);
