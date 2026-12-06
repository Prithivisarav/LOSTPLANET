// Collision: AABB overlap + tile-map movement (axis-separated).
// Bodies are { x, y, w, h, vx, vy } with x/y = top-left corner, in pixels.
(function () {
  const Collision = {
    overlaps(a, b) {
      return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    },

    // Moves a body by its velocity and resolves it against solid tiles.
    // One-way platforms ('=') only catch bodies falling onto them from above
    // (bodies with ignoreOneWay = true pass straight through).
    moveBody(body, level, dt) {
      const T = level.tile;
      const res = { ground: false, ceiling: false, wallLeft: false, wallRight: false };

      body.x += body.vx * dt;
      const top = Math.floor(body.y / T), bottom = Math.floor((body.y + body.h - 0.01) / T);
      if (body.vx > 0) {
        const tx = Math.floor((body.x + body.w - 0.01) / T);
        for (let ty = top; ty <= bottom; ty++) {
          if (level.isSolid(tx, ty)) { body.x = tx * T - body.w; body.vx = 0; res.wallRight = true; break; }
        }
      } else if (body.vx < 0) {
        const tx = Math.floor(body.x / T);
        for (let ty = top; ty <= bottom; ty++) {
          if (level.isSolid(tx, ty)) { body.x = (tx + 1) * T; body.vx = 0; res.wallLeft = true; break; }
        }
      }

      const prevBottom = body.y + body.h;
      body.y += body.vy * dt;
      const left = Math.floor(body.x / T), right = Math.floor((body.x + body.w - 0.01) / T);
      if (body.vy > 0) {
        const ty = Math.floor((body.y + body.h - 0.01) / T);
        for (let tx = left; tx <= right; tx++) {
          const oneWay = !body.ignoreOneWay && level.isOneWay(tx, ty) && prevBottom <= ty * T + 0.01;
          if (level.isSolid(tx, ty) || oneWay) { body.y = ty * T - body.h; body.vy = 0; res.ground = true; break; }
        }
      } else if (body.vy < 0) {
        const ty = Math.floor(body.y / T);
        for (let tx = left; tx <= right; tx++) {
          if (level.isSolid(tx, ty)) { body.y = (ty + 1) * T; body.vy = 0; res.ceiling = true; break; }
        }
      }
      return res;
    },

    // Grippable wall directly beside the body? dir = -1 left, +1 right.
    wallAt(body, level, dir) {
      const T = level.tile;
      const tx = dir > 0 ? Math.floor((body.x + body.w + 1) / T) : Math.floor((body.x - 1) / T);
      const top = Math.floor((body.y + 6) / T), bottom = Math.floor((body.y + body.h - 6) / T);
      for (let ty = top; ty <= bottom; ty++) if (level.isGrippable(tx, ty)) return true;
      return false;
    },

    // Floor just ahead of the leading foot? (enemies use this to avoid walking off ledges)
    groundAhead(body, level, dir) {
      const T = level.tile;
      const tx = dir > 0 ? Math.floor((body.x + body.w + 2) / T) : Math.floor((body.x - 2) / T);
      return level.isStandable(tx, Math.floor((body.y + body.h + 2) / T));
    },

    // Both feet on floor (used to remember a safe spot to return to after hazards).
    solidUnderBoth(body, level) {
      const T = level.tile, ty = Math.floor((body.y + body.h + 1) / T);
      return level.isStandable(Math.floor(body.x / T), ty) &&
             level.isStandable(Math.floor((body.x + body.w - 1) / T), ty);
    },
  };
  LP.Collision = Collision;
})();
