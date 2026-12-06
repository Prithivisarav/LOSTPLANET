// Chapter bosses — sprite sheets in assets/sprites/bosses/ (cut by tools/slice_bosses.py).
// Each registers as "boss_<id>" with clips idle / move / attack / hurt / death.
// Boss AI states (anticipate_*, charge, slam, stunned...) fall back to these via LP.ANIM_FALLBACKS,
// and a boss can add its own fallbacks map once its AI is written.
LP.BOSS_ART = {
  stalker: { name: 'The Stalker', frameWidth: 306, frameHeight: 111, clips: {
      idle: { row: 0, frames: 5, fps: 6, loop: true },
      move: { row: 1, frames: 5, fps: 8, loop: true },
      attack: { row: 2, frames: 4, fps: 10 },
      hurt: { row: 3, frames: 4, fps: 10 },
      death: { row: 4, frames: 5, fps: 6 },
  } },
  void_wraith: { name: 'The Void Wraith', frameWidth: 268, frameHeight: 135, clips: {
      idle: { row: 0, frames: 5, fps: 6, loop: true },
      move: { row: 1, frames: 5, fps: 8, loop: true },
      attack: { row: 2, frames: 5, fps: 10 },
      hurt: { row: 3, frames: 5, fps: 10 },
      death: { row: 4, frames: 5, fps: 6 },
  } },
  corrupted_knight: { name: 'The Corrupted Knight', frameWidth: 368, frameHeight: 135, clips: {
      idle: { row: 0, frames: 5, fps: 6, loop: true },
      move: { row: 1, frames: 5, fps: 8, loop: true },
      attack: { row: 2, frames: 5, fps: 10 },
      hurt: { row: 3, frames: 5, fps: 10 },
      death: { row: 4, frames: 5, fps: 6 },
  } },
  bone_crawler: { name: 'The Bone Crawler', frameWidth: 474, frameHeight: 153, clips: {
      idle: { row: 0, frames: 4, fps: 6, loop: true },
      move: { row: 1, frames: 4, fps: 8, loop: true },
      attack: { row: 2, frames: 4, fps: 10 },
      hurt: { row: 3, frames: 4, fps: 10 },
      death: { row: 4, frames: 4, fps: 6 },
  } },
  abyss_worm: { name: 'The Abyss Worm', frameWidth: 518, frameHeight: 163, clips: {
      idle: { row: 0, frames: 3, fps: 6, loop: true },
      move: { row: 1, frames: 4, fps: 8, loop: true },
      attack: { row: 2, frames: 4, fps: 10 },
      hurt: { row: 3, frames: 3, fps: 10 },
      death: { row: 4, frames: 5, fps: 6 },
  } },
  devourer: { name: 'The Devourer', frameWidth: 574, frameHeight: 149, clips: {
      idle: { row: 0, frames: 4, fps: 6, loop: true },
      attack: { row: 1, frames: 4, fps: 10 },
      hurt: { row: 2, frames: 3, fps: 10 },
      death: { row: 3, frames: 4, fps: 6 },
  } },
};
for (const id in LP.BOSS_ART) {
  const b = LP.BOSS_ART[id];
  LP.AnimationLibrary.register('boss_' + id, {
    sheet: 'assets/sprites/bosses/' + id + '.png',
    frameWidth: b.frameWidth, frameHeight: b.frameHeight,
    anchor: { x: b.frameWidth / 2, y: b.frameHeight },
    clips: b.clips,
  });
}
