// Boss AI — THE WARDEN (Unit W-0, brig enforcer). Two phases.
// Every attack has a telegraph state first, and big attacks leave a punish window.
//   Phase 1: Baton Rush (charge → slams into a wall → stunned)
//            Leap Slam  (jumps at you → shock waves run along the floor both ways; jump them)
//   Phase 2 (at half HP, after a roar): faster, rush bounces back for a second pass,
//            plus Arc Volley (lobs 5 shock bolts with gaps between them).
(function () {
  const { approach, sign, clamp } = LP.util;
  const B = LP.WARDEN_TUNING = {
    // Tuned easier: 12 HP (phase 2 at 6), slower rush and shock waves, longer rests and stuns,
    // and a short, low hop instead of a big leap (LEAP_TIME 0.5 -> about 60 px high).
    HP: 12, W: 80, H: 84, GRAVITY: 2000, CONTACT: 1,
    WALK: [90, 120], IDLE: [1.3, 0.9],
    CHARGE_TELE: [0.85, 0.65], CHARGE_QUICK_TELE: 0.5, CHARGE_SPEED: [500, 600], STUN: [1.7, 1.3],
    SLAM_TELE: [0.7, 0.55], LEAP_TIME: 0.5, SLAM_RECOVER: [0.9, 0.7], WAVE_SPEED: [280, 340],
    VOLLEY_TELE: 0.65, VOLLEY_RECOVER: 0.7, ROAR: 1.5,
  };
  const ANIM = {
    dormant: 'dormant', roar: 'roar', idle: 'move',
    charge_tele: 'anticipate_charge', charge: 'charge', stunned: 'stunned',
    slam_tele: 'anticipate_slam', leap: 'leap', slam: 'slam',
    volley_tele: 'anticipate_volley', volley: 'volley', death: 'death',
  };

  const S = {
    dormant: { update() { this.vx = 0; } },
    roar: {
      enter() { this.vx = 0; LP.Audio.play('roar'); this.world.emit('shake', 10, 0.9); },
      update(dt, sm) { if (sm.time >= B.ROAR) sm.change('idle'); },
    },
    idle: {
      update(dt, sm) {
        const p = this.world.player;
        this.faceTarget();
        this.vx = Math.abs(p.cx - this.cx) > 140 ? this.facing * B.WALK[this.pi] : approach(this.vx, 0, 800 * dt);
        if (sm.time >= B.IDLE[this.pi]) sm.change(this.chooseAttack());
      },
    },
    charge_tele: {
      enter(sm) { this.vx = 0; this.faceTarget(); LP.Audio.play('telegraph_big'); },
      update(dt, sm) { this.vx = 0; if (sm.time >= (sm.data.quick ? B.CHARGE_QUICK_TELE : B.CHARGE_TELE[this.pi])) sm.change('charge'); },
    },
    charge: {
      update(dt, sm) {
        this.vx = this.facing * B.CHARGE_SPEED[this.pi];
        if (this.hitWall) {
          this.world.emit('shake', 12, 0.4); LP.Audio.play('impact');
          this.world.fx.burst(this.facing > 0 ? this.x + this.w : this.x, this.cy, '#ffd36b', 16, 300);
          if (this.phase === 2 && !this.repeatCharge) { this.repeatCharge = true; sm.change('charge_tele', { quick: true }); }
          else { this.repeatCharge = false; sm.change('stunned'); }
        } else if (sm.time > 3) sm.change('idle');
      },
    },
    stunned: {
      enter() { this.vx = -this.facing * 120; },
      update(dt, sm) { this.vx = approach(this.vx, 0, 600 * dt); if (sm.time >= B.STUN[this.pi]) sm.change('idle'); },
    },
    slam_tele: {
      enter() { this.vx = 0; this.faceTarget(); LP.Audio.play('telegraph_big'); },
      update(dt, sm) { this.vx = 0; if (sm.time >= B.SLAM_TELE[this.pi]) sm.change('leap'); },
    },
    leap: {
      enter() {
        const a = this.world.arenaPx, p = this.world.player;
        const tx = clamp(p.cx, a.x + this.w / 2 + 20, a.x + a.w - this.w / 2 - 20);
        this.vy = -B.GRAVITY * B.LEAP_TIME / 2;
        this.vx = (tx - this.cx) / B.LEAP_TIME;
        this.faceTarget();
      },
      update(dt, sm) { if (this.onGround && sm.time > 0.15) sm.change('slam'); },
    },
    slam: {
      enter() {
        this.vx = 0; this.world.emit('shake', 14, 0.5); LP.Audio.play('impact');
        const y = this.y + this.h - 34, spd = B.WAVE_SPEED[this.pi];
        for (const dir of [-1, 1]) {
          this.world.spawnProjectile(new LP.Projectile({
            kind: 'wave', groundWave: true, pierce: true, w: 26, h: 34, life: 3,
            x: dir > 0 ? this.x + this.w : this.x - 26, y, vx: dir * spd, vy: 0,
          }));
        }
      },
      update(dt, sm) { if (sm.time >= B.SLAM_RECOVER[this.pi]) sm.change('idle'); },
    },
    volley_tele: {
      enter() { this.vx = 0; this.faceTarget(); LP.Audio.play('telegraph_big'); },
      update(dt, sm) { this.vx = 0; if (sm.time >= B.VOLLEY_TELE) sm.change('volley'); },
    },
    volley: {
      enter() {
        LP.Audio.play('zap');
        for (const s of [130, 230, 330, 430, 530]) {
          this.world.spawnProjectile(new LP.Projectile({
            kind: 'bolt', w: 18, h: 18, gravity: 1400, life: 3,
            x: this.cx - 9, y: this.y + 10, vx: this.facing * s, vy: -650,
          }));
        }
      },
      update(dt, sm) { if (sm.time >= B.VOLLEY_RECOVER) sm.change('idle'); },
    },
    death: {
      enter() { this.vx = 0; LP.Audio.play('explode'); this.world.emit('shake', 16, 1.2); },
      update(dt, sm) {
        if (Math.random() < 0.3) this.world.fx.burst(this.x + Math.random() * this.w, this.y + Math.random() * this.h, '#ff8a3d', 3);
        if (sm.time >= 2.2 && !this.defeated) { this.defeated = true; this.world.onBossDefeated(this); }
      },
    },
  };

  class Warden {
    constructor(cx, bottom, world) {
      this.w = B.W; this.h = B.H; this.world = world; this.spawn = { cx, bottom };
      this.name = 'THE WARDEN'; this.title = 'Unit W-0 · Brig Enforcer';
      this.ignoreOneWay = true; // walks/leaps through the thin arena platforms
      this.animator = new LP.Animator('warden');
      this.reset();
    }
    reset() {
      this.x = this.spawn.cx - this.w / 2; this.y = this.spawn.bottom - this.h; this.vx = 0; this.vy = 0;
      this.facing = -1; this.phase = 1; this.flash = 0; this.defeated = false; this.repeatCharge = false;
      this.history = []; this.lastHitId = -1; this.onGround = false; this.hitWall = false;
      this.health = new LP.Health(B.HP, 0);
      this.fsm = new LP.StateMachine(this, S, 'dormant');
    }
    get pi() { return this.phase - 1; }
    get cx() { return this.x + this.w / 2; }
    get cy() { return this.y + this.h / 2; }
    get active() { return !this.fsm.is('dormant', 'death'); }
    hurtbox() { return { x: this.x + 6, y: this.y + 6, w: this.w - 12, h: this.h - 6 }; }
    faceTarget() { this.facing = sign(this.world.player.cx - this.cx); }
    wake() { if (this.fsm.is('dormant')) this.fsm.change('roar'); }

    chooseAttack() {
      const d = Math.abs(this.world.player.cx - this.cx);
      const opts = ['charge_tele', 'slam_tele'];
      if (this.phase === 2) opts.push('volley_tele');
      let weights = opts.map((o) => (o === 'charge_tele' ? (d > 260 ? 3 : 1) : o === 'slam_tele' ? (d < 260 ? 1.5 : 0.75) : 2));
      // Never the same attack three times in a row.
      if (this.history.length === 2 && this.history[0] === this.history[1]) {
        weights = weights.map((w, i) => (opts[i] === this.history[0] ? 0 : w));
      }
      let r = Math.random() * weights.reduce((a, b) => a + b, 0), pick = opts[0];
      for (let i = 0; i < opts.length; i++) { r -= weights[i]; if (r <= 0) { pick = opts[i]; break; } }
      this.history = [pick, ...this.history].slice(0, 2);
      return pick;
    }

    takeHit(dmg) {
      if (!this.active) return false;
      if (this.fsm.is('roar')) { LP.Audio.play('clank'); return false; }
      this.health.damage(dmg); this.flash = 0.1;
      LP.Audio.play('hit'); this.world.fx.burst(this.cx, this.cy, '#ffe0b0', 10);
      if (this.health.dead) { this.fsm.change('death'); return true; }
      if (this.phase === 1 && this.health.hp <= this.health.max / 2) {
        this.phase = 2; this.fsm.change('roar'); this.world.emit('bossPhase', 2);
      }
      return true;
    }

    update(dt, world) {
      this.fsm.update(dt);
      this.vy = Math.min(this.vy + B.GRAVITY * dt, 1200);
      const r = LP.Collision.moveBody(this, world.level, dt);
      this.onGround = r.ground; this.hitWall = r.wallLeft || r.wallRight;
      if (this.flash > 0) this.flash -= dt;
      if (this.active && LP.Collision.overlaps(this.hurtbox(), world.player)) world.player.hurt(B.CONTACT, this.cx);
      this.animator.set(ANIM[this.fsm.name]); this.animator.update(dt);
    }
  }
  LP.Warden = Warden;
})();
