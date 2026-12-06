// Visual effects: particles, dash afterimages, strike arcs. Pure visuals, no gameplay.
(function () {
  class Effects {
    constructor() { this.particles = []; this.ghosts = []; }
    burst(x, y, color, n = 8, speed = 220) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
        this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.35 + Math.random() * 0.3, t: 0, color, size: 2 + Math.random() * 3 });
      }
    }
    dust(x, y) { for (let i = 0; i < 5; i++) this.particles.push({ x: x + (Math.random() - 0.5) * 20, y, vx: (Math.random() - 0.5) * 120, vy: -40 - Math.random() * 60, life: 0.35, t: 0, color: '#8a93a6', size: 3 }); }
    ghost(e) { this.ghosts.push({ x: e.x, y: e.y, w: e.w, h: e.h, t: 0, life: 0.2 }); }
    update(dt) {
      for (const p of this.particles) { p.t += dt; p.vy += 600 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      this.particles = this.particles.filter((p) => p.t < p.life);
      for (const g of this.ghosts) g.t += dt;
      this.ghosts = this.ghosts.filter((g) => g.t < g.life);
    }
    draw(ctx) {
      for (const g of this.ghosts) {
        ctx.fillStyle = `rgba(80,220,255,${0.35 * (1 - g.t / g.life)})`;
        ctx.fillRect(g.x, g.y, g.w, g.h);
      }
      for (const p of this.particles) {
        ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;
    }

    // Strike arc for the player's current attack (cuffs = short spark, blade = long cyan arc).
    static drawStrike(ctx, combat) {
      const a = combat.attack; if (!a) return;
      const p = combat.p, k = a.t / a.duration, blade = a.blade;
      const cx = p.cx, cy = p.cy - 4;
      let base, r, sweep = Math.PI * 0.9, width = blade ? 8 : 5;
      if (a.dir === 'up') { base = -Math.PI / 2; r = blade ? 48 : 30; }
      else if (a.dir === 'down') { base = Math.PI / 2; r = blade ? 48 : 30; }
      else { base = a.facing > 0 ? 0 : Math.PI; r = blade ? 54 : 30; }
      if (a.dir === 'charged') { r = 96; width = 14; sweep = Math.PI * 1.1; }
      const start = base - sweep / 2, prog = Math.min(1, k * 2.5);
      ctx.save();
      ctx.globalAlpha = 1 - k; ctx.lineCap = 'round';
      ctx.strokeStyle = a.dir === 'charged' ? '#ffd36b' : blade ? '#e8fbff' : '#ffe0b0';
      ctx.lineWidth = width;
      ctx.beginPath(); ctx.arc(cx, cy, r, start, start + sweep * prog); ctx.stroke();
      if (blade) {
        ctx.strokeStyle = '#28e0ff'; ctx.lineWidth = width * 0.4;
        ctx.beginPath(); ctx.arc(cx, cy, r - width, start, start + sweep * prog); ctx.stroke();
      }
      ctx.restore();
    }
  }
  LP.Effects = Effects;
})();
