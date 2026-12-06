// Player (Prisoner 071) animation set.
// TO USE REAL ART: uncomment the sheet lines and give each clip a `row` (and `col` if the
// clip doesn't start at column 0). The placeholder below keeps working for any clip
// without a row, so you can swap art in one animation at a time.
LP.AnimationLibrary.register('player', {
  // sheet: 'assets/sprites/player.png', frameWidth: 64, frameHeight: 64, anchor: { x: 32, y: 64 },
  clips: {
    idle: { frames: 4, fps: 5, loop: true },
    run: { frames: 6, fps: 12, loop: true },
    jump: { frames: 2, fps: 10 },
    fall: { frames: 2, fps: 8, loop: true },
    land: { frames: 2, fps: 20 },
    dash: { frames: 3, fps: 20 },
    wall_slide: { frames: 2, fps: 6, loop: true },
    wall_jump: { frames: 2, fps: 12 },
    attack: { frames: 3, fps: 14 },
    attack_up: { frames: 3, fps: 14 },
    attack_down: { frames: 3, fps: 14 },
    attack_charged: { frames: 4, fps: 12 },
    hurt: { frames: 2, fps: 10 },
    death: { frames: 6, fps: 6 },
    interact: { frames: 4, fps: 8 },
    ability: { frames: 6, fps: 5 },
  },

  // Placeholder: origin is bottom-centre, +x is the facing direction.
  placeholder(ctx, e, a) {
    const s = a.clipName, t = a.time, p = a.progress, W = e.w, H = e.h;
    let sx = 1, sy = 1, lean = 0, rot = 0, arm = null, glow = 0;
    switch (s) {
      case 'idle': sy = 1 + Math.sin(t * 3) * 0.025; break;
      case 'run': sy = 1 + Math.abs(Math.sin(t * 14)) * 0.06; lean = 0.12; break;
      case 'jump': sx = 0.88; sy = 1.12; break;
      case 'fall': sx = 0.95; sy = 1.05; break;
      case 'land': sx = 1.25 - 0.25 * p; sy = 0.8 + 0.2 * p; break;
      case 'dash': sx = 1.35; sy = 0.75; lean = 0.3; break;
      case 'wall_slide': lean = -0.15; arm = -2.4; break;
      case 'wall_jump': sx = 0.85; sy = 1.15; lean = 0.2; break;
      case 'attack': arm = -0.2 + p * 0.6; lean = 0.15; break;
      case 'attack_up': arm = -1.5; break;
      case 'attack_down': arm = 1.4; break;
      case 'attack_charged': arm = -0.1; lean = 0.25; sx = 1.1; break;
      case 'hurt': rot = -0.25; break;
      case 'death': rot = -Math.PI / 2 * Math.min(1, p * 1.5); break;
      case 'interact': sy = 0.9; glow = 0.6; break;
      case 'ability': glow = 0.6 + Math.sin(t * 20) * 0.4; sy = 1.05; arm = -1.3; break;
    }
    if (rot) ctx.rotate(rot);
    ctx.transform(1, 0, -lean, 1, 0, 0);
    ctx.scale(sx, sy);
    if (glow) { ctx.fillStyle = `rgba(40,224,255,${0.25 * glow})`; ctx.beginPath(); ctx.arc(0, -H / 2, 34, 0, Math.PI * 2); ctx.fill(); }
    const charge = e.combat ? e.combat.chargeRatio : 0;
    if (charge > 0) {
      ctx.strokeStyle = charge >= 1 ? '#ffd36b' : `rgba(255,211,107,${charge})`;
      ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -H / 2, 18 + 10 * charge, 0, Math.PI * 2); ctx.stroke();
    }
    // jumpsuit
    ctx.fillStyle = e.hurtTimer > 0 ? '#ff6b6b' : '#d8692c';
    ctx.beginPath(); ctx.roundRect(-W / 2, -H + 14, W, H - 14, 5); ctx.fill();
    ctx.fillStyle = '#1b1f29'; ctx.fillRect(-W / 2, -H * 0.42, W, 4);                    // belt
    ctx.fillStyle = '#f3e7d8'; ctx.font = 'bold 7px monospace'; ctx.fillText('071', -8, -H * 0.55);
    // head + visor
    ctx.fillStyle = '#c9b7a6'; ctx.beginPath(); ctx.roundRect(-W / 2 + 2, -H, W - 4, 17, 6); ctx.fill();
    ctx.fillStyle = '#1b1f29'; ctx.fillRect(2, -H + 6, 8, 4);
    // arm with cuffs / blade
    if (arm !== null) {
      ctx.save(); ctx.translate(2, -H * 0.62); ctx.rotate(arm);
      ctx.fillStyle = '#d8692c'; ctx.fillRect(0, -3, 14, 6);
      ctx.fillStyle = '#7d8ca3'; ctx.fillRect(10, -4, 5, 8);                           // shock cuff
      if (e.abilities && e.abilities.has('energy_blade')) { ctx.fillStyle = '#7ef0ff'; ctx.fillRect(15, -2, 26, 4); }
      ctx.restore();
    } else if (e.abilities && e.abilities.has('energy_blade')) {
      ctx.fillStyle = 'rgba(126,240,255,0.7)'; ctx.fillRect(-W / 2 - 3, -H * 0.6, 3, 22);   // sheathed blade
    }
  },
});
