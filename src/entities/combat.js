// Player combat: side / up / down strikes, pogo off enemies, recoil, charged attack.
// Without the Energy Blade the prisoner fights with shock cuffs (short, weak).
// The Energy Blade adds reach, damage, the overcharged slash and conduit cutting.
(function () {
  const C = LP.COMBAT_TUNING = {
    COOLDOWN: 0.3, ACTIVE: 0.1, DURATION: 0.22,
    CUFF_DAMAGE: 1, BLADE_DAMAGE: 2, CHARGED_DAMAGE: 5,
    CHARGE_MIN: 0.18, CHARGE_TIME: 0.75, CHARGED_ACTIVE: 0.14, CHARGED_DURATION: 0.36,
    POGO_VY: 600, RECOIL_VX: 200, RECOIL_TIME: 0.08,
  };
  let nextId = 1;

  class PlayerCombat {
    constructor(p) { this.p = p; this.reset(); }
    reset() { this.cooldown = 0; this.attack = null; this.holdTime = 0; this.charging = false; this.readyCue = false; this.justStarted = false; }
    cancel() { this.attack = null; this.charging = false; this.holdTime = 0; this.readyCue = false; }
    get attacking() { return !!this.attack; }
    get hasBlade() { return this.p.abilities.has('energy_blade'); }
    get chargeRatio() {
      if (!this.charging || this.holdTime < C.CHARGE_MIN) return 0;
      return Math.min(1, (this.holdTime - C.CHARGE_MIN) / (C.CHARGE_TIME - C.CHARGE_MIN));
    }

    update(dt, input, world) {
      const p = this.p;
      this.justStarted = false; this.cooldown -= dt;
      if (this.attack) {
        this.attack.t += dt;
        if (this.attack.t <= this.attack.active) this.applyHits(world);
        if (this.attack.t >= this.attack.duration) this.attack = null;
      }
      if (!p.controllable || p.dashTimer > 0) { this.charging = false; this.holdTime = 0; return; }

      if (input.wasPressed('attack') && this.cooldown <= 0 && !this.attack) {
        let dir = 'side';
        if (input.isDown('up')) dir = 'up';
        else if (input.isDown('down') && !p.onGround) dir = 'down';
        this.start(dir, world);
        this.charging = this.hasBlade; this.holdTime = 0; this.readyCue = false;
      } else if (this.charging) {
        if (input.isDown('attack')) {
          this.holdTime += dt;
          if (this.holdTime >= C.CHARGE_TIME && !this.readyCue) { this.readyCue = true; LP.Audio.play('ready'); }
        } else {
          if (this.holdTime >= C.CHARGE_TIME && !this.attack) this.start('charged', world);
          this.charging = false; this.holdTime = 0; this.readyCue = false;
        }
      }
    }

    start(dir, world) {
      const charged = dir === 'charged', blade = this.hasBlade;
      this.attack = {
        id: nextId++, dir, t: 0, facing: this.p.facing, blade,
        active: charged ? C.CHARGED_ACTIVE : C.ACTIVE,
        duration: charged ? C.CHARGED_DURATION : C.DURATION,
        damage: charged ? C.CHARGED_DAMAGE : blade ? C.BLADE_DAMAGE : C.CUFF_DAMAGE,
      };
      this.cooldown = charged ? C.COOLDOWN * 1.4 : C.COOLDOWN;
      this.justStarted = true;
      LP.Audio.play(charged ? 'charged' : blade ? 'blade' : 'swing');
      this.applyHits(world);
    }

    hitbox(a = this.attack) {
      const p = this.p, f = a.facing, b = a.blade;
      switch (a.dir) {
        case 'up': return b ? { x: p.cx - 32, y: p.y - 58, w: 64, h: 62 } : { x: p.cx - 20, y: p.y - 34, w: 40, h: 38 };
        case 'down': return b ? { x: p.cx - 30, y: p.y + p.h - 6, w: 60, h: 60 } : { x: p.cx - 20, y: p.y + p.h - 6, w: 40, h: 38 };
        case 'charged': return { x: f > 0 ? p.cx : p.cx - 130, y: p.y - 14, w: 130, h: 64 };
        default: {
          const w = b ? 70 : 40;
          return { x: f > 0 ? p.x + p.w - 4 : p.x + 4 - w, y: p.y + 4, w, h: b ? 40 : 30 };
        }
      }
    }

    // Each swing can hit each target once (tracked with the attack id).
    applyHits(world) {
      const a = this.attack, p = this.p, hb = this.hitbox(a);
      let touched = false;
      for (const t of world.hittables()) {
        if (t.lastHitId === a.id) continue;
        if (!LP.Collision.overlaps(hb, t.hurtbox())) continue;
        t.lastHitId = a.id; touched = true;
        const landed = t.takeHit(a.damage, { fromX: p.cx, dir: a.dir, blade: a.blade, kind: 'melee' });
        if (landed) world.hitStop(a.dir === 'charged' ? 0.09 : 0.05);
      }
      if (!touched) return;
      if (a.dir === 'down') { p.vy = -C.POGO_VY; p.canDash = true; p.jumpCuttable = false; }
      else if (a.dir !== 'up') { p.recoilVx = -a.facing * C.RECOIL_VX; p.recoilTimer = C.RECOIL_TIME; }
    }

    animState() {
      if (!this.attack) return null;
      return { up: 'attack_up', down: 'attack_down', charged: 'attack_charged' }[this.attack.dir] || 'attack';
    }
  }
  LP.PlayerCombat = PlayerCombat;
})();
