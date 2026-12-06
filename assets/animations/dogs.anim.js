// Robot dogs — the prologue's security robots. Sheets in assets/sprites/dogs/ (cut by tools/slice_dogs.py).
// Registered as "dog_<variant>". Drone AI states map onto these clips:
//   patrol → move (walk row) · anticipate → first attack frame + flashing "!" · ram → attack
//   recover → idle (slow) · hurt → hurt · death → death
LP.DOG_ART = {
  basic: { name: 'Basic Robot Dog', frameWidth: 96, frameHeight: 43, clips: {
      idle: { row: 0, frames: 5, fps: 6, loop: true },
      move: { row: 1, frames: 5, fps: 9, loop: true },
      run: { row: 2, frames: 5, fps: 12, loop: true },
      anticipate: { row: 3, frames: 1, fps: 1 },
      attack: { row: 3, frames: 5, fps: 11 },
      recover: { row: 0, frames: 5, fps: 3, loop: true },
      hurt: { row: 4, frames: 4, fps: 14 },
      death: { row: 5, frames: 5, fps: 7 },
  } },
  guard: { name: 'Guard Dog', frameWidth: 120, frameHeight: 56, clips: {
      idle: { row: 0, frames: 4, fps: 6, loop: true },
      move: { row: 1, frames: 4, fps: 9, loop: true },
      run: { row: 2, frames: 4, fps: 12, loop: true },
      anticipate: { row: 3, frames: 1, fps: 1 },
      attack: { row: 3, frames: 4, fps: 11 },
      recover: { row: 0, frames: 4, fps: 3, loop: true },
      hurt: { row: 4, frames: 3, fps: 14 },
      death: { row: 5, frames: 4, fps: 7 },
  } },
  scout: { name: 'Scout Dog', frameWidth: 102, frameHeight: 47, clips: {
      idle: { row: 0, frames: 5, fps: 6, loop: true },
      move: { row: 1, frames: 5, fps: 9, loop: true },
      run: { row: 2, frames: 5, fps: 12, loop: true },
      anticipate: { row: 3, frames: 1, fps: 1 },
      attack: { row: 3, frames: 4, fps: 11 },
      recover: { row: 0, frames: 5, fps: 3, loop: true },
      hurt: { row: 4, frames: 4, fps: 14 },
      death: { row: 5, frames: 5, fps: 7 },
  } },
  hound: { name: 'Hound', frameWidth: 114, frameHeight: 58, clips: {
      idle: { row: 0, frames: 4, fps: 6, loop: true },
      move: { row: 1, frames: 4, fps: 9, loop: true },
      run: { row: 2, frames: 4, fps: 12, loop: true },
      anticipate: { row: 3, frames: 1, fps: 1 },
      attack: { row: 3, frames: 4, fps: 11 },
      recover: { row: 0, frames: 4, fps: 3, loop: true },
      hurt: { row: 4, frames: 3, fps: 14 },
      death: { row: 5, frames: 4, fps: 7 },
  } },
};
for (const v in LP.DOG_ART) {
  const d = LP.DOG_ART[v];
  LP.AnimationLibrary.register('dog_' + v, {
    sheet: 'assets/sprites/dogs/' + v + '.png',
    frameWidth: d.frameWidth, frameHeight: d.frameHeight,
    anchor: { x: d.frameWidth / 2, y: d.frameHeight },
    clips: d.clips,
    // Telegraph: a flashing red "!" above the dog while it winds up to ram.
    overlay(ctx, e, a) {
      if (a.clipName !== 'anticipate' || Math.floor(a.time * 12) % 2) return;
      ctx.scale(e.facing < 0 ? -1 : 1, 1); // keep the "!" readable when mirrored
      ctx.fillStyle = '#ff2b2b'; ctx.font = 'bold 22px monospace'; ctx.textAlign = 'center';
      ctx.fillText('!', 0, -d.frameHeight - 4);
    },
  });
}
