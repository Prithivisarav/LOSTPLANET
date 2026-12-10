// Game: fixed-step loop, screens (title → play → ending), input routing, world rendering.
(function () {
  const { VIEW_W: W, VIEW_H: H, STEP, MAX_STEPS } = LP.CONFIG;

  // Everything shown in the Sprite Gallery. Any boss added to LP.BOSS_ART appears automatically.
  LP.galleryEntries = () => [
    { def: 'player', name: 'Prisoner 071', note: 'You', w: 24, h: 44 },
    ...Object.keys(LP.DOG_ART || {}).map((v) => ({
      def: 'dog_' + v, name: LP.DOG_ART[v].name, note: v === 'hound' ? 'Robot dog · not used yet' : 'Prologue security robot', w: 40, h: 28,
    })),
    { def: 'warden', name: 'The Warden', note: 'Prologue boss · rusted electrified mech', w: 80, h: 84 },
    ...Object.keys(LP.BOSS_ART || {}).map((id) => ({
      def: 'boss_' + id, name: LP.BOSS_ART[id].name, note: 'Chapter boss · coming in a later chapter', w: 40, h: 40,
    })),
  ];

  class Game {
    constructor(canvas) {
      this.canvas = canvas; this.ctx = canvas.getContext('2d');
      this.input = new LP.Input(); this.input.attach(window);
      this.camera = new LP.Camera(W, H);
      this.hud = new LP.HUD();
      this.story = LP.STORY.prologue;
      this.screen = 'title'; this.screenT = 0; this.paused = false; this.debug = false;
      this.menuIndex = 0; this.confirmErase = false; this.ctl = null; this.controlsFrom = 'title';
      this.acc = 0; this.last = 0; this.launchT = -1;
      this.save = LP.SaveSystem.load();
    }

    start() { requestAnimationFrame(this.frame.bind(this)); }

    frame(ts) {
      const dt = Math.min(0.1, (ts - this.last) / 1000 || 0); this.last = ts;
      this.acc += dt; let steps = 0;
      while (this.acc >= STEP && steps < MAX_STEPS) { this.step(STEP); this.acc -= STEP; steps++; }
      if (steps >= MAX_STEPS) this.acc = 0;
      this.render();
      requestAnimationFrame(this.frame.bind(this));
    }

    newWorld(save) {
      const w = this.world = new LP.World(LP.LEVELS.prologue, this.story, { save });
      w.on('shake', (m, d) => this.camera.shake(m, d));
      w.on('toast', (t, s) => this.hud.toast(t, s));
      w.on('bark', (b) => this.hud.showBark(b));
      w.on('bossStart', () => { this.camera.lock = w.arenaLock; });
      w.on('bossEnd', () => { this.camera.lock = null; });
      w.on('respawn', () => { this.camera.lock = null; this.camera.snap(w.player, w.level); });
      w.on('bossPhase', () => w.bark('phase2'));
      w.on('launch', () => { this.launchT = 0; });
      w.on('complete', () => { this.screen = 'ending'; this.screenT = 0; });
      this.tiles = new LP.TileRenderer(w.level);
      this.camera.lock = null; this.camera.snap(w.player, w.level);
      this.hud = new LP.HUD();
      this.hud.showBanner(w.level.name, w.level.subtitle);
      this.launchT = -1;
      w.begin();
    }

    // ---------------- menus ----------------
    // Menus always accept the arrow keys / Enter / Esc as well as the player's own bindings,
    // so remapping can never lock you out of the menus.
    menuMove(inp, count) {
      let d = 0;
      if (inp.rawPressed('ArrowUp') || inp.wasPressed('up')) d = -1;
      if (inp.rawPressed('ArrowDown') || inp.wasPressed('down')) d = 1;
      if (d) { this.menuIndex = (this.menuIndex + d + count) % count; this.confirmErase = false; }
    }
    menuSelect(inp) { return inp.rawPressed('Enter') || inp.anyPressed('jump', 'attack', 'confirm'); }
    menuBack(inp) { return inp.rawPressed('Escape') || inp.wasPressed('pause'); }
    titleItems() { return this.save ? ['Continue', this.confirmErase ? 'Press again to erase save' : 'New game', 'Sprite gallery', 'Controls'] : ['Begin', 'Sprite gallery', 'Controls']; }
    pauseItems() { return ['Resume', 'Controls', 'Sprite gallery', 'Quit to title', this.confirmErase ? 'Press again to erase save' : 'Erase save & restart']; }

    // ---------------- sprite gallery ----------------
    openGallery(from) {
      this.galleryFrom = from; this.screen = 'gallery';
      this.gal = { index: 0, clip: 0, facing: 1, hold: 0, animator: null };
      this.galleryPick(0, 0);
    }
    closeGallery() {
      this.screen = this.galleryFrom === 'pause' ? 'play' : 'title';
      const items = this.galleryFrom === 'pause' ? this.pauseItems() : this.titleItems();
      this.menuIndex = items.indexOf('Sprite gallery');
    }
    galleryPick(index, clip) {
      const list = LP.galleryEntries(), g = this.gal;
      g.index = (index + list.length) % list.length;
      const clips = Object.keys(LP.AnimationLibrary.get(list[g.index].def).clips);
      g.clip = (clip + clips.length) % clips.length;
      g.animator = new LP.Animator(list[g.index].def);
      g.animator.set(clips[g.clip]); g.hold = 0;
    }
    stepGallery(inp, dt) {
      const g = this.gal;
      if (inp.rawPressed('Escape') || inp.wasPressed('pause')) return this.closeGallery();
      if (inp.rawPressed('ArrowRight') || inp.wasPressed('right')) this.galleryPick(g.index + 1, 0);
      else if (inp.rawPressed('ArrowLeft') || inp.wasPressed('left')) this.galleryPick(g.index - 1, 0);
      else if (inp.rawPressed('ArrowDown') || inp.wasPressed('down')) this.galleryPick(g.index, g.clip + 1);
      else if (inp.rawPressed('ArrowUp') || inp.wasPressed('up')) this.galleryPick(g.index, g.clip - 1);
      if (this.menuSelect(inp)) g.facing *= -1;
      g.animator.update(dt);
      // Replay one-shot animations after a short pause so they can be watched again.
      if (g.animator.finished && (g.hold += dt) > 0.7) { const s = g.animator.state; g.animator.state = null; g.animator.set(s); g.hold = 0; }
    }
    goTitle(skipCrawl) {
      this.screen = 'title'; this.screenT = skipCrawl ? 999 : 0; this.paused = false;
      this.menuIndex = 0; this.confirmErase = false; this.save = LP.SaveSystem.load();
    }
    openControls(from) {
      this.controlsFrom = from; this.screen = 'controls';
      this.ctl = { row: 0, slot: 0, waiting: false, msg: '' };
    }
    closeControls() {
      this.screen = this.controlsFrom === 'pause' ? 'play' : 'title';
      this.menuIndex = this.controlsFrom === 'pause' ? 1 : this.titleItems().length - 1;
    }

    stepControls(inp) {
      const c = this.ctl, acts = LP.Input.REBINDABLE, rows = acts.length + 2;
      if (c.waiting) return;
      if (inp.rawPressed('ArrowUp') || inp.wasPressed('up')) c.row = (c.row - 1 + rows) % rows;
      if (inp.rawPressed('ArrowDown') || inp.wasPressed('down')) c.row = (c.row + 1) % rows;
      if (inp.rawPressed('ArrowLeft') || inp.wasPressed('left')) c.slot = 0;
      if (inp.rawPressed('ArrowRight') || inp.wasPressed('right')) c.slot = 1;
      if (inp.rawPressed('Escape')) return this.closeControls();
      const nameOf = (a) => (acts.find((x) => x[0] === a) || [a, a])[1];
      if (c.row < acts.length && (inp.rawPressed('Backspace') || inp.rawPressed('Delete'))) {
        c.msg = inp.clearKey(acts[c.row][0], c.slot) ? 'Key cleared.' : 'Every action needs at least one key.';
      }
      if (!this.menuSelect(inp)) return;
      if (c.row === acts.length) { inp.resetBindings(); c.msg = 'All controls reset to default.'; return; }
      if (c.row === acts.length + 1) return this.closeControls();
      const [action, label] = acts[c.row];
      c.waiting = true; c.msg = '';
      inp.captureNext((code) => {
        c.waiting = false;
        if (code === 'Escape') { c.msg = 'Cancelled.'; return; }
        const r = inp.bindKey(action, c.slot, code), key = LP.Input.keyName(code);
        if (r.blocked) c.msg = `${key} is the only key for "${nameOf(r.blocked)}". Give that action another key first.`;
        else if (r.swappedWith) c.msg = `${label} is now ${key}. "${nameOf(r.swappedWith)}" took the old key.`;
        else c.msg = `${label} is now ${key}.`;
      });
    }

    step(dt) {
      const inp = this.input;
      this.screenT += dt;
      if (this.screen !== 'controls' && inp.wasPressed('mute')) { LP.Audio.toggleMute(); inp.consume('mute'); }
      if (inp.anyPressed('jump', 'attack', 'confirm', 'dash') || inp.rawPressed('Enter')) LP.Audio.unlock();

      if (this.screen === 'controls') { this.stepControls(inp); return inp.endFrame(); }
      if (this.screen === 'gallery') { this.stepGallery(inp, dt); return inp.endFrame(); }

      if (this.screen === 'title') {
        const crawlDone = this.screenT >= this.story.intro.length * 2.2 || this.save;
        if (!crawlDone) { if (this.menuSelect(inp)) this.screenT = 999; return inp.endFrame(); }   // skip the crawl
        const items = this.titleItems();
        this.menuIndex = Math.min(this.menuIndex, items.length - 1);
        this.menuMove(inp, items.length);
        if (this.menuSelect(inp)) {
          const item = items[this.menuIndex];
          if (item === 'Continue' || item === 'Begin') { this.screen = 'play'; this.screenT = 0; this.paused = false; this.newWorld(this.save); }
          else if (item === 'Controls') this.openControls('title');
          else if (item === 'Sprite gallery') this.openGallery('title');
          else if (this.confirmErase) { LP.SaveSystem.clear(); this.goTitle(false); }
          else this.confirmErase = true;
        }
        return inp.endFrame();
      }
      if (this.screen === 'ending') {
        if (this.screenT > 2 && this.menuSelect(inp)) this.goTitle(false);
        return inp.endFrame();
      }

      if (this.paused) {
        const items = this.pauseItems();
        this.menuMove(inp, items.length);
        if (this.menuBack(inp)) this.paused = false;
        else if (this.menuSelect(inp)) {
          const item = items[this.menuIndex];
          if (item === 'Resume') this.paused = false;
          else if (item === 'Controls') this.openControls('pause');
          else if (item === 'Sprite gallery') this.openGallery('pause');
          else if (item === 'Quit to title') this.goTitle(true);
          else if (this.confirmErase) { LP.SaveSystem.clear(); this.goTitle(false); }
          else this.confirmErase = true;
        }
        return inp.endFrame();
      }
      if (inp.wasPressed('pause')) { this.paused = true; this.menuIndex = 0; this.confirmErase = false; return inp.endFrame(); }
      if (inp.wasPressed('debug')) { this.debug = !this.debug; inp.consume('debug'); }
      const advanced = this.world.update(dt, inp);
      this.camera.follow(this.world.player, dt, this.world.level);
      this.hud.update(dt);
      if (this.launchT >= 0) this.launchT += dt;
      if (advanced) inp.endFrame();
    }

    // ---------------- rendering ----------------
    render() {
      const ctx = this.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (this.screen === 'title') return this.drawTitle(ctx);
      if (this.screen === 'ending') return this.drawEnding(ctx);
      if (this.screen === 'controls') return this.drawControls(ctx);
      if (this.screen === 'gallery') return this.drawGallery(ctx);

      const w = this.world, lvl = w.level, cam = this.camera;
      this.drawBackground(ctx, cam);
      ctx.save(); cam.apply(ctx);
      if (this.tiles) this.tiles.drawBackdrop(ctx, cam);
      this.drawTiles(ctx, lvl, cam);
      this.drawProps(ctx, w);
      for (const e of w.enemies) if (!e.gone) e.animator.draw(ctx, e);
      if (w.boss) w.boss.animator.draw(ctx, w.boss);
      if (this.launchT < 0) w.player.animator.draw(ctx, w.player);
      LP.Effects.drawStrike(ctx, w.player.combat);
      for (const p of w.projectiles) p.draw(ctx);
      w.fx.draw(ctx);
      if (this.debug) this.drawDebug(ctx, w);
      ctx.restore();
      if (this.launchT >= 0) { ctx.fillStyle = `rgba(255,255,255,${Math.max(0, 1 - this.launchT)})`; ctx.fillRect(0, 0, W, H); }
      this.hud.draw(ctx, w);
      if (this.paused) this.drawPause(ctx);
    }

    drawBackground(ctx, cam) {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#05070d'); g.addColorStop(1, '#121826');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 90; i++) {   // star field (seen through the hull breach)
        const x = ((i * 173.3 - cam.x * 0.05) % W + W) % W, y = (i * 97.7) % H;
        ctx.fillStyle = i % 7 === 0 ? '#9fb3c8' : '#3b4a60'; ctx.fillRect(x, y, 2, 2);
      }
      ctx.fillStyle = '#0c111b';   // distant ship structure
      for (let i = 0; i < 12; i++) {
        const x = ((i * 260 - cam.x * 0.3) % (W + 300) + W + 300) % (W + 300) - 150;
        ctx.fillRect(x, 120 + (i % 3) * 60 - cam.y * 0.2, 90, 600);
      }
    }

    drawTiles(ctx, lvl, cam) {
      const T = lvl.tile, th = lvl.theme, useArt = !!(this.tiles && this.tiles.ready);
      const x0 = Math.max(0, Math.floor(cam.x / T) - 1), x1 = Math.min(lvl.w - 1, Math.floor((cam.x + W) / T) + 1);
      const y0 = Math.max(0, Math.floor(cam.y / T) - 1), y1 = Math.min(lvl.h - 1, Math.floor((cam.y + H) / T) + 1);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        const c = lvl.get(tx, ty), px = tx * T, py = ty * T;
        if (useArt && this.tiles.drawTile(ctx, tx, ty, c)) continue;   // textured tiles
        if (c === '#' || c === 'S') {
          ctx.fillStyle = c === 'S' ? th.smooth : th.tile; ctx.fillRect(px, py, T, T);
          ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(px, py + T - 2, T, 2); ctx.fillRect(px + T - 2, py, 2, T);
          if ((tx * 7 + ty * 13) % 9 === 0) { ctx.fillStyle = '#1b2130'; ctx.fillRect(px + 6, py + 6, 3, 3); }  // rivets
          if (lvl.get(tx, ty - 1) !== '#' && lvl.get(tx, ty - 1) !== 'S') { ctx.fillStyle = th.edge; ctx.fillRect(px, py, T, 3); }
        } else if (c === '=') {
          ctx.fillStyle = th.edge; ctx.fillRect(px, py, T, 6);
          ctx.fillStyle = '#1b2130'; ctx.fillRect(px + 4, py + 6, 3, 8); ctx.fillRect(px + T - 7, py + 6, 3, 8);
        } else if (c === '^') {
          const fl = Math.random();
          ctx.strokeStyle = fl < 0.5 ? '#7ef0ff' : '#ffffff'; ctx.lineWidth = 2; ctx.beginPath();
          ctx.moveTo(px, py + T - 6);
          for (let k = 1; k <= 4; k++) ctx.lineTo(px + k * T / 4, py + T - 6 - Math.random() * 14);
          ctx.stroke();
          ctx.fillStyle = '#20242e'; ctx.fillRect(px, py + T - 6, T, 6);
        }
      }
      for (const id in lvl.doors) this.drawDoor(ctx, lvl.doors[id]);
      ctx.font = '13px monospace'; ctx.fillStyle = 'rgba(201,211,224,0.55)';
      for (const h of lvl.hints) ctx.fillText(this.input.fill(h.text), h.x * T, h.y * T);
    }

    drawDoor(ctx, d) {
      const r = d.rect;
      if (d.open) { if (d.type !== 'conduit') { ctx.fillStyle = 'rgba(93,107,128,0.25)'; ctx.fillRect(r.x, r.y, r.w, 6); } return; }
      if (d.type === 'conduit') {
        ctx.fillStyle = '#3a2a22'; ctx.fillRect(r.x, r.y, r.w, r.h);
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 150);
        ctx.fillStyle = `rgba(255,138,61,${0.5 + 0.5 * pulse})`;
        for (let y = r.y + 8; y < r.y + r.h; y += 22) ctx.fillRect(r.x + 6, y, r.w - 12, 8);
        ctx.fillStyle = '#ffd36b'; ctx.fillRect(r.x + r.w / 2 - 2, r.y, 4, r.h * (d.hp / d.maxHp));
      } else if (d.type === 'gate') {
        ctx.fillStyle = '#3a1e1e'; ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.fillStyle = '#ff5a3a'; for (let x = r.x + 4; x < r.x + r.w; x += 10) ctx.fillRect(x, r.y, 4, r.h);
      } else {
        ctx.fillStyle = '#4b5263'; ctx.fillRect(r.x + 4, r.y, r.w - 8, r.h);
        ctx.fillStyle = '#ff5a3a'; ctx.fillRect(r.x + r.w / 2 - 3, r.y + r.h / 2 - 3, 6, 6);
      }
    }

    drawProps(ctx, w) {
      const t = w.time;
      for (const c of w.checkpoints) {
        ctx.fillStyle = '#2a3140'; ctx.fillRect(c.x, c.y + 8, c.w, c.h - 8);
        ctx.fillStyle = c.lit ? '#7dffb0' : '#41604f'; ctx.fillRect(c.x + 8, c.y + 16, 12, 12);
        ctx.fillRect(c.x + 11, c.y + 13, 6, 18);
        if (c.lit) { ctx.fillStyle = 'rgba(125,255,176,0.15)'; ctx.beginPath(); ctx.arc(c.x + c.w / 2, c.y + 22, 30, 0, Math.PI * 2); ctx.fill(); }
      }
      for (const tm of w.terminals) {
        if (tm.id === 'crate') {
          ctx.fillStyle = '#3c3530'; ctx.fillRect(tm.x - 14, tm.y - 8, tm.w + 28, tm.h + 8);
          ctx.strokeStyle = `rgba(190,120,255,${0.5 + 0.5 * Math.sin(t * 3)})`; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(tm.x + tm.w / 2, tm.y + 14, 9, 0, Math.PI * 2); ctx.moveTo(tm.x + tm.w / 2, tm.y + 2); ctx.lineTo(tm.x + tm.w / 2, tm.y + 26); ctx.stroke();
        } else {
          ctx.fillStyle = '#2a3140'; ctx.fillRect(tm.x, tm.y + 10, tm.w, tm.h - 10);
          ctx.fillStyle = Math.floor(t * 2) % 2 ? '#7ef0ff' : '#3aa0b8'; ctx.fillRect(tm.x + 4, tm.y + 14, tm.w - 8, 12);
        }
      }
      if (w.pod) {
        const p = w.pod;
        ctx.fillStyle = '#3c4658'; ctx.beginPath(); ctx.roundRect(p.x, p.y, p.w, p.h, 28); ctx.fill();
        ctx.fillStyle = '#7ef0ff'; ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + 28, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f3e7d8'; ctx.font = '11px monospace'; ctx.fillText('ESCAPE POD 3', p.x - 8, p.y - 8);
      }
      if (w.orb) {
        const o = w.orb, bob = Math.sin(t * 3) * 5;
        ctx.fillStyle = 'rgba(40,224,255,0.25)'; ctx.beginPath(); ctx.arc(o.x + 16, o.y + 16 + bob, 26, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7ef0ff'; ctx.fillRect(o.x + 2, o.y + 14 + bob, 28, 4);
        ctx.fillStyle = '#20242e'; ctx.fillRect(o.x - 4, o.y + 12 + bob, 8, 8);
      }
      const n = w.nearby;
      if (n && !w.dialogue.active && !w.player.dead) {
        ctx.fillStyle = '#f3e7d8'; ctx.font = '12px monospace'; ctx.textAlign = 'center';
        const k = (a) => LP.Input.keyName(this.input.keysFor(a)[0]);
        ctx.fillText(`${k('up')} / ${k('interact')}  ` + (n.kind === 'checkpoint' ? 'REST' : n.label), n.x + n.w / 2, n.y - 12);
        ctx.textAlign = 'left';
      }
    }

    drawDebug(ctx, w) {
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#0f0'; ctx.strokeRect(w.player.x, w.player.y, w.player.w, w.player.h);
      if (w.player.combat.attack) { const hb = w.player.combat.hitbox(); ctx.strokeStyle = '#f00'; ctx.strokeRect(hb.x, hb.y, hb.w, hb.h); }
      ctx.strokeStyle = '#ff0';
      for (const t of w.hittables()) { const b = t.hurtbox(); ctx.strokeRect(b.x, b.y, b.w, b.h); }
      ctx.fillStyle = '#ff0'; ctx.font = '10px monospace';
      ctx.fillText(w.player.animState(), w.player.x, w.player.y - 6);
      if (w.boss) ctx.fillText(w.boss.fsm.name, w.boss.x, w.boss.y - 30);
    }

    drawMenu(ctx, items, y) {
      ctx.textAlign = 'center'; ctx.font = '18px monospace';
      items.forEach((it, i) => {
        const sel = i === this.menuIndex;
        ctx.fillStyle = sel ? (it.startsWith('Press again') ? '#ff6b6b' : '#7ef0ff') : '#8a97ab';
        ctx.fillText(sel ? `▶  ${it}  ◀` : it, W / 2, y + i * 34);
      });
      ctx.textAlign = 'left';
    }

    drawPause(ctx) {
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.fillStyle = '#f3e7d8'; ctx.font = 'bold 28px monospace'; ctx.fillText('PAUSED', W / 2, 150);
      this.drawMenu(ctx, this.pauseItems(), 220);
      ctx.textAlign = 'center'; ctx.font = '13px monospace'; ctx.fillStyle = '#8a97ab';
      ctx.fillText('↑ ↓ choose   ·   Enter select   ·   Esc resume', W / 2, H - 40);
      ctx.textAlign = 'left';
    }

    drawControls(ctx) {
      const c = this.ctl, inp = this.input, acts = LP.Input.REBINDABLE;
      ctx.fillStyle = '#070a12'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.fillStyle = '#f3e7d8'; ctx.font = 'bold 26px monospace'; ctx.fillText('CONTROLS', W / 2, 46);
      const x0 = 190, colW = 170, y0 = 84, rowH = 31;
      ctx.font = '12px monospace'; ctx.fillStyle = '#8a97ab';
      ctx.fillText('KEY 1', x0 + 300 + colW / 2, y0 - 6); ctx.fillText('KEY 2', x0 + 300 + colW + 20 + colW / 2, y0 - 6);
      acts.forEach(([action, label], i) => {
        const y = y0 + i * rowH, selRow = c.row === i;
        if (selRow) { ctx.fillStyle = 'rgba(126,240,255,0.08)'; ctx.fillRect(x0 - 20, y, 620, rowH - 4); }
        ctx.textAlign = 'left'; ctx.font = '16px monospace'; ctx.fillStyle = selRow ? '#f3e7d8' : '#c9d3e0';
        ctx.fillText(label, x0, y + 19);
        if (action === 'attack') { ctx.fillStyle = '#8a97ab'; ctx.font = '13px monospace'; ctx.fillText('+ L-click', x0 + 300 + 2 * (colW + 20) - 6, y + 19); ctx.font = '16px monospace'; }
        for (let s = 0; s < LP.Input.SLOTS; s++) {
          const bx = x0 + 300 + s * (colW + 20), active = selRow && c.slot === s;
          ctx.strokeStyle = active ? '#7ef0ff' : '#2f3a4c'; ctx.lineWidth = active ? 2 : 1;
          ctx.strokeRect(bx, y + 2, colW, rowH - 8);
          ctx.textAlign = 'center'; ctx.fillStyle = active && c.waiting ? '#ffd36b' : '#e6edf5';
          ctx.fillText(active && c.waiting ? 'press a key…' : LP.Input.keyName(inp.keysFor(action)[s]), bx + colW / 2, y + 19);
        }
      });
      ['Reset all to default', 'Back'].forEach((t, k) => {
        const i = acts.length + k, y = y0 + i * rowH + 8;
        ctx.textAlign = 'center'; ctx.font = '16px monospace';
        ctx.fillStyle = c.row === i ? '#7ef0ff' : '#8a97ab';
        ctx.fillText(c.row === i ? `▶  ${t}  ◀` : t, W / 2, y + 19);
      });
      ctx.textAlign = 'center'; ctx.font = '13px monospace';
      ctx.fillStyle = '#ffd36b'; ctx.fillText(c.waiting ? 'Press the new key now. Esc cancels.' : c.msg, W / 2, H - 46);
      ctx.fillStyle = '#8a97ab';
      ctx.fillText('↑ ↓ choose action   ·   ← → choose key slot   ·   Enter change   ·   Backspace clear   ·   Esc back', W / 2, H - 20);
      ctx.textAlign = 'left';
    }

    drawGallery(ctx) {
      const g = this.gal, list = LP.galleryEntries(), entry = list[g.index];
      const def = LP.AnimationLibrary.get(entry.def), clips = Object.keys(def.clips), a = g.animator;
      ctx.fillStyle = '#070a12'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f3e7d8'; ctx.font = 'bold 26px monospace'; ctx.fillText('SPRITE GALLERY', W / 2, 42);
      ctx.fillStyle = '#7ef0ff'; ctx.font = 'bold 20px monospace'; ctx.fillText(`◀  ${entry.name}  ▶`, W / 2, 80);
      ctx.fillStyle = '#8a97ab'; ctx.font = '13px monospace'; ctx.fillText(`${entry.note}   ·   ${g.index + 1} / ${list.length}`, W / 2, 102);

      // stage
      const sx = 40, sy = 120, sw = 640, sh = 340, floorY = sy + sh - 30;
      ctx.fillStyle = '#0e1420'; ctx.fillRect(sx, sy, sw, sh);
      ctx.strokeStyle = '#2f3a4c'; ctx.strokeRect(sx, sy, sw, sh);
      ctx.fillStyle = '#2a3140'; ctx.fillRect(sx, floorY, sw, 2);
      const img = def._image, hasArt = !!(img && img.complete && img.naturalWidth && def.clips[a.clipName].row != null);
      const vw = hasArt ? def.frameWidth * (def.scale || 1) : entry.w * 2, vh = hasArt ? def.frameHeight * (def.scale || 1) : entry.h * 1.6;
      let s = Math.min((sw - 40) / vw, (sh - 60) / vh, 5);
      if (s >= 1) s = Math.floor(s);
      const e = {
        x: -entry.w / 2, y: -entry.h, w: entry.w, h: entry.h, facing: g.facing, flash: 0, phase: 1, renderAlpha: 1,
        hurtTimer: a.clipName === 'hurt' ? 1 : 0, abilities: new LP.Abilities(['energy_blade']),
        combat: { chargeRatio: a.clipName === 'attack_charged' ? 1 : 0 },
      };
      ctx.save();
      ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip();
      ctx.translate(sx + sw / 2, floorY); ctx.scale(s, s);
      ctx.imageSmoothingEnabled = false;
      a.draw(ctx, e);
      ctx.restore();
      ctx.fillStyle = '#8a97ab'; ctx.font = '12px monospace'; ctx.textAlign = 'left';
      ctx.fillText(hasArt ? `sprite sheet · ${def.frameWidth}×${def.frameHeight} px frames · shown ×${+s.toFixed(2)}` : 'placeholder art (drawn in code)', sx + 10, sy + sh - 10);

      // animation list
      const lx = 710, ly = 128;
      ctx.fillStyle = '#8a97ab'; ctx.font = '12px monospace'; ctx.fillText('ANIMATIONS', lx, ly);
      clips.forEach((c, i) => {
        const sel = i === g.clip, clip = def.clips[c];
        ctx.fillStyle = sel ? '#7ef0ff' : '#c9d3e0'; ctx.font = (sel ? 'bold ' : '') + '14px monospace';
        ctx.fillText((sel ? '▶ ' : '  ') + c.replace(/_/g, ' '), lx, ly + 24 + i * 20);
        if (sel) { ctx.fillStyle = '#8a97ab'; ctx.font = '12px monospace'; ctx.fillText(`${a.frame + 1}/${clip.frames || 1}`, lx + 190, ly + 24 + i * 20); }
      });

      ctx.textAlign = 'center'; ctx.fillStyle = '#8a97ab'; ctx.font = '13px monospace';
      ctx.fillText('← → character   ·   ↑ ↓ animation   ·   Enter flip   ·   Esc back', W / 2, H - 22);
      ctx.textAlign = 'left';
    }

    drawTitle(ctx) {
      ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 120; i++) { ctx.fillStyle = i % 9 === 0 ? '#9fb3c8' : '#2b3648'; ctx.fillRect((i * 173.3 + this.screenT * (i % 3 + 1) * 4) % W, (i * 97.7) % H, 2, 2); }
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f3e7d8'; ctx.font = 'bold 46px monospace'; ctx.fillText('THE LOST PLANET', W / 2, 90);
      ctx.fillStyle = '#ff8a3d'; ctx.font = '16px monospace'; ctx.fillText('PROLOGUE — PRISONER 071', W / 2, 120);
      const intro = this.story.intro, shown = Math.min(intro.length, Math.floor(this.screenT / 2.2) + 1);
      ctx.font = '15px monospace';
      let y = 165;
      for (let i = 0; i < shown; i++) {
        ctx.fillStyle = `rgba(201,211,224,${Math.min(1, this.screenT / 2.2 - i + 0.5)})`;
        for (const l of LP.wrapText(ctx, intro[i], 820)) { ctx.fillText(l, W / 2, y); y += 21; }
        y += 5;
      }
      const ready = shown >= intro.length || this.save;
      if (ready) {
        const items = this.titleItems();
        const boxH = items.length * 34 + 20, top = H - 12 - boxH;
        ctx.fillStyle = 'rgba(5,7,13,0.85)'; ctx.fillRect(W / 2 - 200, top, 400, boxH);
        this.drawMenu(ctx, items, top + 32);
      } else if (Math.floor(this.screenT * 2) % 2 === 0) {
        ctx.fillStyle = '#7ef0ff'; ctx.font = '15px monospace'; ctx.fillText('Enter to skip', W / 2, H - 30);
      }
      ctx.textAlign = 'left';
    }

    drawEnding(ctx) {
      const e = this.story.endCard;
      ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 120; i++) { ctx.fillStyle = '#2b3648'; ctx.fillRect(((i * 173.3 - this.screenT * 30 * (i % 3 + 1)) % W + W) % W, (i * 97.7) % H, 2, 2); }
      const px = W / 2 + Math.sin(this.screenT) * 6;
      ctx.fillStyle = '#3c4658'; ctx.beginPath(); ctx.roundRect(px - 16, 150, 32, 42, 14); ctx.fill();
      ctx.fillStyle = '#ff8a3d'; ctx.fillRect(px - 6, 192, 12, 8 + Math.random() * 8);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f3e7d8'; ctx.font = 'bold 36px monospace'; ctx.fillText(e.title, W / 2, 270);
      ctx.font = '16px monospace'; ctx.fillStyle = '#c9d3e0';
      e.lines.forEach((l, i) => { ctx.globalAlpha = Math.min(1, Math.max(0, this.screenT - 1 - i)); ctx.fillText(l, W / 2, 320 + i * 30); });
      ctx.globalAlpha = 1;
      if (this.screenT > 2) { ctx.fillStyle = '#7ef0ff'; ctx.font = '14px monospace'; ctx.fillText('Enter / Z — back to title', W / 2, H - 30); }
      ctx.textAlign = 'left';
    }
  }
  LP.Game = Game;
})();
