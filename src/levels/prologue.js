// PROLOGUE — prison transport IRON MERCY. All coordinates are in tiles (32 px).
// tiles: [char, x, y, width, height]. Rows grow downward; the main floor top is row 20.
LP.LEVELS = LP.LEVELS || {};
LP.LEVELS.prologue = {
  id: 'prologue',
  name: 'PROLOGUE',
  subtitle: 'Prisoner 071 · Transport IRON MERCY',
  width: 160,
  height: 24,
  theme: {
    sky: ['#05070d', '#121826'], tile: '#262d3b', edge: '#5d6b80', smooth: '#3c4658',
    accent: '#ff8a3d', far: '#0c111b', near: '#121a28',
  },
  tiles: [
    ['#', 0, 0, 160, 1], ['#', 0, 0, 1, 24], ['#', 159, 0, 1, 24],

    // 1. Cell block + corridor (cell interior x1-8, door at x9)
    ['#', 0, 20, 36, 4],
    ['#', 1, 1, 35, 11],         // corridor ceiling
    ['#', 1, 12, 9, 3],          // cell ceiling

    // 2. Hull breach: live wires below, debris platforms above
    ['#', 36, 22, 17, 2], ['^', 36, 21, 17, 1],
    ['#', 39, 18, 3, 1], ['#', 44, 16, 3, 1], ['#', 49, 18, 3, 1],

    // 3. Cargo Hold C (flat floor)
    ['#', 53, 20, 40, 4],

    // 4. Brig arena (gates at x92 and x123 are doors)
    ['#', 92, 1, 32, 6], ['#', 92, 7, 1, 7], ['#', 123, 7, 1, 7],
    ['=', 99, 16, 4, 1], ['=', 114, 16, 4, 1],
    ['#', 93, 20, 67, 4],

    // 5. Escape-pod corridor
    ['#', 124, 1, 35, 11],
  ],
  doors: [
    { id: 'cell', x: 9, y: 15, w: 1, h: 5 },
    { id: 'arenaL', x: 92, y: 14, w: 1, h: 6, open: true, type: 'gate' },
    { id: 'arenaR', x: 123, y: 14, w: 1, h: 6, open: true, type: 'gate' },
    { id: 'conduit', x: 134, y: 12, w: 1, h: 8, type: 'conduit', hp: 3 },
  ],
  spawns: [
    { type: 'player', x: 4, y: 19 },
    { type: 'checkpoint', id: 'med1', x: 56, y: 19, label: 'MED STATION' },
    { type: 'checkpoint', id: 'med2', x: 88, y: 19, label: 'MED STATION' },
    { type: 'drone', x: 24, y: 19, variant: 'basic' },
    { type: 'drone', x: 77, y: 19, variant: 'scout' },
    { type: 'drone', x: 83, y: 19, variant: 'guard' },
    { type: 'boss', x: 110, y: 19 },
    { type: 'terminal', id: 'log', x: 30, y: 19, script: 'captain_log', label: 'TERMINAL' },
    { type: 'terminal', id: 'crate', x: 74, y: 19, script: 'cargo', label: 'SEALED CRATE' },
    { type: 'pod', x: 152, y: 19 },
  ],
  // Story moments fired once when the player walks past tile column x.
  triggers: [
    { id: 'drones', x: 13, script: 'drones_warning' },
    { id: 'breach', x: 34, script: 'breach' },
    { id: 'hold', x: 59, script: 'hold_c' },
  ],
  arena: { x1: 92, x2: 123, triggerX: 96, camTop: 4, camBottom: 22 },
  // Ship back wall (wall tileset). The hull breach (x36-52) is left open to space.
  // decor = themed wall panels placed at story spots (tile x/y = panel's top-left).
  backdrop: {
    top: 1, bottom: 21, skip: [[36, 52]],
    decor: [
      { panel: 'a01', x: 1, y: 16 },        // your cell
      { panel: 'med', x: 54, y: 16 },       // med station 1
      { panel: 'maint', x: 71, y: 12 },     // cargo hold C
      { panel: 'rnd', x: 78, y: 12 },
      { panel: 'med', x: 86, y: 16 },       // med station 2
      { panel: 'sector_b2', x: 105, y: 8 }, // the brig (Warden arena)
      { panel: 'door', x: 144, y: 16 },     // escape pod bay
    ],
  },
  hints: [
    { x: 11, y: 13.2, text: '{left}  {right}  move      {jump}  jump (hold = higher)' },
    { x: 11, y: 14, text: '{attack}  strike      {up} or {down} + strike  aims      {dash}  dash' },
    { x: 36.5, y: 14, text: 'Live wires below. Jump across the debris.' },
    { x: 53.5, y: 14, text: '{up} / {interact} at a med station: heal + save' },
    { x: 125, y: 13.3, text: 'Fused conduit ahead. Only an energy blade can cut it.' },
  ],
};
