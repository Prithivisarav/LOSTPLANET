// Camera: smooth follow with look-ahead, level / boss-arena bounds, screen shake.
(function () {
  const { clamp } = LP.util;

  class Camera {
    constructor(w, h) {
      this.w = w; this.h = h; this.x = 0; this.y = 0;
      this.lock = null; // optional rect {x,y,w,h} the view is clamped to (boss arena)
      this.shakeT = 0; this.shakeDur = 1; this.shakeMag = 0; this.ox = 0; this.oy = 0;
    }
    targetFor(p, level) {
      let tx = p.cx - this.w / 2 + p.facing * 70;
      let ty = p.cy - this.h * 0.55;
      const b = this.lock || { x: 0, y: 0, w: level.pixelW, h: level.pixelH };
      tx = b.w <= this.w ? b.x + (b.w - this.w) / 2 : clamp(tx, b.x, b.x + b.w - this.w);
      ty = b.h <= this.h ? b.y + (b.h - this.h) / 2 : clamp(ty, b.y, b.y + b.h - this.h);
      return { tx, ty };
    }
    follow(p, dt, level) {
      const { tx, ty } = this.targetFor(p, level);
      const k = 1 - Math.exp(-(this.lock ? 5 : 7) * dt);
      this.x += (tx - this.x) * k;
      this.y += (ty - this.y) * k;
      if (this.shakeT > 0) {
        this.shakeT -= dt;
        const m = this.shakeMag * Math.max(0, this.shakeT / this.shakeDur);
        this.ox = (Math.random() * 2 - 1) * m; this.oy = (Math.random() * 2 - 1) * m;
      } else { this.ox = 0; this.oy = 0; }
    }
    snap(p, level) { const { tx, ty } = this.targetFor(p, level); this.x = tx; this.y = ty; }
    shake(mag, dur) {
      const current = this.shakeT > 0 ? this.shakeMag * (this.shakeT / this.shakeDur) : 0;
      if (mag >= current) { this.shakeMag = mag; this.shakeDur = dur; this.shakeT = dur; }
    }
    apply(ctx) { ctx.translate(-Math.round(this.x + this.ox), -Math.round(this.y + this.oy)); }
  }
  LP.Camera = Camera;
})();
