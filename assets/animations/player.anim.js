// Player (Prisoner 071) animation set.
// Sprite sheet: assets/sprites/prisoner.png — 104×65 frames, one animation per row:
//   0 idle(4) 1 run(8) 2 jump(5) 3 fall(3) 4 dash(3) 5 hurt(3) 6 wall slide(3) 7 melee(4)
// Clips with a `row` use the sheet; clips without one use the code-drawn placeholder below.
// To rebuild the sheet from a new source image: tools/slice_prisoner.py (see its header).
LP.AnimationLibrary.register('player', {
  sheet: 'assets/sprites/prisoner.png', frameWidth: 104, frameHeight: 65, anchor: { x: 52, y: 65 },
  clips: {
    idle: { row: 0, frames: 4, fps: 6, loop: true },
    run: { row: 1, frames: 8, fps: 14, loop: true },
    jump: { row: 2, col: 2, frames: 3, fps: 10 },        // airborne part of the jump row
    fall: { row: 3, frames: 3, fps: 8, loop: true },
    land: { row: 2, col: 0, frames: 2, fps: 20 },        // crouch frames from the jump row
    dash: { row: 4, frames: 2, fps: 14, loop: true },    // 3rd dash frame fires a gun — not used yet
    wall_slide: { row: 6, frames: 3, fps: 6, loop: true, flip: true }, // art faces the wall
    wall_jump: { row: 2, col: 2, frames: 3, fps: 12 },
    attack: { row: 7, frames: 4, fps: 18 },
    // No dedicated up/down art yet: reuse the melee row (the strike arc shows the direction).
    attack_up: { row: 7, col: 1, frames: 2, fps: 12 },
    attack_down: { row: 7, col: 1, frames: 2, fps: 12 },
    attack_charged: { row: 7, frames: 4, fps: 12 },
    hurt: { row: 5, col: 1, frames: 2, fps: 10, loop: true },
    death: { row: 5, col: 1, frames: 2, fps: 4 },
    interact: { row: 0, frames: 1, fps: 1 },
    ability: { row: 0, col: 2, frames: 2, fps: 6, loop: true },
  },

  // Drawn on top of the sprite or placeholder: overcharge ring + ability glow.
  overlay(ctx, e, a) {
    const H = e.h, charge = e.combat ? e.combat.chargeRatio : 0;
    if (charge > 0) {
      ctx.strokeStyle = charge >= 1 ? '#ffd36b' : `rgba(255,211,107,${charge})`;
      ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -H / 2, 20 + 10 * charge, 0, Math.PI * 2); ctx.stroke();
    }
    if (a.clipName === 'ability' || a.clipName === 'interact') {
      ctx.fillStyle = `rgba(40,224,255,${0.15 + 0.1 * Math.sin(a.time * 20)})`;
      ctx.beginPath(); ctx.arc(0, -H / 2, 36, 0, Math.PI * 2); ctx.fill();
    }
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
