// Level: tile map built from rectangle operations, plus doors, spawns and triggers.
// Tile chars: '#' rough wall (grippable)   'S' smooth wall (not grippable)
//             '=' one-way platform           '^' live wires (hazard)   '.' empty
// Doors are rectangles that are solid while closed (cell door, arena gates, conduits).
(function () {
  class Level {
    constructor(data) {
      const T = LP.CONFIG.TILE;
      this.data = data; this.name = data.name; this.subtitle = data.subtitle || '';
      this.tile = T; this.w = data.width; this.h = data.height;
      this.pixelW = this.w * T; this.pixelH = this.h * T;
      this.theme = data.theme || {};
      this.grid = new Array(this.w * this.h).fill('.');
      for (const [ch, x, y, w, h] of data.tiles) {
        for (let ty = y; ty < y + h; ty++) for (let tx = x; tx < x + w; tx++) this.set(tx, ty, ch);
      }
      this.doors = {};
      this.doorGrid = new Array(this.w * this.h).fill(null);
      for (const d of data.doors || []) {
        const door = Object.assign({ open: false, type: 'door', hp: 1 }, d);
        door.maxHp = door.hp;
        door.rect = { x: d.x * T, y: d.y * T, w: d.w * T, h: d.h * T };
        this.doors[d.id] = door;
        for (let ty = d.y; ty < d.y + d.h; ty++) for (let tx = d.x; tx < d.x + d.w; tx++) {
          if (this.inBounds(tx, ty)) this.doorGrid[ty * this.w + tx] = door;
        }
      }
      this.spawns = data.spawns || [];
      this.hints = data.hints || [];
      this.triggers = data.triggers || [];
      this.arena = data.arena || null;
    }
    inBounds(tx, ty) { return tx >= 0 && ty >= 0 && tx < this.w && ty < this.h; }
    set(tx, ty, ch) { if (this.inBounds(tx, ty)) this.grid[ty * this.w + tx] = ch; }
    get(tx, ty) {
      if (tx < 0 || tx >= this.w || ty >= this.h) return '#';
      if (ty < 0) return '.';
      return this.grid[ty * this.w + tx];
    }
    doorAt(tx, ty) { return this.inBounds(tx, ty) ? this.doorGrid[ty * this.w + tx] : null; }
    isSolid(tx, ty) {
      const c = this.get(tx, ty);
      if (c === '#' || c === 'S') return true;
      const d = this.doorAt(tx, ty);
      return !!(d && !d.open);
    }
    isGrippable(tx, ty) {
      if (this.get(tx, ty) === '#') return true;
      const d = this.doorAt(tx, ty);
      return !!(d && !d.open);
    }
    isOneWay(tx, ty) { return this.get(tx, ty) === '='; }
    isStandable(tx, ty) { return this.isSolid(tx, ty) || this.isOneWay(tx, ty); }
    setDoor(id, open) { if (this.doors[id]) this.doors[id].open = open; }

    // Live wires only hurt in the lower part of their tile.
    touchesHazard(r) {
      const T = this.tile;
      const x0 = Math.floor(r.x / T), x1 = Math.floor((r.x + r.w - 1) / T);
      const y0 = Math.floor(r.y / T), y1 = Math.floor((r.y + r.h - 1) / T);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        if (this.get(tx, ty) !== '^') continue;
        if (LP.Collision.overlaps(r, { x: tx * T + 4, y: ty * T + T * 0.4, w: T - 8, h: T * 0.6 })) return true;
      }
      return false;
    }
    // Spawn {x,y} in tiles -> pixel point at the bottom-centre of that tile.
    footOf(s) { return { x: s.x * this.tile + this.tile / 2, y: (s.y + 1) * this.tile }; }
    spawnsOf(type) { return this.spawns.filter((s) => s.type === type); }
  }
  LP.Level = Level;
})();
