// Player movement: run, variable-height jump, coyote time, jump buffering, dash,
// wall slide / wall jump, knockback + invincibility, hazards, interacting.
// Combat lives in combat.js; drawing lives in assets/animations/player.anim.js.
(function () {
  const { approach } = LP.util;
  const P = LP.PLAYER_TUNING = {
    RUN: 250, ACCEL_GROUND: 3000, FRICTION: 3400, ACCEL_AIR: 2200,
    GRAVITY: 2000, MAX_FALL: 880,
    JUMP_VEL: 760, JUMP_CUT: 0.45, COYOTE: 0.1, BUFFER: 0.12,
    DASH_SPEED: 700, DASH_TIME: 0.16, DASH_COOLDOWN: 0.4,
    WALL_SLIDE_MAX: 140, WALL_JUMP_VX: 340, WALL_JUMP_VY: 660, WALL_JUMP_LOCK: 0.14,
    KNOCKBACK_VX: 300, KNOCKBACK_VY: 380, HURT_STUN: 0.25, INVULN: 1.1,
    LAND_TIME: 0.1, INTERACT_TIME: 0.5, ABILITY_TIME: 1.4, MAX_HP: 5,
  };

  class Player {
    constructor(cx, bottom, abilities) {
      this.w = 24; this.h = 44;
      this.abilities = abilities;
      this.health = new LP.Health(P.MAX_HP, P.INVULN);
      this.combat = new LP.PlayerCombat(this);
      this.animator = new LP.Animator('player');
      this.placeAt(cx, bottom);
    }

    placeAt(cx, bottom) {
      this.x = cx - this.w / 2; this.y = bottom - this.h; this.vx = 0; this.vy = 0;
      this.facing = 1; this.onGround = false; this.coyote = 0; this.jumpBuffer = 0; this.jumpCuttable = false;
      this.canDash = true; this.dashTimer = 0; this.dashCd = 0; this.dashDir = 1;
      this.wallDir = 0; this.wallSliding = false; this.wallJumpLock = 0; this.wallJumpTimer = 0;
      this.hurtTimer = 0; this.recoilTimer = 0; this.recoilVx = 0; this.landTimer = 0;
      this.interactTimer = 0; this.abilityTimer = 0; this.frozen = 0; this.hazardPending = false;
      this.dead = false; this.deathTimer = 0;
      this.lastSafe = { x: this.x, y: this.y };
      this.combat.reset();
    }

    get cx() { return this.x + this.w / 2; }
    get cy() { return this.y + this.h / 2; }
    get controllable() {
      return !this.dead && this.hurtTimer <= 0 && this.interactTimer <= 0 && this.abilityTimer <= 0 && this.frozen <= 0;
    }
    get renderAlpha() {
      return this.health.invuln > 0 && !this.dead && Math.floor(this.health.invuln * 20) % 2 === 0 ? 0.35 : 1;
    }

    update(dt, input, world) {
      const level = world.level;
      this.health.update(dt);
      for (const k of ['jumpBuffer', 'dashCd', 'wallJumpLock', 'wallJumpTimer', 'hurtTimer', 'recoilTimer',
        'landTimer', 'interactTimer', 'abilityTimer', 'frozen']) this[k] -= dt;

      if (this.dead) {
        this.deathTimer += dt;
        this.vx = approach(this.vx, 0, 1200 * dt);
        this.vy = Math.min(this.vy + P.GRAVITY * dt, P.MAX_FALL);
        LP.Collision.moveBody(this, level, dt);
        return this.animate(dt);
      }
      if (this.frozen > 0) { this.vx = 0; this.vy = 0; return this.animate(dt); }

      const ix = (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0);
      if (input.wasPressed('jump')) this.jumpBuffer = P.BUFFER;

      if (this.controllable) {
        if (this.dashTimer <= 0) {
          if (this.recoilTimer > 0) this.vx = this.recoilVx;
          else if (this.wallJumpLock <= 0) {
            const accel = this.onGround ? (ix ? P.ACCEL_GROUND : P.FRICTION) : P.ACCEL_AIR;
            this.vx = approach(this.vx, ix * P.RUN, accel * dt);
          }
          if (ix && this.wallJumpLock <= 0 && !this.wallSliding && !this.combat.attacking) this.facing = ix;
          if (input.wasPressed('dash')) this.tryDash(ix, world);
          if (this.jumpBuffer > 0) this.tryJump();
        }
        // Releasing jump early cuts the jump short (variable jump height).
        if (this.jumpCuttable && !input.isDown('jump') && this.vy < 0) { this.vy *= P.JUMP_CUT; this.jumpCuttable = false; }
        if (this.onGround && (input.wasPressed('interact') || (input.wasPressed('up') && ix === 0)) && world.tryInteract(this)) {
          this.interactTimer = P.INTERACT_TIME;
        }
      } else if (this.hurtTimer <= 0) {
        this.vx = approach(this.vx, 0, P.FRICTION * dt);
      }

      if (this.dashTimer > 0) {
        this.dashTimer -= dt;
        this.vx = this.dashDir * P.DASH_SPEED; this.vy = 0;
        world.fx.ghost(this);
        if (this.dashTimer <= 0) this.vx = this.dashDir * P.RUN;
      } else {
        this.vy = Math.min(this.vy + P.GRAVITY * dt, this.wallSliding ? P.WALL_SLIDE_MAX : P.MAX_FALL);
      }

      const wasGround = this.onGround, fallSpeed = this.vy;
      const r = LP.Collision.moveBody(this, level, dt);
      this.onGround = r.ground;
      if (this.onGround) {
        this.coyote = P.COYOTE; this.canDash = true;
        if (!wasGround && fallSpeed > 300) { this.landTimer = P.LAND_TIME; LP.Audio.play('land'); world.fx.dust(this.cx, this.y + this.h); }
      } else this.coyote -= dt;

      this.wallDir = 0;
      if (!this.onGround && this.abilities.has('wall_jump')) {
        if (LP.Collision.wallAt(this, level, 1)) this.wallDir = 1;
        else if (LP.Collision.wallAt(this, level, -1)) this.wallDir = -1;
      }
      this.wallSliding = this.wallDir !== 0 && this.vy > 0 && ix === this.wallDir && this.controllable && this.dashTimer <= 0;
      if (this.wallSliding) { this.facing = -this.wallDir; this.canDash = true; }

      this.combat.update(dt, input, world);

      if (level.touchesHazard(this)) world.onPlayerHazard(this);
      else if (this.onGround && this.hurtTimer <= 0 && LP.Collision.solidUnderBoth(this, level)) {
        this.lastSafe = { x: this.x, y: this.y };
      }
      this.animate(dt);
    }

    tryJump() {
      if (this.onGround || this.coyote > 0) {
        this.vy = -P.JUMP_VEL; this.onGround = false; this.coyote = 0;
        this.jumpBuffer = 0; this.jumpCuttable = true;
        LP.Audio.play('jump');
      } else if (this.wallDir !== 0) {
        this.vx = -this.wallDir * P.WALL_JUMP_VX; this.vy = -P.WALL_JUMP_VY;
        this.facing = -this.wallDir; this.wallJumpLock = P.WALL_JUMP_LOCK; this.wallJumpTimer = 0.18;
        this.wallSliding = false; this.jumpBuffer = 0; this.jumpCuttable = true;
        LP.Audio.play('walljump');
      }
    }

    tryDash(ix, world) {
      if (!this.abilities.has('dash') || this.dashCd > 0 || !this.canDash) return;
      this.dashDir = this.wallSliding ? -this.wallDir : (ix || this.facing);
      this.facing = this.dashDir; this.dashTimer = P.DASH_TIME; this.dashCd = P.DASH_COOLDOWN;
      if (!this.onGround) this.canDash = false;
      this.combat.cancel();
      LP.Audio.play('dash'); world.fx.ghost(this);
    }

    // Returns true if the hit landed. Dashing makes you briefly untouchable.
    hurt(amount, fromX, opts = {}) {
      if (this.dead) return false;
      if (this.dashTimer > 0 && !opts.hazard) return false;
      if (!this.health.damage(amount)) return false;
      const dir = this.cx < fromX ? -1 : 1;
      this.vx = dir * P.KNOCKBACK_VX; this.vy = -P.KNOCKBACK_VY;
      this.hurtTimer = P.HURT_STUN; this.dashTimer = 0; this.wallJumpLock = 0; this.jumpCuttable = false;
      this.combat.cancel();
      LP.Audio.play('hurt');
      if (this.health.dead) { this.dead = true; this.deathTimer = 0; LP.Audio.play('death'); }
      return true;
    }

    // Logical animation state. The Animator decides what that looks like.
    animState() {
      if (this.dead) return 'death';
      if (this.hurtTimer > 0) return 'hurt';
      if (this.abilityTimer > 0) return 'ability';
      if (this.interactTimer > 0) return 'interact';
      const atk = this.combat.animState(); if (atk) return atk;
      if (this.dashTimer > 0) return 'dash';
      if (this.wallSliding) return 'wall_slide';
      if (this.wallJumpTimer > 0 && !this.onGround) return 'wall_jump';
      if (!this.onGround) return this.vy < 0 ? 'jump' : 'fall';
      if (this.landTimer > 0) return 'land';
      if (Math.abs(this.vx) > 20) return 'run';
      return 'idle';
    }
    animate(dt) { this.animator.set(this.animState(), this.combat.justStarted); this.animator.update(dt); }
  }
  LP.Player = Player;
})();
