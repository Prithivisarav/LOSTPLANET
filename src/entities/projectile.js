// Projectiles: shock waves that crawl along the floor and arcing shock bolts (enemy-owned).
(function () {
  class Projectile {
    constructor(o) {
      Object.assign(this, { gravity: 0, life: 3, alive: true, kind: 'bolt', groundWave: false, pierce: false, damage: 1, t: 0 }, o);
    }
    get cx() { return this.x + this.w / 2; }
    update(dt, world) {
      const lvl = world.level, T = lvl.tile;
      this.t += dt; this.life -= dt; if (this.life <= 0) this.alive = false;
      this.vy += this.gravity * dt;
      this.x += this.vx * dt; this.y += this.vy * dt;
      if (this.groundWave) {
        const below = lvl.isStandable(Math.floor(this.cx / T), Math.floor((this.y + this.h + 2) / T));
        const ahead = lvl.isSolid(Math.floor((this.vx > 0 ? this.x + this.w : this.x) / T), Math.floor((this.y + this.h / 2) / T));
        if (!below || ahead) this.alive = false;
      } else if (lvl.isSolid(Math.floor(this.cx / T), Math.floor((this.y + this.h / 2) / T))) {
        this.alive = false; world.fx.burst(this.cx, this.y + this.h / 2, '#ffd36b', 6, 140);
      }
      const p = world.player;
      if (this.alive && LP.Collision.overlaps(this, p)) {
        p.hurt(this.damage, this.cx);
        if (!this.pierce) this.alive = false;
      }
    }
    draw(ctx) {
      if (this.kind === 'wave') {
        const flick = 0.7 + 0.3 * Math.sin(this.t * 40);
        ctx.fillStyle = `rgba(120,220,255,${flick})`;
        ctx.beginPath();
        ctx.moveTo(this.x, this.y + this.h); ctx.lineTo(this.x + this.w * 0.5, this.y); ctx.lineTo(this.x + this.w, this.y + this.h);
        ctx.fill();
      } else {
        ctx.fillStyle = '#ffd36b'; ctx.beginPath(); ctx.arc(this.cx, this.y + this.h / 2, this.w / 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(this.cx, this.y + this.h / 2, this.w / 5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  LP.Projectile = Projectile;
})();
