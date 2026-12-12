// Island Siege: the match simulation. The host's phone runs this (solo games too);
// friends only send their thumbs (inputs) and draw what the host sends back.
export const N = 41, C = 20, DT = 1 / 30;
export const TEAMS = [
  { name: 'Ember', css: '#ff5a4e', col: 0xff5a4e },
  { name: 'Frost', css: '#4ea8ff', col: 0x4ea8ff },
  { name: 'Moss',  css: '#55d36a', col: 0x55d36a },
  { name: 'Sun',   css: '#ffc93c', col: 0xffc93c },
];
// floor: 0 void, 1 grass, 2 stone, 3 placed plank, 4 rock (chest perch)
// wall:  0 none, 1 plank wall, 2 stone wall
export const SWORDS = [
  { name: 'Driftwood Blade', dmg: 2 }, { name: 'Flint Blade', dmg: 3 },
  { name: 'Steel Blade', dmg: 4 }, { name: 'Prism Blade', dmg: 6 },
];
export const ARMOR = [{ name: 'No armor', cut: 0 }, { name: 'Shell Armor', cut: 0.25 }, { name: 'Prism Armor', cut: 0.45 }];
export const SHOP = [
  { id: 'planks', name: 'Planks ×12', icon: '🟫', cost: [4, 0], tip: 'Bridges and walls' },
  { id: 'stone', name: 'Stone ×4', icon: '🪨', cost: [10, 0], tip: 'Tough walls (8 hits)' },
  { id: 'sword', name: 'Better blade', icon: '🗡️', cost: null, tip: 'Hit harder' },
  { id: 'armor', name: 'Armor', icon: '🛡️', cost: null, tip: 'Take less damage' },
  { id: 'boom', name: 'Boom Berry', icon: '💣', cost: [0, 2], tip: 'Blasts walls & bridges' },
  { id: 'forge', name: 'Fast Forge (team)', icon: '⚡', cost: [0, 4], tip: 'Your forge makes shards 2× faster' },
  { id: 'guard', name: 'Core Guard (team)', icon: '🔰', cost: [0, 5], tip: 'Core takes half damage and heals' },
];
export const SWORD_COST = [null, [12, 0], [28, 0], [0, 5]];
export const ARMOR_COST = [null, [20, 0], [0, 4]];
export function itemCost(it, p, team) {
  if (it.id === 'sword') return p.sword < 3 ? SWORD_COST[p.sword + 1] : null;
  if (it.id === 'armor') return p.armor < 2 ? ARMOR_COST[p.armor + 1] : null;
  if (it.id === 'forge' && team.forge) return null;
  if (it.id === 'guard' && team.guard) return null;
  return it.cost;
}
export const CORE_HP = 40, PLAYER_HP = 20, STORM_AT = 300, END_AT = 420;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const ISL = [[7, 7], [33, 7], [7, 33], [33, 33]];

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function makeMap(seed) {
  const R = rng(seed);
  const floor = new Uint8Array(N * N), fteam = new Uint8Array(N * N), wall = new Uint8Array(N * N), wteam = new Uint8Array(N * N), whp = new Uint8Array(N * N);
  const set = (x, z, v) => { if (x >= 0 && z >= 0 && x < N && z < N) floor[z * N + x] = v; };
  const cores = [], gens = [], shops = [], spawns = [];
  ISL.forEach(([cx, cz], t) => {
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      if (Math.abs(dx) === 3 && Math.abs(dz) === 3) continue; // rounded corners
      set(cx + dx, cz + dz, 1);
    }
    const ox = cx < C ? -1 : 1, oz = cz < C ? -1 : 1; // outward
    cores.push({ team: t, x: cx + ox * 2, z: cz + oz * 2, hp: CORE_HP });
    gens.push({ kind: 'shard', team: t, x: cx - ox * 1, z: cz + oz * 2, pile: 6, t: 0, cap: 48, every: 1.0 });
    shops.push({ team: t, x: cx + ox * 2, z: cz - oz * 1 });
    spawns.push({ x: cx - ox * 0.5, z: cz - oz * 0.5 });
  });
  // center island (stone), with two prism forges
  for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) {
    if (Math.abs(dx) + Math.abs(dz) > 8) continue;
    set(C + dx, C + dz, 2);
  }
  gens.push({ kind: 'prism', team: -1, x: C - 2, z: C, pile: 0, t: 0, cap: 6, every: 7 });
  gens.push({ kind: 'prism', team: -1, x: C + 2, z: C, pile: 0, t: 0, cap: 6, every: 7 });
  // side rocks with extra shard forges (between neighbours)
  [[C, 4], [4, C], [36, C], [C, 36]].forEach(([x, z]) => {
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) set(x + dx, z + dz, 4);
    gens.push({ kind: 'shard', team: -1, x, z, pile: 0, t: 0, cap: 20, every: 2.2 });
  });
  // lonely perches where sky chests land
  const perches = [];
  [[13, 13], [27, 13], [13, 27], [27, 27], [C, 11], [C, 29], [11, C], [29, C], [2, 2], [38, 38]].forEach(([x, z]) => {
    const jx = x + Math.floor(R() * 3) - 1, jz = z + Math.floor(R() * 3) - 1;
    if (floor[jz * N + jx]) return; set(jx, jz, 4); perches.push({ x: jx, z: jz });
  });
  return { floor, fteam, wall, wteam, whp, cores, gens, shops, spawns, perches };
}

export class Sim {
  constructor(opts) {
    this.seed = opts.seed || (Math.random() * 1e9) | 0;
    this.map = makeMap(this.seed);
    this.skill = opts.skill || 1; // 0 easy, 1 normal, 2 hard
    this.time = 0; this.over = false; this.winner = -1; this.storm = false;
    this.teams = TEAMS.map(() => ({ forge: false, guard: false, out: false, place: 0 }));
    this.players = []; this.ev = []; this.fx = []; this.feed = [];
    this.chest = null; this.chestT = 40; this.booms = []; this.outOrder = [];
    let id = 1;
    (opts.slots || []).forEach((s) => this.players.push(this.newPlayer(id++, s)));
    this.players.forEach((p) => this.spawn(p));
  }
  newPlayer(id, s) {
    return {
      id, name: s.name, team: s.team, bot: !!s.bot, hat: s.hat || 0, owner: s.owner || null,
      x: 0, z: 0, vx: 0, vz: 0, face: 0, hp: PLAYER_HP, alive: true, fall: 0, respawn: 0,
      shards: 0, prisms: 0, blocks: 12, stones: 0, booms: 0, sword: 0, armor: 0,
      atkCd: 0, bldCd: 0, swing: 0, hitBy: null, hitT: 0, kos: 0, kills: 0, cores: 0, deaths: 0, placed: 0, chests: 0,
      in: { mx: 0, mz: 0, atk: 0, bld: 0, boom: 0 }, brain: s.bot ? { t: 0, role: id % 3 === 0 ? 'guard' : 'raid', axis: 0, target: -1, walls: 0 } : null,
      flash: 0,
    };
  }
  spawn(p) {
    const s = this.map.spawns[p.team], mates = this.players.filter((q) => q.team === p.team && q !== p).length;
    p.x = s.x + (mates % 2) * 0.8 - 0.4; p.z = s.z; p.vx = p.vz = 0; p.hp = PLAYER_HP; p.alive = true; p.fall = 0; p.shield = 2.5;
    p.face = Math.atan2(C - p.z, C - p.x);
  }
  idx(x, z) { return z * N + x; }
  inb(x, z) { return x >= 0 && z >= 0 && x < N && z < N; }
  floorAt(x, z) { return this.inb(x, z) ? this.map.floor[z * N + x] : 0; }
  wallAt(x, z) { return this.inb(x, z) ? this.map.wall[z * N + x] : 0; }
  special(x, z) {
    const m = this.map;
    return m.cores.some((c) => c.x === x && c.z === z && c.hp > 0) || m.gens.some((g) => g.x === x && g.z === z) || m.shops.some((s) => s.x === x && s.z === z) || (this.chest && this.chest.x === x && this.chest.z === z);
  }
  blocked(x, z) { // tile you can't walk into
    const m = this.map;
    if (this.wallAt(x, z)) return true;
    if (m.cores.some((c) => c.x === x && c.z === z && c.hp > 0)) return true;
    if (m.shops.some((s) => s.x === x && s.z === z)) return true;
    return false;
  }
  tileEv(i) { const m = this.map; this.ev.push(['t', i, m.floor[i], m.fteam[i], m.wall[i], m.wteam[i]]); }
  fxAdd(k, x, z, c) { this.ev.push(['fx', k, Math.round(x * 10) / 10, Math.round(z * 10) / 10, c == null ? -1 : c]); }
  say(text, team) { this.ev.push(['m', text, team == null ? -1 : team]); }

  step(dt = DT) {
    if (this.over) return;
    this.time += dt;
    const m = this.map;
    if (!this.storm && this.time >= STORM_AT) {
      this.storm = true;
      m.cores.forEach((c) => { if (c.hp > 0) { c.hp = 0; this.fxAdd('core', c.x, c.z, c.team); } });
      this.say('⛈️ The Storm shattered every Core! No more respawns.');
    }
    // forges
    for (const g of m.gens) {
      const fast = g.team >= 0 && this.teams[g.team].forge;
      g.t += dt; const every = g.every * (fast ? 0.5 : 1);
      while (g.t >= every) { g.t -= every; if (g.pile < g.cap) g.pile++; }
    }
    // sky chest
    if (!this.chest) { this.chestT -= dt; if (this.chestT <= 0 && m.perches.length) { const p = m.perches[(Math.random() * m.perches.length) | 0]; this.chest = { x: p.x, z: p.z, hp: 3 }; this.say('✨ A sky chest landed on a lonely rock!'); this.ev.push(['chest', p.x, p.z]); } }
    // core guard heal
    m.cores.forEach((c) => { if (c.hp > 0 && this.teams[c.team].guard && c.hp < CORE_HP) { c.heal = (c.heal || 0) + dt; if (c.heal > 3) { c.heal = 0; c.hp++; } } });
    for (const p of this.players) { if (p.bot) this.think(p, dt); this.stepPlayer(p, dt); }
    this.stepBooms(dt);
    this.checkTeams();
  }

  stepPlayer(p, dt) {
    const m = this.map;
    p.atkCd -= dt; p.bldCd -= dt; p.shield = Math.max(0, (p.shield || 0) - dt); p.swing = Math.max(0, p.swing - dt); p.hitT -= dt; p.flash = Math.max(0, p.flash - dt);
    if (!p.alive) {
      if (p.respawn > 0) { p.respawn -= dt; if (p.respawn <= 0) { this.spawn(p); this.fxAdd('spawn', p.x, p.z, p.team); } }
      return;
    }
    if (p.fall > 0) { p.fall += dt; p.x += p.vx * dt; p.z += p.vz * dt; if (p.fall > 1.1) this.kill(p, 'void'); return; }
    const inp = p.in, mag = Math.hypot(inp.mx, inp.mz);
    const spd = p.bot ? [3.1, 3.7, 4.1][this.skill] : 4.3;
    let mx = 0, mz = 0;
    if (mag > 0.15) { const k = Math.min(1, mag); mx = (inp.mx / mag) * k * spd; mz = (inp.mz / mag) * k * spd; p.face = Math.atan2(inp.mz, inp.mx); }
    // walking: edge guard keeps you from stepping into the void on your own
    this.moveAxis(p, mx * dt, 0, true); this.moveAxis(p, 0, mz * dt, true);
    // knockback: no edge guard
    if (Math.abs(p.vx) + Math.abs(p.vz) > 0.05) {
      this.moveAxis(p, p.vx * dt, 0, false); this.moveAxis(p, 0, p.vz * dt, false);
      const d = Math.pow(0.02, dt); p.vx *= d; p.vz *= d;
    } else p.vx = p.vz = 0;
    const tx = Math.round(p.x), tz = Math.round(p.z);
    if (!this.floorAt(tx, tz)) { p.fall = 0.001; this.fxAdd('fall', p.x, p.z, p.team); return; }
    // pick up from forges
    for (const g of m.gens) {
      if (g.pile > 0 && Math.abs(p.x - g.x) < 1.1 && Math.abs(p.z - g.z) < 1.1) {
        if (g.kind === 'prism') { p.prisms += g.pile; } else p.shards += g.pile;
        if (g.pile >= 3 || g.kind === 'prism') this.fxAdd(g.kind === 'prism' ? 'getp' : 'gets', g.x, g.z, p.id);
        g.pile = 0;
      }
    }
    if (inp.atk && p.atkCd <= 0) this.attack(p);
    if (inp.bld && p.bldCd <= 0) this.build(p, mag > 0.15);
    if (inp.boom && p.booms > 0 && p.atkCd <= 0) { inp.boom = 0; this.throwBoom(p); }
  }
  moveAxis(p, dx, dz, guard) {
    if (!dx && !dz) return;
    const nx = p.x + dx, nz = p.z + dz, r = 0.3;
    const ex = Math.round(nx + Math.sign(dx) * r), ez = Math.round(nz + Math.sign(dz) * r);
    if (!this.inb(Math.round(nx), Math.round(nz))) { if (guard) return; }
    if (this.blocked(ex, ez) || this.blocked(Math.round(nx), Math.round(nz))) { if (!guard) { p.vx *= dx ? -0.2 : 1; p.vz *= dz ? -0.2 : 1; } return; }
    if (guard && !this.floorAt(Math.round(nx), Math.round(nz))) return;
    p.x = nx; p.z = nz;
  }
  ahead(p) { // the tile in front (snapped to the 4 grid directions)
    const c = Math.cos(p.face), s = Math.sin(p.face);
    const d = Math.abs(c) >= Math.abs(s) ? [Math.sign(c), 0] : [0, Math.sign(s)];
    return [Math.round(p.x) + d[0], Math.round(p.z) + d[1]];
  }
  enemies(p) { return this.players.filter((q) => q.team !== p.team && q.alive && !q.fall); }
  attack(p) {
    const m = this.map, dmg = SWORDS[p.sword].dmg;
    p.atkCd = 0.42; p.swing = 0.25;
    // 1) the closest enemy in reach (auto-aim, made for thumbs)
    let best = null, bd = 1.75;
    for (const q of this.enemies(p)) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = q; } }
    if (best) {
      p.face = Math.atan2(best.z - p.z, best.x - p.x);
      this.hurt(best, dmg, p, Math.cos(p.face) * 7, Math.sin(p.face) * 7);
      return;
    }
    // 2) an enemy core in reach
    for (const c of m.cores) {
      if (c.team === p.team || c.hp <= 0) continue;
      if (Math.hypot(c.x - p.x, c.z - p.z) < 1.65) {
        p.face = Math.atan2(c.z - p.z, c.x - p.x);
        this.hitCore(c, dmg, p); return;
      }
    }
    // 3) sky chest
    if (this.chest && Math.hypot(this.chest.x - p.x, this.chest.z - p.z) < 1.65) {
      this.fxAdd('hitc', this.chest.x, this.chest.z); this.chest.hp--;
      if (this.chest.hp <= 0) {
        p.prisms += 3; p.shards += 10; p.chests++;
        this.fxAdd('chest', this.chest.x, this.chest.z, p.id); this.say('✨ ' + p.name + ' cracked the sky chest!', p.team);
        this.ev.push(['chest', -1, -1]); this.chest = null; this.chestT = 35 + Math.random() * 20;
      }
      return;
    }
    // 4) the block in front: walls, or an enemy's bridge
    const [ax, az] = this.ahead(p);
    if (!this.inb(ax, az)) return;
    const i = this.idx(ax, az);
    if (m.wall[i]) {
      const dmgW = 1 + p.sword;
      m.whp[i] = Math.max(0, m.whp[i] - dmgW);
      this.fxAdd('chip', ax, az, m.wall[i]);
      if (m.whp[i] <= 0) { m.wall[i] = 0; this.tileEv(i); this.fxAdd('break', ax, az, m.wteam[i]); }
    } else if (m.floor[i] === 3 && m.fteam[i] !== p.team && !this.players.some((q) => q.alive && Math.round(q.x) === ax && Math.round(q.z) === az)) {
      m.floor[i] = 0; this.tileEv(i); this.fxAdd('break', ax, az, m.fteam[i]);
    }
  }
  hitCore(c, dmg, p) {
    const cut = this.teams[c.team].guard ? 0.5 : 1;
    c.hp = Math.max(0, c.hp - dmg * cut); this.fxAdd('hitk', c.x, c.z, c.team);
    if (!c.alarm || this.time - c.alarm > 6) { c.alarm = this.time; this.ev.push(['alarm', c.team]); }
    if (c.hp <= 0) {
      p.cores++; this.fxAdd('core', c.x, c.z, c.team);
      this.say('💥 ' + p.name + ' broke the ' + TEAMS[c.team].name + ' Core!', p.team);
      this.ev.push(['corebreak', c.team, p.id]);
    }
  }
  hurt(q, dmg, from, kx, kz) {
    if (q.shield > 0) { this.fxAdd('shield', q.x, q.z, q.team); return; }
    const cut = ARMOR[q.armor].cut;
    q.hp -= dmg * (1 - cut); q.vx += kx; q.vz += kz; q.flash = 0.18;
    if (from) { q.hitBy = from.id; q.hitT = 6; }
    this.fxAdd('hit', q.x, q.z, q.team);
    if (q.hp <= 0) this.kill(q, 'hit');
  }
  kill(q, how) {
    const killer = q.hitT > 0 ? this.players.find((k) => k.id === q.hitBy) : null;
    q.alive = false; q.fall = 0; q.deaths++; q.vx = q.vz = 0;
    const coreUp = this.map.cores[q.team].hp > 0;
    q.respawn = coreUp ? 4 : 0;
    if (killer && killer !== q) {
      killer.kills++; if (how === 'void') killer.kos++;
      const loot = Math.floor(q.shards / 2); killer.shards += loot; q.shards -= loot;
      if (q.prisms) { killer.prisms += q.prisms; q.prisms = 0; }
      this.say((how === 'void' ? '🌀 ' : '⚔️ ') + killer.name + (how === 'void' ? ' knocked ' : ' beat ') + q.name + (how === 'void' ? ' into the clouds' : '') + (coreUp ? '' : ' (out!)'), killer.team);
      this.ev.push(['ko', killer.id, q.id, how === 'void' ? 1 : 0]);
    } else this.say('☁️ ' + q.name + ' fell into the clouds' + (coreUp ? '' : ' (out!)'), q.team);
    if (how !== 'void') this.fxAdd('poof', q.x, q.z, q.team);
  }
  build(p, moving) {
    const m = this.map, [ax, az] = this.ahead(p);
    if (!this.inb(ax, az) || this.special(ax, az)) return;
    const i = this.idx(ax, az);
    if (!m.floor[i]) {
      if (p.blocks <= 0) { p.bldCd = 0.5; this.ev.push(['need', p.id, 'planks']); return; }
      m.floor[i] = 3; m.fteam[i] = p.team; p.blocks--; p.placed++; p.bldCd = 0.17;
      this.tileEv(i); this.fxAdd('place', ax, az, p.team);
    } else if (!moving && !m.wall[i]) {
      if (this.players.some((q) => q.alive && Math.abs(q.x - ax) < 0.7 && Math.abs(q.z - az) < 0.7)) return;
      if (p.stones > 0) { m.wall[i] = 2; m.whp[i] = 8; p.stones--; }
      else if (p.blocks > 0) { m.wall[i] = 1; m.whp[i] = 3; p.blocks--; }
      else { p.bldCd = 0.5; this.ev.push(['need', p.id, 'planks']); return; }
      m.wteam[i] = p.team; p.placed++; p.bldCd = 0.3;
      this.tileEv(i); this.fxAdd('place', ax, az, p.team);
    }
  }
  throwBoom(p) {
    p.booms--; p.atkCd = 0.5; p.swing = 0.3;
    const c = Math.cos(p.face), s = Math.sin(p.face);
    this.booms.push({ x: p.x, z: p.z, tx: p.x + c * 4.5, tz: p.z + s * 4.5, t: 0, by: p.id, team: p.team });
    this.ev.push(['throw', p.id, Math.round((p.x + c * 4.5) * 10) / 10, Math.round((p.z + s * 4.5) * 10) / 10]);
  }
  stepBooms(dt) {
    const m = this.map;
    for (let k = this.booms.length - 1; k >= 0; k--) {
      const b = this.booms[k]; b.t += dt; if (b.t < 0.6) continue;
      this.booms.splice(k, 1); this.fxAdd('boom', b.tx, b.tz);
      const by = this.players.find((q) => q.id === b.by);
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        const x = Math.round(b.tx) + dx, z = Math.round(b.tz) + dz;
        if (!this.inb(x, z) || Math.hypot(x - b.tx, z - b.tz) > 1.7) continue;
        const i = this.idx(x, z);
        if (m.wall[i]) { m.whp[i] = Math.max(0, m.whp[i] - 6); if (!m.whp[i]) { m.wall[i] = 0; this.tileEv(i); } }
        else if (m.floor[i] === 3 && m.fteam[i] !== b.team) { m.floor[i] = 0; this.tileEv(i); }
      }
      for (const q of this.players) {
        if (!q.alive || q.fall || q.team === b.team) continue;
        const d = Math.hypot(q.x - b.tx, q.z - b.tz);
        if (d < 2.2) { const a = Math.atan2(q.z - b.tz, q.x - b.tx); this.hurt(q, 4, by, Math.cos(a) * 11, Math.sin(a) * 11); }
      }
      for (const c of m.cores) if (c.hp > 0 && c.team !== b.team && Math.hypot(c.x - b.tx, c.z - b.tz) < 1.8 && by) this.hitCore(c, 5, by);
    }
  }
  checkTeams() {
    const m = this.map;
    TEAMS.forEach((_, t) => {
      const T = this.teams[t]; if (T.out) return;
      const ps = this.players.filter((p) => p.team === t);
      const alive = ps.some((p) => p.alive || p.respawn > 0);
      if (!ps.length || (!alive && m.cores[t].hp <= 0)) {
        T.out = true; this.outOrder.push(t);
        if (ps.length) { this.say('🏳️ Team ' + TEAMS[t].name + ' is out!', t); this.ev.push(['teamout', t]); }
      }
    });
    const left = TEAMS.map((_, t) => t).filter((t) => !this.teams[t].out);
    if (left.length <= 1 || this.time >= END_AT) {
      this.over = true;
      if (left.length === 1) this.winner = left[0];
      else { // time's up: most players alive, then kills
        let best = -1, bs = -1;
        left.forEach((t) => { const ps = this.players.filter((p) => p.team === t); const s = ps.filter((p) => p.alive).length * 100 + ps.reduce((a, p) => a + p.kills, 0); if (s > bs) { bs = s; best = t; } });
        this.winner = best;
      }
      this.ev.push(['over', this.winner, this.outOrder.slice()]);
    }
  }

  // ---------- bots ----------
  think(p, dt) {
    const B = p.brain, inp = p.in; B.t -= dt;
    if (!p.alive || p.fall) { inp.mx = inp.mz = 0; inp.atk = inp.bld = 0; return; }
    if (B.t > 0) return;
    B.t = [0.32, 0.22, 0.14][this.skill] + Math.random() * 0.08;
    const m = this.map, home = ISL[p.team], shop = m.shops[p.team], gen = m.gens[p.team], core = m.cores[p.team];
    inp.atk = 0; inp.bld = 0;
    const goTo = (x, z) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < 0.3) { inp.mx = inp.mz = 0; return true; } inp.mx = dx / d; inp.mz = dz / d; return d < 1.2; };
    // fight anyone close
    const foes = this.enemies(p).map((q) => [q, Math.hypot(q.x - p.x, q.z - p.z)]).sort((a, b) => a[1] - b[1]);
    const near = foes.find((f) => !(B.ignore === f[0].id && this.time < B.ignoreT));
    const reach = [3.2, 4.5, 5.5][this.skill];
    if (near && near[1] < reach && this.floorAt(Math.round(near[0].x), Math.round(near[0].z))) {
      // can't reach them (void in the way)? give up on that one for a while
      if (B.chase !== near[0].id) { B.chase = near[0].id; B.chaseD = near[1]; B.chaseT = this.time; }
      else if (near[1] < B.chaseD - 0.4) { B.chaseD = near[1]; B.chaseT = this.time; }
      else if (this.time - B.chaseT > 1.5 && near[1] > 1.75) { B.ignore = near[0].id; B.ignoreT = this.time + 8; B.chase = 0; }
      if (p.booms > 0 && near[1] > 2.5 && near[1] < 5 && Math.random() < 0.3) { p.face = Math.atan2(near[0].z - p.z, near[0].x - p.x); inp.boom = 1; }
      goTo(near[0].x, near[0].z);
      if (near[1] < 1.75 && Math.random() < [0.55, 0.8, 0.95][this.skill]) inp.atk = 1;
      return;
    }
    const atShop = Math.hypot(shop.x - p.x, shop.z - p.z) < 1.8;
    if (atShop) this.botShop(p);
    const poor = p.blocks < 6;
    const early = this.time < [70, 45, 25][this.skill];
    // guards: wall up the core, then stay home
    if (B.role === 'guard' && core.hp > 0 && !this.storm) {
      if (p.blocks + p.stones > 3 && B.walls < 3) {
        const spots = DIRS.map(([dx, dz]) => [core.x + dx, core.z + dz]).filter(([x, z]) => this.floorAt(x, z) && !this.wallAt(x, z) && !this.special(x, z) && (Math.abs(x - home[0]) <= 1 || Math.abs(z - home[1]) <= 1));
        if (spots.length) {
          const [sx, sz] = spots[0], fx = sx + (sx - core.x), fz = sz + (sz - core.z);
          if (goTo(fx, fz)) { p.face = Math.atan2(sz - p.z, sx - p.x); inp.mx = inp.mz = 0; inp.bld = 1; B.walls++; }
          return;
        }
      }
      if (gen.pile > 4 && p.shards < 40) { goTo(gen.x, gen.z); return; }
      if (p.shards >= 12 && !atShop && (p.sword < 2 || p.blocks < 20)) { goTo(shop.x + Math.sign(home[0] - shop.x), shop.z); return; }
      goTo(core.x + Math.sign(home[0] - core.x) * 1.2, core.z + Math.sign(home[1] - core.z) * 1.2);
      if (this.time > 150 && Math.random() < 0.01) B.role = 'raid';
      return;
    }
    if (early || (poor && p.shards < 4)) {
      if (p.shards >= 8 && !atShop) { goTo(shop.x + Math.sign(home[0] - shop.x), shop.z); return; }
      goTo(gen.x, gen.z); return;
    }
    const upgrade = (p.shards >= 12 && p.sword < 1) || (p.shards >= 28 && p.sword < 2) || (p.prisms >= 5 && p.sword === 2) || (p.shards >= 20 && p.armor < 1 && this.skill > 0) || (p.prisms >= 4 && p.armor === 1 && this.skill === 2);
    if ((poor || upgrade) && Math.hypot(home[0] - p.x, home[1] - p.z) < 9) { if (!atShop) { goTo(shop.x + Math.sign(home[0] - shop.x), shop.z); return; } }
    if (poor) { if (!atShop) { goTo(shop.x + Math.sign(home[0] - shop.x), shop.z); return; } }
    // raid: pick a target core (or the prism forges early, or survivors after the storm)
    let tx, tz;
    const targets = m.cores.filter((c) => c.team !== p.team && c.hp > 0);
    if (B.target < 0 || !m.cores[B.target] || m.cores[B.target].hp <= 0) B.target = targets.length ? targets.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[Math.random() < 0.7 ? 0 : targets.length - 1].team : -1;
    if (p.sword < 3 && p.prisms < 5 && Math.random() < 0.002) B.mid = 1;
    if (B.mid && p.prisms < 5) { tx = C - 2; tz = C; }
    else if (B.target >= 0) { B.mid = 0; const c = m.cores[B.target]; tx = c.x; tz = c.z; if (Math.hypot(tx - p.x, tz - p.z) < 1.6) { inp.mx = inp.mz = 0; p.face = Math.atan2(tz - p.z, tx - p.x); inp.atk = 1; return; } }
    else if (foes.length) { tx = foes[0][0].x; tz = foes[0][0].z; }
    else { tx = C; tz = C; }
    this.walkBridge(p, tx, tz);
  }
  walkBridge(p, tx, tz) {
    const B = p.brain, inp = p.in;
    const dx = tx - p.x, dz = tz - p.z;
    // stick to one grid direction at a time so bridges come out straight
    if (Math.abs(dx) > Math.abs(dz) + 1) B.axis = 0; else if (Math.abs(dz) > Math.abs(dx) + 1) B.axis = 1;
    else if (Math.abs(dx) < 0.5) B.axis = 1; else if (Math.abs(dz) < 0.5) B.axis = 0;
    let mx = B.axis === 0 ? Math.sign(dx) : 0, mz = B.axis === 1 ? Math.sign(dz) : 0;
    // drift to the middle of the tile on the other axis
    if (B.axis === 0) mz = (Math.round(p.z) - p.z) * 2; else mx = (Math.round(p.x) - p.x) * 2;
    inp.mx = mx; inp.mz = mz; p.face = Math.atan2(B.axis === 1 ? Math.sign(dz) : 0, B.axis === 0 ? Math.sign(dx) : 0);
    const [ax, az] = this.ahead(p);
    if (this.wallAt(ax, az)) { inp.atk = 1; inp.mx = inp.mz = 0; return; }
    if (!this.floorAt(ax, az)) { if (p.blocks > 0) inp.bld = 1; else { const s = this.map.shops[p.team]; this.walkBridge(p, s.x, s.z); } }
  }
  botShop(p) {
    const T = this.teams[p.team];
    const tryBuy = (id) => this.buy(p, id);
    if (p.blocks < 24) tryBuy('planks');
    if (p.sword < 2) tryBuy('sword');
    if (p.sword < 2) tryBuy('sword');
    if (p.armor < 1 && p.shards > 24) tryBuy('armor');
    if (p.prisms >= 5 && p.sword === 2) tryBuy('sword');
    if (p.prisms >= 4 && !T.forge && Math.random() < 0.5) tryBuy('forge');
    if (p.prisms >= 5 && !T.guard) tryBuy('guard');
    if (p.prisms >= 2 && this.skill > 0 && Math.random() < 0.4) tryBuy('boom');
    if (p.brain.role === 'guard' && p.shards >= 10 && p.stones < 4) tryBuy('stone');
    if (p.blocks < 40) tryBuy('planks');
  }
  buy(p, id) {
    const it = SHOP.find((s) => s.id === id), T = this.teams[p.team];
    if (!it || !p.alive) return false;
    const sh = this.map.shops[p.team];
    if (Math.hypot(sh.x - p.x, sh.z - p.z) > 2.2) return false;
    const cost = itemCost(it, p, T); if (!cost) return false;
    if (p.shards < cost[0] || p.prisms < cost[1]) return false;
    p.shards -= cost[0]; p.prisms -= cost[1];
    if (id === 'planks') p.blocks = Math.min(64, p.blocks + 12);
    else if (id === 'stone') p.stones = Math.min(24, p.stones + 4);
    else if (id === 'sword') p.sword++;
    else if (id === 'armor') p.armor++;
    else if (id === 'boom') p.booms++;
    else if (id === 'forge') { T.forge = true; this.say('⚡ ' + p.name + ' bought Fast Forge for Team ' + TEAMS[p.team].name, p.team); }
    else if (id === 'guard') { T.guard = true; this.say('🔰 ' + p.name + ' bought Core Guard for Team ' + TEAMS[p.team].name, p.team); }
    this.ev.push(['buy', p.id, id]);
    return true;
  }

  // ---------- network snapshots ----------
  snapshot() {
    const ps = this.players.map((p) => [p.id, Math.round(p.x * 100), Math.round(p.z * 100), Math.round(p.face * 100), Math.ceil(p.hp), (p.alive ? 1 : 0) | (p.fall ? 2 : 0) | (p.swing > 0 ? 4 : 0) | (p.flash > 0 ? 8 : 0) | (p.shield > 0 ? 16 : 0), Math.round(p.fall * 100), Math.ceil(p.respawn), p.sword, p.armor]);
    return { t: 's', tm: Math.round(this.time * 10) / 10, p: ps, c: this.map.cores.map((c) => Math.ceil(c.hp)), g: this.map.gens.map((g) => g.pile), tf: this.teams.map((T) => (T.forge ? 1 : 0) | (T.guard ? 2 : 0) | (T.out ? 4 : 0)), st: this.storm ? 1 : 0, b: this.booms.map((b) => [Math.round(b.x * 10), Math.round(b.z * 10), Math.round(b.tx * 10), Math.round(b.tz * 10), Math.round(b.t * 100)]) };
  }
  inv(p) { return [p.shards, p.prisms, p.blocks, p.stones, p.booms, p.sword, p.armor, p.kills, p.kos, p.cores, p.placed, p.chests, p.deaths]; }
  startInfo() {
    const m = this.map;
    return { t: 'start', seed: this.seed, skill: this.skill, players: this.players.map((p) => ({ id: p.id, name: p.name, team: p.team, bot: p.bot, hat: p.hat })), chest: this.chest ? [this.chest.x, this.chest.z] : null, floor: Array.from(m.floor), fteam: Array.from(m.fteam), wall: Array.from(m.wall), wteam: Array.from(m.wteam) };
  }
}
