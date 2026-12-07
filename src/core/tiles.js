// Ship tile renderer: draws level tiles and the ship's back wall using the tile atlases
// (assets/tiles/ship_walls.png + ship_floor.png, rectangles in assets/tiles/ship-tiles.js).
// Gameplay never depends on this — if the images are missing, game.js draws flat colours.
(function () {
  function load(src) { if (typeof Image === 'undefined') return null; const i = new Image(); i.src = src; return i; }
  const loaded = (img) => !!(img && img.complete && img.naturalWidth > 0);
  // Small deterministic hash so the same tile always gets the same texture variant.
  function hash(x, y) {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
  }
  function pickWeighted(list, h) {
    const total = list.reduce((s, [, w]) => s + w, 0);
    let r = h % total;
    for (const [name, w] of list) { r -= w; if (r < 0) return name; }
    return list[0][0];
  }
  const FILLS = [['fill_a', 5], ['fill_b', 5], ['fill_c', 3], ['fill_d', 3], ['fill_x', 1], ['fill_hatch', 1], ['fill_vent', 1]];
  const DEBRIS = [['debris_a', 1], ['debris_b', 1], ['debris_c', 1]];

  class TileRenderer {
    constructor(level) {
      this.level = level; this.S = LP.SHIP_TILES;
      this.wallImg = load(this.S.walls.src); this.floorImg = load(this.S.floor.src);
      this.backdrop = this.layoutBackdrop();
    }
    get ready() { return loaded(this.wallImg) && loaded(this.floorImg); }

    // Lay wall panels across the level in 4-tile-tall bands, plus themed signs from level data.
    layoutBackdrop() {
      const lvl = this.level, T = lvl.tile, bd = lvl.data.backdrop || {}, P = this.S.walls.pieces;
      const generic = Object.keys(P).filter((n) => P[n].kind !== 'themed')
        .map((n) => [n, P[n].kind === 'window' ? 1 : P[n].kind === 'damaged' ? 2 : 3]);
      const list = [];
      for (let row = bd.top ?? 1, band = 0; row < (bd.bottom ?? lvl.h); row += 4, band++) {
        for (let x = 0, k = 0; x < lvl.pixelW; k++) {
          const name = pickWeighted(generic, hash(k, band + 7));
          list.push({ name, x, y: row * T }); x += P[name].w;
        }
      }
      for (const d of bd.decor || []) if (P[d.panel]) list.push({ name: d.panel, x: d.x * T, y: d.y * T });
      return list;
    }

    // World-space back wall. Hull-breach columns (level.data.backdrop.skip) stay open to space.
    drawBackdrop(ctx, cam) {
      if (!this.ready) return false;
      const lvl = this.level, T = lvl.tile, P = this.S.walls.pieces;
      const skip = [...((lvl.data.backdrop || {}).skip || [])].sort((a, b) => a[0] - b[0]);
      ctx.save();
      ctx.beginPath();
      let x = 0;
      for (const [a, b] of skip) { ctx.rect(x, 0, a * T - x, lvl.pixelH); x = (b + 1) * T; }
      ctx.rect(x, 0, lvl.pixelW - x, lvl.pixelH);
      ctx.clip();
      for (const p of this.backdrop) {
        const r = P[p.name];
        if (p.x + r.w < cam.x || p.x > cam.x + cam.w || p.y + r.h < cam.y || p.y > cam.y + cam.h) continue;
        ctx.drawImage(this.wallImg, r.x, r.y, r.w, r.h, p.x, p.y, r.w, r.h);
      }
      ctx.fillStyle = 'rgba(5,8,14,0.5)';   // push the wall back so gameplay reads clearly
      ctx.fillRect(cam.x - 10, cam.y - 10, cam.w + 20, cam.h + 20);
      ctx.restore();
      return true;
    }

    // Draws one tile; returns false if it doesn't handle this tile type (caller draws it).
    drawTile(ctx, tx, ty, c) {
      const lvl = this.level, T = lvl.tile, F = this.S.floor.pieces, img = this.floorImg, px = tx * T, py = ty * T;
      const isSolid = (x, y) => { const k = lvl.get(x, y); return k === '#' || k === 'S'; };
      const thin = (x, y) => lvl.get(x, y) === '#' && !isSolid(x, y - 1) && !isSolid(x, y + 1);

      if (c === '#' || c === 'S') {
        // Floating debris: a 1-tile-thick run with air above and below, drawn once from its left end.
        if (thin(tx, ty)) {
          if (thin(tx - 1, ty)) return true;
          let n = 1; while (thin(tx + n, ty)) n++;
          const r = F[pickWeighted(DEBRIS, hash(tx, ty))], w = n * T;
          ctx.drawImage(img, r.x, r.y, r.w, r.h, px, py, w, r.h * (w / r.w));
          return true;
        }
        const r = c === 'S' ? F.smooth : F[pickWeighted(FILLS, hash(tx >> 1, ty >> 1))];
        ctx.drawImage(img, r.x + (tx & 1) * 32, r.y + (ty & 1) * 32, 32, 32, px, py, T, T);
        if (!isSolid(tx, ty - 1)) this.drawStrip(ctx, px, py);           // walkable top surface
        // Deep inside a solid mass: darken so only the surfaces you touch stand out.
        if (isSolid(tx, ty - 1) && isSolid(tx, ty + 1) && isSolid(tx - 1, ty) && isSolid(tx + 1, ty)) {
          ctx.fillStyle = 'rgba(6,9,16,0.5)'; ctx.fillRect(px, py, T, T);
        }
        ctx.fillStyle = 'rgba(0,0,0,0.45)';                               // dark edges on exposed sides
        if (!isSolid(tx, ty + 1)) ctx.fillRect(px, py + T - 3, T, 3);
        if (!isSolid(tx - 1, ty)) ctx.fillRect(px, py, 2, T);
        if (!isSolid(tx + 1, ty)) ctx.fillRect(px + T - 2, py, 2, T);
        return true;
      }
      if (c === '=') {
        if (lvl.get(tx - 1, ty) === '=') return true;
        let n = 1; while (lvl.get(tx + n, ty) === '=') n++;
        const r = F.platform, w = n * T;
        ctx.drawImage(img, r.x, r.y, r.w, r.h, px, py - 2, w, r.h * (w / r.w));
        return true;
      }
      return false;
    }

    // The floor strip repeats along the level; wrap the 32px slice around the strip's end.
    drawStrip(ctx, px, py) {
      const r = this.S.floor.pieces.top_strip, img = this.floorImg, T = this.level.tile;
      const off = px % r.w, first = Math.min(T, r.w - off);
      ctx.drawImage(img, r.x + off, r.y, first, r.h, px, py, first, T);
      if (first < T) ctx.drawImage(img, r.x, r.y, T - first, r.h, px + first, py, T - first, T);
    }
  }
  LP.TileRenderer = TileRenderer;
})();
