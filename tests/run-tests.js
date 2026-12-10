// Headless tests: loads every game script (same order as index.html) into a Node VM
// and drives the simulation with a fake keyboard. Run: node tests/run-tests.js
const vm = require('vm'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');

function loadGame() {
  const store = {};
  const ctx = {
    console, Math, JSON, Date, Set, Map, Object, Array, Error,
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter((s) => !s.endsWith('main.js'));
  for (const s of scripts) vm.runInContext(fs.readFileSync(path.join(root, s), 'utf8'), ctx, { filename: s });
  return ctx.LP;
}

const LP = loadGame();
const DT = LP.CONFIG.STEP, T = LP.CONFIG.TILE;
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }

// A small test room: floor top at y=384, a tall wall at x=640, live wires, a one-way platform.
const ROOM = {
  id: 'test', name: 'TEST', width: 40, height: 15,
  tiles: [['#', 0, 0, 40, 1], ['#', 0, 0, 1, 15], ['#', 39, 0, 1, 15], ['#', 0, 12, 40, 3],
    ['#', 20, 4, 1, 8], ['S', 26, 4, 1, 8], ['^', 30, 11, 3, 1], ['=', 10, 8, 3, 1]],
  spawns: [{ type: 'player', x: 3, y: 11 }, { type: 'checkpoint', id: 't1', x: 6, y: 11, label: 'MED' }],
};
const STORY = { scripts: {}, barks: {} };
const FLOOR = 12 * T;

function room(abilities) {
  const w = new LP.World(ROOM, STORY, { abilities: abilities || LP.START_ABILITIES });
  const input = new LP.Input();
  return { w, input, p: w.player };
}
function step(w, input, n = 1, each) {
  for (let i = 0; i < n; i++) { if (w.update(DT, input) !== false) input.endFrame(); if (each) each(i); }
}
function settle(w, input) { step(w, input, 40); }

console.log('\nTHE LOST PLANET — prologue tests\n');

console.log('Movement');
test('player falls and lands on the floor', () => {
  const { w, input, p } = room(); settle(w, input);
  assert(p.onGround, 'not grounded'); assert(Math.abs(p.y + p.h - FLOOR) < 0.01, 'feet at ' + (p.y + p.h));
});
test('running accelerates to top speed', () => {
  const { w, input, p } = room(); settle(w, input);
  const x0 = p.x; input.press('right'); step(w, input, 30);
  assert(Math.abs(p.vx - LP.PLAYER_TUNING.RUN) < 1, 'vx ' + p.vx); assert(p.x > x0 + 80, 'moved ' + (p.x - x0));
});
function jumpRise(holdFrames) {
  const { w, input, p } = room(); settle(w, input);
  const y0 = p.y; let minY = p.y;
  input.press('jump');
  step(w, input, 70, (i) => { if (i === holdFrames) input.release('jump'); minY = Math.min(minY, p.y); });
  return y0 - minY;
}
test('holding jump rises ~144px', () => { const r = jumpRise(999); assert(r > 135 && r < 155, 'rise ' + r); });
test('tapping jump gives a short hop', () => { const r = jumpRise(2); assert(r < 70, 'rise ' + r); });
test('jump pressed just before landing is buffered', () => {
  const { w, input, p } = room(); settle(w, input);
  p.y = FLOOR - p.h - 10; p.vy = 0; p.onGround = false; p.coyote = 0;
  input.press('jump');
  let landed = false, jumped = false;
  step(w, input, 20, () => { if (p.onGround) landed = true; if (landed && p.vy < -500) jumped = true; });
  assert(jumped, 'buffered jump did not fire');
});
test('dash covers distance, has cooldown, once per air time', () => {
  const { w, input, p } = room(); settle(w, input);
  const x0 = p.x; input.press('dash'); step(w, input, 10);
  assert(p.x - x0 > 100, 'dash distance ' + (p.x - x0));
  input.release('dash'); input.press('dash'); step(w, input, 1);
  assert(p.dashTimer <= 0, 'dashed during cooldown');
  input.release('dash');
  p.x = 3 * T; p.y = 100; p.vy = 0; p.onGround = false; p.dashCd = 0; step(w, input, 1);
  input.press('dash'); step(w, input, 30); input.release('dash');
  assert(!p.canDash, 'air dash should be spent');
  p.dashCd = 0; input.press('dash'); step(w, input, 1);
  assert(p.dashTimer <= 0, 'second air dash happened');
});
test('wall slide caps fall speed; wall jump pushes away', () => {
  const { w, input, p } = room(); settle(w, input);
  p.x = 20 * T - p.w; p.y = 150; p.vy = 0; p.onGround = false;
  input.press('right'); step(w, input, 20);
  assert(p.wallSliding, 'not wall sliding'); assert(p.vy <= LP.PLAYER_TUNING.WALL_SLIDE_MAX + 0.01, 'vy ' + p.vy);
  assert(p.animator.state === 'wall_slide', 'anim ' + p.animator.state);
  input.press('jump'); step(w, input, 1);
  assert(p.vx < 0 && p.vy < 0, `wall jump vx ${p.vx} vy ${p.vy}`);
});
test('smooth (S) walls cannot be wall-jumped', () => {
  const { w, input, p } = room(); settle(w, input);
  p.x = 26 * T - p.w; p.y = 150; p.vy = 0; p.onGround = false;
  input.press('right'); step(w, input, 10);
  assert(!p.wallSliding && p.wallDir === 0, 'gripped a smooth wall');
});
test('one-way platform: jump up through it and land on top', () => {
  const { w, input, p } = room(); settle(w, input);
  p.x = 11 * T; input.press('jump'); step(w, input, 70);
  assert(p.onGround && Math.abs(p.y + p.h - 8 * T) < 0.01, 'feet at ' + (p.y + p.h));
});
test('random input fuzz never leaves the player inside a wall', () => {
  const { w, input, p } = room(); const lvl = w.level;
  const acts = ['left', 'right', 'jump', 'dash', 'attack', 'up', 'down'];
  for (let i = 0; i < 3000; i++) {
    if (i % 7 === 0) for (const a of acts) (Math.random() < 0.3 ? input.press(a) : input.release(a));
    step(w, input, 1);
    for (let ty = Math.floor((p.y + 1) / T); ty <= Math.floor((p.y + p.h - 1) / T); ty++)
      for (let tx = Math.floor((p.x + 1) / T); tx <= Math.floor((p.x + p.w - 1) / T); tx++)
        assert(!lvl.isSolid(tx, ty), `inside wall at frame ${i} (${p.x.toFixed(1)},${p.y.toFixed(1)})`);
  }
});

console.log('Combat & health');
function withDrone(dx) {
  const r = room(); settle(r.w, r.input);
  const d = new LP.Drone(r.p.cx + dx, FLOOR, r.w); d.facing = 1; r.w.enemies.push(d);
  return Object.assign(r, { d });
}
test('a strike hits once per swing (cuffs = 1 damage)', () => {
  const { w, input, d } = withDrone(40);
  input.press('attack'); step(w, input, 1);
  assert(d.health.hp === 2, 'hp ' + d.health.hp);
  step(w, input, 8); assert(d.health.hp === 2, 'multi-hit: hp ' + d.health.hp);
});
test('Energy Blade: more reach and damage', () => {
  const { w, input, p, d } = withDrone(80);
  input.press('attack'); step(w, input, 1);
  assert(d.health.hp === 3, 'cuffs should not reach this far');
  input.release('attack'); step(w, input, 30);
  w.abilities.unlock('energy_blade'); d.health.reset(); d.x = p.cx + 80 - d.w / 2; d.fsm.change('recover');
  input.press('attack'); step(w, input, 1);
  assert(d.health.hp === 1, 'blade hp ' + d.health.hp);
});
test('downward strike on an enemy bounces the player (pogo)', () => {
  const { w, input, p, d } = withDrone(0);
  p.y = d.y - p.h - 20; p.vy = 0; p.onGround = false;
  input.press('down'); input.press('attack'); step(w, input, 1);
  assert(p.vy < -500, 'vy ' + p.vy); assert(p.animator.state === 'attack_down', 'anim ' + p.animator.state);
});
test('upward strike uses attack_up', () => {
  const { w, input, p } = room(); settle(w, input);
  input.press('up'); input.press('attack'); step(w, input, 1);
  assert(p.animator.state === 'attack_up', p.animator.state);
});
test('charged attack needs the blade, then deals 5', () => {
  const { w, input, p } = room(); settle(w, input);
  input.press('attack'); step(w, input, 60); input.release('attack'); step(w, input, 1);
  assert(!p.combat.attack || p.combat.attack.dir !== 'charged', 'charged without blade');
  step(w, input, 30);
  w.abilities.unlock('energy_blade');
  input.press('attack'); step(w, input, 60);
  const d = new LP.Drone(p.cx + 90, FLOOR, w); w.enemies.push(d); d.health = new LP.Health(10, 0);
  input.release('attack'); step(w, input, 1);
  assert(p.combat.attack && p.combat.attack.dir === 'charged', 'no charged attack');
  assert(d.health.hp === 5, 'hp ' + d.health.hp);
});
test('getting hit: knockback, invincibility frames, dash dodges', () => {
  const { w, input, p } = room(); settle(w, input);
  assert(p.hurt(1, p.cx + 10), 'first hit'); assert(p.vx < 0 && p.vy < 0, 'no knockback');
  assert(!p.hurt(1, p.cx), 'second hit should be ignored'); assert(p.health.hp === 4);
  step(w, input, 80);
  input.press('dash'); step(w, input, 1);
  assert(!p.hurt(1, p.cx), 'hit during dash');
});
test('enemy telegraphs (anticipate >= 0.45s) before ramming', () => {
  const { w, input, p } = room(); settle(w, input);
  const d = new LP.Drone(p.cx + 150, FLOOR, w); d.facing = -1; w.enemies.push(d);
  const seq = []; d.fsm.onChange = (n) => seq.push([n, w.time]);
  p.health.invulnTime = 99;
  step(w, input, 120);
  const a = seq.findIndex((s) => s[0] === 'anticipate'), r = seq.findIndex((s) => s[0] === 'ram');
  assert(a >= 0 && r === a + 1, 'sequence ' + seq.map((s) => s[0]).join(','));
  assert(seq[r][1] - seq[a][1] >= 0.45, 'telegraph too short');
});
test('live wires: lose 1 HP and return to safe ground', () => {
  const { w, input, p } = room(); settle(w, input);
  const safe = { ...p.lastSafe };
  p.x = 31 * T; p.y = 11 * T - p.h - 5; p.vy = 0;
  step(w, input, 60);
  assert(p.health.hp === 4, 'hp ' + p.health.hp);
  assert(Math.abs(p.x - safe.x) < 1 && Math.abs(p.y - safe.y) < 1, 'not returned to safe spot');
});
test('death respawns at the start with full health', () => {
  const { w, input, p } = room(); settle(w, input);
  p.health.hp = 1; p.hurt(1, p.cx); assert(p.dead);
  step(w, input, 130);
  assert(!p.dead && p.health.hp === 5, 'not respawned');
});

console.log('Checkpoints & saving');
test('resting at a med station heals, saves, and loads back', () => {
  LP.SaveSystem.clear();
  const { w, input, p } = room(); settle(w, input);
  p.x = 6 * T + 4; p.health.hp = 2; step(w, input, 2);
  input.press('up'); step(w, input, 1);
  assert(p.health.hp === 5, 'not healed');
  const s = LP.SaveSystem.load(); assert(s && s.checkpoint === 't1', 'not saved');
  const w2 = new LP.World(ROOM, STORY, { save: s });
  assert(Math.abs(w2.player.cx - (6 * T + T / 2)) < 1, 'did not start at checkpoint');
});

console.log('Animation system');
test('every required player animation state has a clip', () => {
  const need = ['idle', 'run', 'jump', 'fall', 'land', 'dash', 'wall_slide', 'wall_jump', 'attack', 'attack_up',
    'attack_down', 'attack_charged', 'hurt', 'death', 'interact', 'ability'];
  const clips = LP.AnimationLibrary.get('player').clips;
  const missing = need.filter((n) => !clips[n]); assert(!missing.length, 'missing ' + missing);
});
test('missing clips fall back; re-registering swaps art live', () => {
  const orig = LP.AnimationLibrary.get('drone');
  LP.AnimationLibrary.register('drone', { clips: { idle: { frames: 1 }, attack: { frames: 2 } } });
  const a = new LP.Animator('drone');
  a.set('anticipate'); assert(a.clipName === 'idle', a.clipName);
  a.set('attack'); assert(a.clipName === 'attack');
  LP.AnimationLibrary.register('drone', orig);
  a.update(0.01); assert(a.clipName === 'attack');
  a.set('anticipate'); assert(a.clipName === 'anticipate', 'did not pick up swapped definition');
});

test('chapter boss sprite sheets are registered and match their image sizes', () => {
  const ids = Object.keys(LP.BOSS_ART);
  assert(ids.length === 6, 'expected 6 bosses, got ' + ids.length);
  for (const id of ids) {
    const def = LP.AnimationLibrary.get('boss_' + id), png = path.join(root, def.sheet);
    assert(fs.existsSync(png), 'missing ' + def.sheet);
    const buf = fs.readFileSync(png), w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    for (const c of ['idle', 'move', 'attack', 'hurt', 'death'].filter((n) => def.clips[n])) {
      const clip = def.clips[c];
      assert((clip.row + 1) * def.frameHeight <= h && clip.frames * def.frameWidth <= w, id + '.' + c + ' outside the sheet');
    }
    for (const need of ['idle', 'attack', 'hurt', 'death']) assert(def.clips[need], id + ' missing ' + need);
    const a = new LP.Animator('boss_' + id); a.set('anticipate_charge'); assert(a.clipName === 'idle', id + ' fallback ' + a.clipName);
  }
});

test('sprite gallery lists every character and each one can play all its animations', () => {
  const list = LP.galleryEntries();
  assert(list.length === 2 + Object.keys(LP.DOG_ART).length + Object.keys(LP.BOSS_ART).length, 'gallery has ' + list.length);
  for (const g of list) {
    const def = LP.AnimationLibrary.get(g.def), a = new LP.Animator(g.def);
    for (const c of Object.keys(def.clips)) { a.set(c); a.update(0.5); assert(a.clipName === c, g.name + ' ' + c); }
  }
});

test('prologue robots use the robot-dog sprites, one variant each', () => {
  const w = new LP.World(LP.LEVELS.prologue, LP.STORY.prologue, {});
  const v = w.enemies.map((e) => e.variant);
  assert(v.join() === 'basic,scout,guard', v.join());
  for (const e of w.enemies) {
    const def = LP.AnimationLibrary.get(e.animator.defId), png = path.join(root, def.sheet);
    assert(e.animator.defId === 'dog_' + e.variant && fs.existsSync(png), 'bad art for ' + e.variant);
    const buf = fs.readFileSync(png), W = buf.readUInt32BE(16), H = buf.readUInt32BE(20);
    for (const [name, c] of Object.entries(def.clips)) assert((c.row + 1) * def.frameHeight <= H && c.frames * def.frameWidth <= W, e.variant + '.' + name + ' outside sheet');
  }
  const a = new LP.Animator('dog_basic');
  for (const st of ['move', 'anticipate', 'attack', 'recover', 'hurt', 'death']) { a.set(st); assert(a.clipName === st, st); }
});

test('The Warden uses its own mech sprite sheet for every AI state', () => {
  const def = LP.AnimationLibrary.get('warden');
  assert(def.sheet.endsWith('bosses/warden.png') && !def.facesLeft, 'not using the Warden sheet');
  const buf = fs.readFileSync(path.join(root, def.sheet)), W = buf.readUInt32BE(16), H = buf.readUInt32BE(20);
  assert(W === def.frameWidth * 10 && H === def.frameHeight * 10, 'sheet is ' + W + 'x' + H);
  const states = ['dormant', 'roar', 'move', 'anticipate_charge', 'charge', 'stunned', 'anticipate_slam', 'leap', 'slam',
    'anticipate_volley', 'volley', 'death'];
  const a = new LP.Animator('warden');
  for (const st of states) {
    a.set(st); const c = def.clips[a.clipName];
    assert(a.clipName === st && c.row != null, st + ' has no sprite clip');
    assert(((c.col || 0) + c.frames) <= 10 && c.row < 10, st + ' outside the 10x10 sheet');
  }
});

test('every animation overlay can draw on the very first frame (before any state is set)', () => {
  const noop = () => {}, ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  const e = { x: 0, y: 0, w: 40, h: 40, facing: -1, phase: 2, combat: { chargeRatio: 1 } };
  for (const id in LP.AnimationLibrary.defs) {
    const def = LP.AnimationLibrary.defs[id];
    if (def.overlay) def.overlay(ctx, e, new LP.Animator(id));
  }
});

test('ship tiles: atlas rectangles fit their images and the back wall covers the level', () => {
  for (const key of ['walls', 'floor']) {
    const a = LP.SHIP_TILES[key], buf = fs.readFileSync(path.join(root, a.src)), W = buf.readUInt32BE(16), H = buf.readUInt32BE(20);
    for (const [n, r] of Object.entries(a.pieces)) assert(r.x + r.w <= W && r.y + r.h <= H, key + '.' + n + ' outside atlas');
  }
  const lvl = new LP.Level(LP.LEVELS.prologue), tr = new LP.TileRenderer(lvl), P = LP.SHIP_TILES.walls.pieces;
  for (const d of lvl.data.backdrop.decor) assert(P[d.panel] && P[d.panel].kind === 'themed', 'unknown panel ' + d.panel);
  const generic = tr.backdrop.filter((p) => P[p.name].kind !== 'themed'), bands = new Set(generic.map((p) => p.y));
  for (const y of bands) {
    const row = generic.filter((p) => p.y === y).reduce((m, p) => Math.max(m, p.x + P[p.name].w), 0);
    assert(row >= lvl.pixelW, 'band at y=' + y + ' stops at ' + row);
  }
  assert(!tr.ready, 'no images in node: game must fall back to flat colours');
});

console.log('Prologue level, story & The Warden');
function prologue() {
  LP.SaveSystem.clear();
  const w = new LP.World(LP.LEVELS.prologue, LP.STORY.prologue, {});
  const input = new LP.Input();
  return { w, input, p: w.player };
}
function finishDialogue(w, input) {
  for (let i = 0; i < 400 && w.dialogue.active; i++) { input.press('confirm'); step(w, input, 1); input.release('confirm'); step(w, input, 1); }
}
test('opening scene: cell door opens after the wake-up dialogue', () => {
  const { w, input } = prologue();
  w.begin(); assert(w.dialogue.active, 'no wake dialogue');
  assert(!w.level.doors.cell.open, 'door open too early');
  finishDialogue(w, input);
  assert(w.level.doors.cell.open && w.flags.has('cellOpen'), 'cell door still closed');
});
test('story scripts referenced by the level all exist', () => {
  const sc = LP.STORY.prologue.scripts, lvl = LP.LEVELS.prologue;
  const ids = [...lvl.triggers.map((t) => t.script), ...lvl.spawns.filter((s) => s.script).map((s) => s.script),
    'wake', 'warden_intro', 'warden_defeated', 'blade', 'ending'];
  const missing = ids.filter((i) => !sc[i]); assert(!missing.length, 'missing ' + missing);
});
test('conduit cannot be cut without the Energy Blade', () => {
  const { w } = prologue();
  assert(!w.conduit.takeHit(2, { blade: false }), 'cuffs cut it');
  for (let i = 0; i < 3; i++) w.conduit.takeHit(2, { blade: true });
  assert(w.level.doors.conduit.open, 'blade did not cut it');
});
test('Warden: fight locks arena, telegraphs every attack, phases, drops the Energy Blade', () => {
  const { w, input, p } = prologue(); w.flags.add('trig:drones'); w.flags.add('trig:breach'); w.flags.add('trig:hold');
  p.placeAt(100 * T, 20 * T); step(w, input, 2);
  assert(w.fight && !w.level.doors.arenaL.open && !w.level.doors.arenaR.open, 'arena not locked');
  finishDialogue(w, input);
  const b = w.boss; assert(b.fsm.name === 'roar', 'boss state ' + b.fsm.name);
  assert(!b.takeHit(1), 'should be invulnerable while roaring');
  const seq = []; b.fsm.onChange = (n) => seq.push(n);
  p.health.invulnTime = 999; p.health.invuln = 999;
  step(w, input, 60 * 25, () => { p.health.invuln = 999; });
  const needs = { charge: 'charge_tele', leap: 'slam_tele', volley: 'volley_tele' };
  seq.forEach((s, i) => { if (needs[s]) assert(seq[i - 1] === needs[s], `${s} came after ${seq[i - 1]}`); });
  assert(seq.includes('charge') && seq.includes('leap'), 'attacks used: ' + [...new Set(seq)]);
  while (b.health.hp > b.health.max / 2) b.takeHit(1);
  assert(b.phase === 2 && b.fsm.name === 'roar', 'no phase 2');
  step(w, input, 120);
  while (!b.health.dead) b.takeHit(1);
  step(w, input, 60 * 3);
  assert(w.dialogue.active, 'no defeat dialogue'); finishDialogue(w, input);
  // The blade spawns where the Warden fell; if the player is standing there it is picked up at once.
  assert(w.flags.has('bossDefeated') && w.level.doors.arenaR.open && (w.orb || w.abilities.has('energy_blade')), 'no reward / doors closed');
  if (w.orb) { p.x = w.orb.x; p.y = w.orb.y; step(w, input, 1); }
  assert(w.abilities.has('energy_blade'), 'blade not unlocked');
  assert(LP.SaveSystem.load().abilities.includes('energy_blade'), 'blade not saved');
});
test('reaching the escape pod plays the ending and completes the prologue', () => {
  const { w, input, p } = prologue(); let done = false; w.on('complete', () => { done = true; });
  w.level.setDoor('conduit', true);
  p.placeAt(152 * T + 16, 20 * T); step(w, input, 3);
  finishDialogue(w, input);
  assert(done && w.flags.has('complete'), 'not completed');
});

console.log('Custom controls');
function fakeKeyboard(input) {
  const h = {}; input.attach({ addEventListener: (e, f) => { h[e] = f; } });
  return {
    down: (code) => h.keydown({ code, repeat: false, preventDefault() {} }),
    up: (code) => h.keyup({ code, preventDefault() {} }),
  };
}
test('rebinding a key that another action uses swaps them', () => {
  const input = new LP.Input(); input.resetBindings();
  const r = input.bindKey('jump', 0, 'KeyX');                 // KeyX was attack's
  assert(r.swappedWith === 'attack', 'swapped with ' + r.swappedWith);
  assert(input.keysFor('jump')[0] === 'KeyX' && input.keysFor('attack').includes('KeyZ'), JSON.stringify(input.bindings));
  input.resetBindings();
});
test('new keys drive gameplay, old keys stop working', () => {
  const input = new LP.Input(); input.resetBindings();
  input.bindKey('jump', 0, 'KeyQ');
  const kb = fakeKeyboard(input);
  kb.down('KeyZ'); assert(!input.isDown('jump'), 'old key still jumps');
  kb.down('KeyQ'); assert(input.isDown('jump'), 'new key does not jump');
  input.resetBindings();
});
test('controls are saved and survive a reload; new game does not erase them', () => {
  const input = new LP.Input(); input.resetBindings();
  input.bindKey('dash', 1, 'KeyF');
  LP.SaveSystem.clear();
  const again = new LP.Input();
  assert(again.keysFor('dash')[1] === 'KeyF', JSON.stringify(again.keysFor('dash')));
  again.resetBindings();
  assert(new LP.Input().keysFor('dash')[1] === 'ShiftLeft', 'reset not saved');
});
test('an action can never be left with no key', () => {
  const input = new LP.Input(); input.resetBindings();
  const r = input.bindKey('mute', 1, 'KeyE');                  // KeyE is interact's only key
  assert(r.blocked === 'interact' && input.keysFor('interact')[0] === 'KeyE', 'interact lost its key');
  assert(!input.clearKey('interact', 0), 'cleared the last key');
  assert(input.clearKey('jump', 1) && input.keysFor('jump').length === 1, 'could not clear second key');
  input.resetBindings();
});
test('the next key press can be captured for remapping', () => {
  const input = new LP.Input(); input.resetBindings();
  const kb = fakeKeyboard(input); let got = null;
  input.captureNext((c) => { got = c; });
  kb.down('KeyG');
  assert(got === 'KeyG' && !input.isDown('jump'), 'capture failed');
});
test('mouse: left click strikes, holding it charges, other buttons do nothing', () => {
  const input = new LP.Input(); input.resetBindings();
  const h = {}; input.attach({ addEventListener: (e, f) => { h[e] = f; } });
  const ev = (button) => ({ button, preventDefault() {} });
  h.mousedown(ev(0)); assert(input.wasPressed('attack') && input.isDown('attack'), 'left click did not strike');
  h.mouseup(ev(0)); assert(!input.isDown('attack'), 'attack stuck after release');
  input.endFrame(); h.mousedown(ev(2)); h.mousedown(ev(1)); assert(!input.isDown('attack'), 'right/middle click struck');
  // Holding the strike key and the mouse: releasing one keeps the strike held.
  h.keydown({ code: 'KeyX', repeat: false, preventDefault() {} }); h.mousedown(ev(0)); h.mouseup(ev(0));
  assert(input.isDown('attack'), 'mouse release cancelled the held X key');
  h.keyup({ code: 'KeyX', preventDefault() {} }); assert(!input.isDown('attack'), 'attack stuck');
});
test('mouse strike works in the game: click hits a robot dog, hold-and-release overcharges', () => {
  const { w, input, p } = room(); settle(w, input);
  const h = {}; input.attach({ addEventListener: (e, f) => { h[e] = f; } });
  const d = new LP.Drone(p.cx + 40, FLOOR, w); d.facing = 1; w.enemies.push(d);
  h.mousedown({ button: 0, preventDefault() {} }); step(w, input, 1);
  assert(d.health.hp === 2, 'click did not hit: hp ' + d.health.hp);
  h.mouseup({ button: 0, preventDefault() {} }); step(w, input, 30);
  w.abilities.unlock('energy_blade');
  h.mousedown({ button: 0, preventDefault() {} }); step(w, input, 60);
  h.mouseup({ button: 0, preventDefault() {} }); step(w, input, 1);
  assert(p.combat.attack && p.combat.attack.dir === 'charged', 'holding the mouse did not overcharge');
});
test('on-screen hints show the current keys', () => {
  const input = new LP.Input(); input.resetBindings();
  input.bindKey('jump', 0, 'KeyQ');
  assert(input.fill('{jump} to jump') === 'Q / Space to jump', input.fill('{jump} to jump'));
  input.resetBindings();
});

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
