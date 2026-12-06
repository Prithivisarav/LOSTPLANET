// Security Drone animation set. States: move, anticipate, attack, recover, hurt, death.
LP.AnimationLibrary.register('drone', {
  // sheet: 'assets/sprites/drone.png', frameWidth: 48, frameHeight: 32, anchor: { x: 24, y: 32 },
  clips: {
    idle: { frames: 2, fps: 4, loop: true },
    move: { frames: 4, fps: 10, loop: true },
    anticipate: { frames: 3, fps: 6 },
    attack: { frames: 2, fps: 12, loop: true },
    recover: { frames: 3, fps: 4 },
    hurt: { frames: 1, fps: 10 },
    death: { frames: 6, fps: 8 },
  },
  placeholder(ctx, e, a) {
    const s = a.clipName, t = a.time, p = a.progress, W = e.w, H = e.h;
    let sx = 1, sy = 1, rot = 0, jx = 0, eye = '#ffb347', alpha = 1;
    if (s === 'move') sy = 1 + Math.sin(t * 12) * 0.05;
    else if (s === 'anticipate') { rot = -0.22 * Math.min(1, p * 2); jx = Math.sin(t * 60) * 1.5; eye = Math.floor(t * 12) % 2 ? '#ff2b2b' : '#fff'; }
    else if (s === 'attack') { sx = 1.2; sy = 0.85; eye = '#ff2b2b'; }
    else if (s === 'recover') { sx = 1.05; sy = 0.9; eye = '#553'; }
    else if (s === 'death') { rot = Math.PI * Math.min(1, p * 2); alpha = 1 - p; }
    ctx.globalAlpha *= alpha;
    ctx.translate(jx, -H / 2); ctx.rotate(rot); ctx.translate(0, H / 2);
    ctx.scale(sx, sy);
    // treads
    ctx.fillStyle = '#20242e'; ctx.beginPath(); ctx.roundRect(-W / 2, -9, W, 9, 4); ctx.fill();
    ctx.fillStyle = '#4b5263';
    for (let i = 0; i < 4; i++) ctx.fillRect(-W / 2 + 4 + ((i * 10 + t * 40) % W), -6, 3, 3);
    // body
    ctx.fillStyle = e.flash > 0 ? '#fff' : '#8a97ab';
    ctx.beginPath(); ctx.roundRect(-W / 2 + 3, -H, W - 6, H - 8, 6); ctx.fill();
    ctx.fillStyle = '#e0b030'; ctx.fillRect(-W / 2 + 3, -H + 12, W - 6, 3);                // hazard stripe
    // eye
    ctx.fillStyle = '#20242e'; ctx.fillRect(W / 2 - 16, -H + 4, 12, 8);
    ctx.fillStyle = eye; ctx.fillRect(W / 2 - 10, -H + 6, 5, 4);
  },
});
