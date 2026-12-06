// Enemy AI — Security Drone: a malfunctioning robot dog (art: assets/animations/dogs.anim.js).
// Patrols, spots you, TELEGRAPHS (eye flashes red, rears back), rams, then is open while recovering.
(function () {
  const { approach, sign } = LP.util;
  const E = LP.DRONE_TUNING = {
    HP: 3, SPEED: 55, RAM_SPEED: 430, SIGHT_X: 240, SIGHT_Y: 70, SPOT_COOLDOWN: 0.5,
    ANTICIPATE: 0.5, RAM_TIME: 0.42, RECOVER: 0.75, HURT: 0.2, KNOCKBACK: 260,
    GRAVITY: 1800, CONTACT_DAMAGE: 1,
  };
  const ANIM = { patrol: 'move', anticipate: 'anticipate', ram: 'attack', recover: 'recover', hurt: 'hurt', death: 'death' };

  const STATES = {
    patrol: {
      update(dt, sm) {
        if (this.blockedAhead) this.facing *= -1;
        this.vx = this.facing * E.SPEED;
        if (sm.time > E.SPOT_COOLDOWN && this.canSee(this.world.player)) sm.change('anticipate');
      },
    },
    anticipate: {
      enter() { this.vx = 0; this.facing = sign(this.world.player.cx - this.cx); LP.Audio.play('telegraph'); },
      update(dt, sm) { this.vx = 0; if (sm.time >= E.ANTICIPATE) sm.change('ram'); },
    },
    ram: {
      update(dt, sm) {
        this.vx = this.facing * E.RAM_SPEED;
        if (sm.time >= E.RAM_TIME || this.blockedAhead) sm.change('recover');
      },
    },
    recover: { update(dt, sm) { this.vx = approach(this.vx, 0, 1400 * dt); if (sm.time >= E.RECOVER) sm.change('patrol'); } },
    hurt: { update(dt, sm) { this.vx = approach(this.vx, 0, 1200 * dt); if (sm.time >= E.HURT) sm.change('patrol'); } },
    death: {
      enter() { this.vy = -220; LP.Audio.play('explode'); this.world.fx.burst(this.cx, this.cy, '#ff8a3d', 14, 260); },
      update(dt, sm) { this.vx = approach(this.vx, 0, 600 * dt); if (sm.time > 1) this.gone = true; },
    },
  };

  class Drone {
    constructor(cx, bottom, world, variant = 'basic') {
      this.w = 40; this.h = 28; this.world = world; this.spawn = { cx, bottom };
      this.variant = LP.DOG_ART && LP.DOG_ART[variant] ? variant : 'basic';
      // Robot-dog sprite if available, otherwise the code-drawn placeholder.
      this.animator = new LP.Animator(LP.DOG_ART ? 'dog_' + this.variant : 'drone');
      this.reset();
    }
    reset() {
      this.x = this.spawn.cx - this.w / 2; this.y = this.spawn.bottom - this.h; this.vx = 0; this.vy = 0;
      this.facing = -1; this.flash = 0; this.gone = false; this.onGround = false; this.blockedAhead = false; this.lastHitId = -1;
      this.health = new LP.Health(E.HP, 0);
      this.fsm = new LP.StateMachine(this, STATES, 'patrol');
    }
    get cx() { return this.x + this.w / 2; }
    get cy() { return this.y + this.h / 2; }
    get active() { return !this.gone && this.fsm.name !== 'death'; }
    hurtbox() { return this; }
    canSee(p) {
      if (p.dead) return false;
      const dx = p.cx - this.cx, dy = p.cy - this.cy;
      return Math.abs(dx) < E.SIGHT_X && Math.abs(dy) < E.SIGHT_Y && (sign(dx) === this.facing || Math.abs(dx) < 90);
    }
    takeHit(dmg, info) {
      if (!this.active) return false;
      this.health.damage(dmg); this.flash = 0.12;
      const dir = sign(this.cx - info.fromX);
      this.vx = dir * E.KNOCKBACK; this.facing = -dir;
      LP.Audio.play('hit'); this.world.fx.burst(this.cx, this.cy, '#ffe0b0', 8);
      this.fsm.change(this.health.dead ? 'death' : 'hurt');
      return true;
    }
    update(dt, world) {
      if (this.gone) return;
      this.fsm.update(dt);
      this.vy = Math.min(this.vy + E.GRAVITY * dt, 900);
      const r = LP.Collision.moveBody(this, world.level, dt);
      this.onGround = r.ground;
      this.blockedAhead = (this.facing > 0 ? r.wallRight : r.wallLeft) ||
        (this.onGround && !LP.Collision.groundAhead(this, world.level, this.facing));
      if (this.flash > 0) this.flash -= dt;
      if (this.active && LP.Collision.overlaps(this, world.player)) world.player.hurt(E.CONTACT_DAMAGE, this.cx);
      this.animator.set(ANIM[this.fsm.name]); this.animator.update(dt);
    }
  }
  LP.Drone = Drone;
})();
