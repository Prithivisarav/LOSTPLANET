// THE WARDEN animation set. Telegraph states (anticipate_*) are deliberately loud:
// crouch/rear-up + flashing visor so the player can read every attack.
LP.AnimationLibrary.register('warden', {
  // sheet: 'assets/sprites/warden.png', frameWidth: 128, frameHeight: 112, anchor: { x: 64, y: 112 },
  clips: {
    dormant: { frames: 1, fps: 1, loop: true },
    idle: { frames: 4, fps: 6, loop: true },
    move: { frames: 6, fps: 8, loop: true },
    roar: { frames: 4, fps: 8, loop: true },
    anticipate_charge: { frames: 3, fps: 8 },
    charge: { frames: 4, fps: 14, loop: true },
    stunned: { frames: 4, fps: 6, loop: true },
    anticipate_slam: { frames: 3, fps: 8 },
    leap: { frames: 2, fps: 8 },
    slam: { frames: 4, fps: 10 },
    anticipate_volley: { frames: 3, fps: 8 },
    volley: { frames: 3, fps: 10 },
    death: { frames: 8, fps: 4 },
  },
  placeholder(ctx, e, a) {
    const s = a.clipName, t = a.time, p = a.progress, W = e.w, H = e.h;
    const blink = Math.floor(t * 14) % 2 === 0;
    let sx = 1, sy = 1, lean = 0, jx = 0, visor = '#ff3b3b', alpha = 1, stars = false, batonUp = 0;
    switch (s) {
      case 'dormant': sy = 0.9; visor = '#402020'; break;
      case 'roar': jx = Math.sin(t * 70) * 3; sy = 1.06; visor = blink ? '#fff' : '#ff3b3b'; batonUp = -1.8; break;
      case 'move': sy = 1 + Math.sin(t * 8) * 0.03; lean = 0.05; break;
      case 'anticipate_charge': sx = 1.08; sy = 0.86; lean = 0.25; jx = Math.sin(t * 50) * 1.5; visor = blink ? '#fff' : '#ff3b3b'; batonUp = 0.9; break;
      case 'charge': lean = 0.35; sx = 1.12; sy = 0.9; batonUp = 1.2; break;
      case 'stunned': lean = -0.2; sy = 0.92; stars = true; visor = '#552222'; break;
      case 'anticipate_slam': sy = 0.72; sx = 1.15; visor = blink ? '#fff' : '#ff3b3b'; batonUp = -2.4; break;
      case 'leap': sy = 1.15; sx = 0.9; batonUp = -2.6; break;
      case 'slam': sy = 0.7 + 0.3 * p; sx = 1.3 - 0.3 * p; batonUp = 1.4; break;
      case 'anticipate_volley': sy = 1.12; lean = -0.15; visor = blink ? '#ffd36b' : '#ff3b3b'; break;
      case 'volley': sy = 1.05; break;
      case 'death': sy = 1 - 0.4 * p; alpha = 1 - p * 0.7; jx = Math.sin(t * 40) * 2 * (1 - p); visor = Math.random() < 0.5 ? '#300' : '#f33'; break;
    }
    if (e.phase === 2 && s !== 'death') ctx.shadowColor = '#ff3b3b', ctx.shadowBlur = 12;
    ctx.globalAlpha *= alpha;
    ctx.translate(jx, 0);
    ctx.transform(1, 0, -lean, 1, 0, 0);
    ctx.scale(sx, sy);
    // legs
    ctx.fillStyle = '#2a2f3b'; ctx.fillRect(-W / 2 + 8, -22, 20, 22); ctx.fillRect(W / 2 - 28, -22, 20, 22);
    // torso
    ctx.fillStyle = e.flash > 0 ? '#fff' : '#4a5568';
    ctx.beginPath(); ctx.roundRect(-W / 2, -H, W, H - 18, 10); ctx.fill();
    ctx.fillStyle = '#e0b030'; ctx.fillRect(-W / 2, -H + 34, W, 6);                      // warning band
    ctx.fillStyle = '#2a2f3b'; ctx.font = 'bold 10px monospace'; ctx.fillText('W-0', -12, -H + 56);
    // shoulder emitters (light up before the volley)
    ctx.fillStyle = s === 'anticipate_volley' || s === 'volley' ? '#ffd36b' : '#2a2f3b';
    ctx.fillRect(-W / 2 - 6, -H + 4, 12, 12); ctx.fillRect(W / 2 - 6, -H + 4, 12, 12);
    // head + visor
    ctx.fillStyle = '#353c4b'; ctx.beginPath(); ctx.roundRect(-18, -H - 18, 40, 24, 6); ctx.fill();
    ctx.fillStyle = visor; ctx.fillRect(0, -H - 10, 20, 6);
    // shock baton
    ctx.save(); ctx.translate(W / 2 - 8, -H + 30); ctx.rotate(batonUp);
    ctx.fillStyle = '#20242e'; ctx.fillRect(0, -4, 18, 8);
    ctx.fillStyle = '#7ef0ff'; ctx.fillRect(18, -3, 34, 6);
    ctx.restore();
    if (stars) {
      ctx.fillStyle = '#ffd36b';
      for (let i = 0; i < 3; i++) { const ang = t * 5 + i * 2.1; ctx.fillRect(Math.cos(ang) * 22, -H - 26 + Math.sin(ang) * 6, 4, 4); }
    }
  },
});
