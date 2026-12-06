// World: runs the simulation for one level — entities, triggers, story, checkpoints, saving.
// It never draws. View-side systems listen to its events:
//   'shake'(mag, dur) 'bark'({who,text}) 'toast'(title, sub) 'bossStart'(boss) 'bossEnd'()
//   'respawn'() 'launch'() 'complete'()
(function () {
  const { overlaps } = LP.Collision;

  class World extends LP.Emitter {
    constructor(levelData, story, opts = {}) {
      super();
      const save = opts.save || null;
      this.level = new LP.Level(levelData);
      this.story = story;
      const lvl = this.level, T = lvl.tile;
      this.fx = new LP.Effects();
      this.dialogue = new LP.Dialogue();
      this.projectiles = []; this.hitStopT = 0; this.time = 0; this.respawnT = 0; this.hazardT = 0;
      this.fight = false; this.orb = null; this.complete = false; this.nearby = null;

      this.flags = new Set(save ? save.flags : []);
      this.abilities = new LP.Abilities(save ? save.abilities : (opts.abilities || LP.START_ABILITIES));
      if (this.flags.has('cellOpen')) lvl.setDoor('cell', true);
      if (this.flags.has('conduitCut')) lvl.setDoor('conduit', true);

      const box = (s, w, h) => { const f = lvl.footOf(s); return { x: f.x - w / 2, y: f.y - h, w, h, foot: f }; };
      this.checkpoints = lvl.spawnsOf('checkpoint').map((s) => Object.assign(box(s, 28, 48), { id: s.id, label: s.label, kind: 'checkpoint' }));
      this.terminals = lvl.spawnsOf('terminal').map((s) => Object.assign(box(s, 30, 40), { id: s.id, label: s.label, script: s.script, kind: 'terminal' }));
      const pod = lvl.spawnsOf('pod')[0];
      this.pod = pod ? box(pod, 64, 80) : null;

      this.activeCheckpoint = save ? this.checkpoints.find((c) => c.id === save.checkpoint) || null : null;
      if (this.activeCheckpoint) this.activeCheckpoint.lit = true;
      this.startPos = lvl.footOf(lvl.spawnsOf('player')[0]);
      const start = this.respawnPoint();
      this.player = new LP.Player(start.x, start.y, this.abilities);

      this.enemies = lvl.spawnsOf('drone').map((s) => { const f = lvl.footOf(s); return new LP.Drone(f.x, f.y, this, s.variant); });
      const bs = lvl.spawnsOf('boss')[0];
      this.boss = bs && !this.flags.has('bossDefeated') ? new LP.Warden(lvl.footOf(bs).x, lvl.footOf(bs).y, this) : null;
      if (this.flags.has('bossDefeated') && !this.abilities.has('energy_blade')) this.spawnOrb(lvl.footOf(bs).x, lvl.footOf(bs).y);

      const a = lvl.arena;
      if (a) {
        this.arenaPx = { x: (a.x1 + 1) * T, y: a.camTop * T, w: (a.x2 - a.x1 - 1) * T, h: (a.camBottom - a.camTop) * T };
        this.arenaLock = { x: a.x1 * T, y: a.camTop * T, w: (a.x2 - a.x1 + 1) * T, h: (a.camBottom - a.camTop) * T };
      }
      this.conduit = this.makeConduitTarget();
    }

    // Called once the game screen is showing.
    begin() {
      if (!this.flags.has('cellOpen')) this.say('wake', () => this.bark('cell_open'));
    }

    respawnPoint() { return this.activeCheckpoint ? this.activeCheckpoint.foot : this.startPos; }

    // ---- story helpers ----
    say(id, onDone) {
      const lines = this.story.scripts[id];
      if (!lines) { if (onDone) onDone(); return; }
      this.flags.add('seen:' + id);
      this.dialogue.start(lines, { onDone, onAction: (act) => this.storyAction(act) });
    }
    bark(id) { const b = this.story.barks[id]; if (b) this.emit('bark', b); }
    storyAction(act) {
      const [verb, arg] = act.split(':');
      if (verb === 'open') {
        this.level.setDoor(arg, true); LP.Audio.play('door');
        if (arg === 'cell') this.flags.add('cellOpen');
      } else if (verb === 'launch') {
        LP.Audio.play('explode'); this.emit('shake', 12, 1.5); this.emit('launch');
      }
    }

    // ---- queries used by entities ----
    hittables() {
      const list = this.enemies.filter((e) => e.active);
      if (this.boss && this.fight && this.boss.active) list.push(this.boss);
      if (this.conduit && !this.level.doors.conduit.open) list.push(this.conduit);
      return list;
    }
    spawnProjectile(p) { this.projectiles.push(p); }
    hitStop(t) { this.hitStopT = Math.max(this.hitStopT, t); }

    // The fused conduit is a door that takes hits, but only from the Energy Blade.
    makeConduitTarget() {
      const door = this.level.doors.conduit; if (!door) return null;
      const world = this;
      return {
        lastHitId: -1, active: true,
        hurtbox() { return door.rect; },
        takeHit(dmg, info) {
          const mid = { x: door.rect.x + door.rect.w / 2, y: world.player.cy };
          if (!info.blade) { LP.Audio.play('clank'); world.fx.burst(mid.x, mid.y, '#9fb3c8', 5); world.bark('conduit_locked'); return false; }
          door.hp -= 1; LP.Audio.play('hit'); world.fx.burst(mid.x, mid.y, '#28e0ff', 12);
          if (door.hp <= 0) {
            door.open = true; world.flags.add('conduitCut'); LP.Audio.play('explode');
            world.emit('shake', 8, 0.5); world.fx.burst(mid.x, door.rect.y + door.rect.h / 2, '#ffd36b', 30, 320);
            world.bark('conduit_cut');
          }
          return true;
        },
      };
    }

    // ---- main update. Returns false while frozen by hit-stop (input is kept for next step) ----
    update(dt, input) {
      this.time += dt;
      if (this.dialogue.active) { this.dialogue.update(dt, input); this.fx.update(dt); return true; }
      if (this.complete) return true;
      if (this.hitStopT > 0) { this.hitStopT -= dt; return false; }

      this.player.update(dt, input, this);
      for (const e of this.enemies) e.update(dt, this);
      if (this.boss) this.boss.update(dt, this);
      for (const p of this.projectiles) p.update(dt, this);
      this.projectiles = this.projectiles.filter((p) => p.alive);
      this.fx.update(dt);
      this.updateTriggers();
      this.updateTimers(dt);
      return true;
    }

    updateTriggers() {
      const p = this.player, T = this.level.tile;
      if (p.dead) return;
      const near = (o) => Math.abs(p.cx - (o.x + o.w / 2)) < 36 && Math.abs(p.y + p.h - (o.y + o.h)) < 12;
      this.nearby = this.checkpoints.find(near) || this.terminals.find(near) || null;

      for (const t of this.level.triggers) {
        if (!this.flags.has('trig:' + t.id) && p.cx > t.x * T) { this.flags.add('trig:' + t.id); this.say(t.script); return; }
      }
      const a = this.level.arena;
      if (a && this.boss && !this.fight && p.x > a.triggerX * T && p.x < a.x2 * T) this.startFight();
      if (this.orb && overlaps(p, this.orb)) this.collectOrb();
      if (this.pod && !this.complete && overlaps(p, this.pod) && p.onGround) {
        this.say('ending', () => { this.complete = true; this.flags.add('complete'); this.save(); this.emit('complete'); });
      }
    }

    updateTimers(dt) {
      const p = this.player;
      if (p.dead) { this.respawnT += dt; if (this.respawnT > 1.8) this.respawn(); }
      if (this.hazardT > 0) {
        this.hazardT -= dt;
        if (this.hazardT <= 0 && !p.dead) {
          p.x = p.lastSafe.x; p.y = p.lastSafe.y; p.vx = 0; p.vy = 0; p.hurtTimer = 0; p.hazardPending = false;
        }
      }
    }

    // Live wires: lose 1 HP and get put back on the last safe ground.
    onPlayerHazard(p) {
      if (p.hazardPending) return;
      p.hazardPending = true;
      p.hurt(1, p.cx, { hazard: true });
      this.fx.burst(p.cx, p.y + p.h, '#9be7ff', 12, 200);
      if (!p.dead) { p.frozen = 0.45; this.hazardT = 0.45; }
    }

    tryInteract() {
      const n = this.nearby; if (!n) return false;
      if (n.kind === 'checkpoint') {
        this.player.health.heal(); this.activeCheckpoint = n;
        this.checkpoints.forEach((c) => { c.lit = c === n; });
        LP.Audio.play('rest'); this.fx.burst(this.player.cx, this.player.cy, '#7dffb0', 14, 160);
        this.save(); this.emit('toast', 'HEALED · PROGRESS SAVED', n.label);
      } else {
        this.say(n.script);
      }
      return true;
    }

    save() {
      return LP.SaveSystem.save({
        level: this.level.data.id,
        checkpoint: this.activeCheckpoint ? this.activeCheckpoint.id : null,
        abilities: this.abilities.list(),
        flags: [...this.flags],
      });
    }

    // ---- boss fight ----
    startFight() {
      this.fight = true;
      this.level.setDoor('arenaL', false); this.level.setDoor('arenaR', false);
      LP.Audio.play('door');
      this.emit('bossStart', this.boss);
      if (!this.flags.has('seen:warden_intro')) this.say('warden_intro', () => this.boss.wake());
      else this.boss.wake();
    }
    onBossDefeated(boss) {
      this.fight = false; this.flags.add('bossDefeated');
      this.level.setDoor('arenaL', true); this.level.setDoor('arenaR', true);
      this.emit('bossEnd');
      this.boss = null;
      this.say('warden_defeated', () => this.spawnOrb(boss.cx, boss.y + boss.h));
    }
    spawnOrb(cx, bottom) { this.orb = { x: cx - 16, y: bottom - 60, w: 32, h: 32, ability: 'energy_blade' }; }
    collectOrb() {
      const id = this.orb.ability; this.orb = null;
      this.abilities.unlock(id);
      this.player.abilityTimer = LP.PLAYER_TUNING.ABILITY_TIME;
      LP.Audio.play('ability'); this.emit('shake', 6, 0.6);
      this.fx.burst(this.player.cx, this.player.cy, '#28e0ff', 30, 300);
      const info = LP.ABILITY_INFO[id];
      this.emit('toast', info.name.toUpperCase() + ' ACQUIRED', info.desc);
      this.save();
      this.say('blade');
    }

    respawn() {
      const p = this.player, pt = this.respawnPoint();
      p.placeAt(pt.x, pt.y); p.health.reset();
      this.enemies.forEach((e) => e.reset());
      if (this.boss) this.boss.reset();
      if (this.fight) { this.fight = false; this.level.setDoor('arenaL', true); this.level.setDoor('arenaR', true); }
      this.projectiles = []; this.respawnT = 0; this.hazardT = 0;
      this.emit('respawn');
    }
  }
  LP.World = World;
})();
