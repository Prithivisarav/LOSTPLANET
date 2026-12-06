// Game: fixed-step loop, screens (title → play → ending), input routing, world rendering.
(function () {
  const { VIEW_W: W, VIEW_H: H, STEP, MAX_STEPS } = LP.CONFIG;

  class Game {
    constructor(canvas) {
      this.canvas = canvas; this.ctx = canvas.getContext('2d');
      this.input = new LP.Input(); this.input.attach(window);
      this.camera = new LP.Camera(W, H);
      this.hud = new LP.HUD();
      this.story = LP.STORY.prologue;
      this.screen = 'title'; this.screenT = 0; this.paused = false; this.debug = false;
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
      this.camera.lock = null; this.camera.snap(w.player, w.level);
      this.hud = new LP.HUD();
      this.hud.showBanner(w.level.name, w.level.subtitle);
      this.launchT = -1;
      w.begin();
    }

    step(dt) {
      const inp = this.input;
      this.screenT += dt;
      if (inp.wasPressed('mute')) { LP.Audio.toggleMute(); inp.consume('mute'); }
      if (inp.anyPressed('jump', 'attack', 'confirm', 'dash')) LP.Audio.unlock();

      if (this.screen === 'title') {
        const n = this.story.intro.length, shown = Math.floor(this.screenT / 2.2) + 1;
        if (inp.wasPressed('newgame')) { LP.SaveSystem.clear(); this.save = null; }
        if (inp.anyPressed('confirm', 'jump', 'attack')) {
          if (shown < n && !this.save) this.screenT = n * 2.2;   // skip the crawl
          else { this.screen = 'play'; this.screenT = 0; this.newWorld(this.save); }
        }
        return inp.endFrame();
      }
      if (this.screen === 'ending') {
        if (this.screenT > 2 && inp.anyPressed('confirm', 'jump', 'attack')) {
          this.screen = 'title'; this.screenT = 0; this.save = LP.SaveSystem.load();
        }
        return inp.endFrame();
      }

      if (inp.wasPressed('pause')) { this.paused = !this.paused; inp.consume('pause'); }
      if (inp.wasPressed('debug')) { this.debug = !this.debug; inp.consume('debug'); }
      if (this.paused) {
        if (inp.wasPressed('newgame')) { LP.SaveSystem.clear(); this.save = null; this.paused = false; this.screen = 'title'; this.screenT = 0; }
        return inp.endFrame();
      }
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

      const w = this.world, lvl = w.level, cam = this.camera;
      this.drawBackground(ctx, cam);
      ctx.save(); cam.apply(ctx);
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
      const T = lvl.tile, th = lvl.theme;
      const x0 = Math.max(0, Math.floor(cam.x / T) - 1), x1 = Math.min(lvl.w - 1, Math.floor((cam.x + W) / T) + 1);
      const y0 = Math.max(0, Math.floor(cam.y / T) - 1), y1 = Math.min(lvl.h - 1, Math.floor((cam.y + H) / T) + 1);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        const c = lvl.get(tx, ty), px = tx * T, py = ty * T;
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
      for (const h of lvl.hints) ctx.fillText(h.text, h.x * T, h.y * T);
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
        ctx.fillText(n.kind === 'checkpoint' ? '▲ / E  REST' : '▲ / E  ' + n.label, n.x + n.w / 2, n.y - 12);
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

    drawPause(ctx) {
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.fillStyle = '#f3e7d8'; ctx.font = 'bold 28px monospace'; ctx.fillText('PAUSED', W / 2, 120);
      ctx.font = '15px monospace'; ctx.fillStyle = '#c9d3e0';
      ['← → / A D ........ move', 'Z / Space ........ jump (hold for height)', 'X / J ............ strike (↑/↓ to aim, ↓ in air to bounce)',
        'hold X ........... overcharge (needs Energy Blade)', 'C / Shift ........ dash', '↑ / E ............ rest / read / talk',
        'M mute   ` debug boxes', '', 'Esc / P resume      N erase save + back to title']
        .forEach((l, i) => ctx.fillText(l, W / 2, 180 + i * 28));
      ctx.textAlign = 'left';
    }

    drawTitle(ctx) {
      ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 120; i++) { ctx.fillStyle = i % 9 === 0 ? '#9fb3c8' : '#2b3648'; ctx.fillRect((i * 173.3 + this.screenT * (i % 3 + 1) * 4) % W, (i * 97.7) % H, 2, 2); }
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f3e7d8'; ctx.font = 'bold 46px monospace'; ctx.fillText('THE LOST PLANET', W / 2, 90);
      ctx.fillStyle = '#ff8a3d'; ctx.font = '16px monospace'; ctx.fillText('PROLOGUE — PRISONER 071', W / 2, 120);
      const intro = this.story.intro, shown = Math.min(intro.length, Math.floor(this.screenT / 2.2) + 1);
      ctx.font = '16px monospace';
      let y = 180;
      for (let i = 0; i < shown; i++) {
        ctx.fillStyle = `rgba(201,211,224,${Math.min(1, this.screenT / 2.2 - i + 0.5)})`;
        for (const l of LP.wrapText(ctx, intro[i], 760)) { ctx.fillText(l, W / 2, y); y += 24; }
        y += 6;
      }
      if (Math.floor(this.screenT * 2) % 2 === 0) {
        ctx.fillStyle = '#7ef0ff'; ctx.font = '15px monospace';
        const ready = shown >= intro.length || this.save;
        ctx.fillText(this.save ? 'Enter / Z — continue        N — new game' : ready ? 'Press Enter / Z to begin' : 'Enter / Z to skip', W / 2, H - 30);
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
