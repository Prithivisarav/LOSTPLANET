// User interface: health, abilities, boss bar, toasts, subtitles (barks), dialogue box.
(function () {
  const { VIEW_W: W, VIEW_H: H } = LP.CONFIG;
  const SPEAKER_COLORS = { '071': '#ffb070', MERCY: '#7ef0ff', 'THE WARDEN': '#ff6b6b', LOG: '#c9d3e0', DIRECTORATE: '#ffd36b' };

  function wrap(ctx, text, maxW) {
    const words = text.split(' '), lines = []; let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }
  LP.wrapText = wrap;

  class HUD {
    constructor() { this.toasts = []; this.bark = null; this.banner = null; }
    toast(title, sub = '') { this.toasts.push({ title, sub, t: 0, dur: 3.5 }); if (this.toasts.length > 2) this.toasts.shift(); }
    showBark(b) { this.bark = { who: b.who, text: b.text, t: 0, dur: 3.5 }; }
    showBanner(title, sub) { this.banner = { title, sub, t: 0, dur: 4 }; }
    update(dt) {
      for (const x of this.toasts) x.t += dt;
      this.toasts = this.toasts.filter((x) => x.t < x.dur);
      if (this.bark && (this.bark.t += dt) > this.bark.dur) this.bark = null;
      if (this.banner && (this.banner.t += dt) > this.banner.dur) this.banner = null;
    }
    fade(o) { return Math.min(1, o.t / 0.3, (o.dur - o.t) / 0.5); }

    draw(ctx, world) {
      const p = world.player;
      ctx.save();
      // health cells
      for (let i = 0; i < p.health.max; i++) {
        const x = 30 + i * 28, y = 28;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k + Math.PI / 6; ctx.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11); }
        ctx.closePath();
        ctx.fillStyle = i < p.health.hp ? '#f3e7d8' : 'rgba(255,255,255,0.1)'; ctx.fill();
        ctx.strokeStyle = '#9fb3c8'; ctx.lineWidth = 1.5; ctx.stroke();
      }
      ctx.font = '12px monospace'; ctx.fillStyle = 'rgba(200,220,240,0.6)';
      ctx.fillText(world.abilities.list().map((id) => (LP.ABILITY_INFO[id] || { name: id }).name).join('  ·  '), 20, 58);

      // boss bar
      if (world.fight && world.boss) {
        const b = world.boss, bw = 520, x = (W - bw) / 2, y = H - 40;
        ctx.fillStyle = '#ff6b6b'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
        ctx.fillText(b.name + (b.phase === 2 ? '  —  OVERDRIVE' : ''), W / 2, y - 10);
        ctx.font = '11px monospace'; ctx.fillStyle = 'rgba(255,200,200,0.6)'; ctx.fillText(b.title, W / 2, y + 26);
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y, bw, 10);
        ctx.fillStyle = b.phase === 2 ? '#ff3b3b' : '#e05a3a'; ctx.fillRect(x, y, bw * b.health.ratio, 10);
        ctx.strokeStyle = '#ff9b8a'; ctx.strokeRect(x, y, bw, 10);
        ctx.textAlign = 'left';
      }

      // area banner
      if (this.banner) {
        ctx.globalAlpha = this.fade(this.banner); ctx.textAlign = 'center';
        ctx.fillStyle = '#f3e7d8'; ctx.font = 'bold 34px monospace'; ctx.fillText(this.banner.title, W / 2, 150);
        ctx.fillStyle = '#9fb3c8'; ctx.font = '15px monospace'; ctx.fillText(this.banner.sub, W / 2, 178);
        ctx.globalAlpha = 1; ctx.textAlign = 'left';
      }

      // toasts
      this.toasts.forEach((tt, i) => {
        ctx.globalAlpha = this.fade(tt); ctx.textAlign = 'center';
        const y = 92 + i * 52;
        ctx.fillStyle = 'rgba(8,12,20,0.8)'; ctx.fillRect(W / 2 - 280, y - 22, 560, 44);
        ctx.fillStyle = '#7ef0ff'; ctx.font = 'bold 15px monospace'; ctx.fillText(tt.title, W / 2, y - 3);
        ctx.fillStyle = '#c9d3e0'; ctx.font = '12px monospace'; ctx.fillText(tt.sub, W / 2, y + 14);
        ctx.globalAlpha = 1; ctx.textAlign = 'left';
      });

      // subtitles
      if (this.bark && !world.dialogue.active) {
        ctx.globalAlpha = this.fade(this.bark); ctx.textAlign = 'center'; ctx.font = '15px monospace';
        const y = world.fight ? H - 90 : H - 50;
        const text = this.bark.who + ': ' + this.bark.text;
        const w = Math.min(W - 40, ctx.measureText(text).width + 30);
        ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(W / 2 - w / 2, y - 18, w, 28);
        ctx.fillStyle = SPEAKER_COLORS[this.bark.who] || '#fff'; ctx.fillText(text, W / 2, y);
        ctx.globalAlpha = 1; ctx.textAlign = 'left';
      }

      if (world.dialogue.active) this.drawDialogue(ctx, world.dialogue, world.time);

      // death
      if (p.dead) {
        const a = Math.min(1, p.deathTimer / 1.2);
        ctx.fillStyle = `rgba(0,0,0,${a * 0.8})`; ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.fillStyle = '#ff6b6b'; ctx.font = 'bold 30px monospace';
        ctx.fillText('VITAL SIGNS LOST', W / 2, H / 2); ctx.globalAlpha = 1; ctx.textAlign = 'left';
      }
      ctx.restore();
    }

    drawDialogue(ctx, d, time) {
      const line = d.line; if (!line) return;
      const x = 60, y = H - 150, w = W - 120, h = 120;
      ctx.fillStyle = 'rgba(6,9,16,0.92)'; ctx.fillRect(x, y, w, h);
      const color = SPEAKER_COLORS[line.who] || '#fff';
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = color; ctx.font = 'bold 15px monospace'; ctx.fillText(line.who, x + 20, y + 28);
      ctx.fillStyle = '#e6edf5'; ctx.font = '16px monospace';
      wrap(ctx, d.visibleText, w - 40).forEach((l, i) => ctx.fillText(l, x + 20, y + 56 + i * 22));
      if (d.lineDone && Math.floor(time * 3) % 2 === 0) { ctx.fillStyle = color; ctx.fillText('▶', x + w - 30, y + h - 16); }
    }
  }
  LP.HUD = HUD;
})();
