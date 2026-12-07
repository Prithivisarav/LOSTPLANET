// Animation system.
//
// Gameplay code never draws or times animations. Each entity only exposes a logical
// state name (e.g. 'wall_slide'); its Animator looks that state up in an animation
// definition registered in assets/animations/*.anim.js and draws it.
//
// A definition can be drawn two ways:
//   1. placeholder(ctx, entity, animator)  — code-drawn shapes (used now)
//   2. a sprite sheet                       — set `sheet`, `frameWidth`, `frameHeight`,
//                                             and give clips a `row` (and optional `col`).
// If a sheet is missing or still loading, the placeholder is used, so art can be dropped
// in one clip at a time. Re-registering a definition swaps it live.
(function () {
  // If a clip is missing, try these states in order. Lets partial art sets work.
  LP.ANIM_FALLBACKS = {
    run: 'idle', jump: 'idle', fall: 'jump', land: 'idle', dash: 'run',
    wall_slide: 'fall', wall_jump: 'jump',
    attack: 'idle', attack_up: 'attack', attack_down: 'attack', attack_charged: 'attack',
    hurt: 'idle', death: 'hurt', interact: 'idle', ability: 'interact',
    move: 'idle', anticipate: 'idle', recover: 'idle',
    anticipate_charge: 'anticipate', anticipate_slam: 'anticipate', anticipate_volley: 'anticipate',
    charge: 'attack', leap: 'attack', slam: 'attack', volley: 'attack',
    stunned: 'recover', roar: 'anticipate', dormant: 'idle',
  };

  function loadImage(src) {
    if (!src || typeof Image === 'undefined') return null;
    const img = new Image(); img.src = src; return img;
  }

  LP.AnimationLibrary = {
    defs: {},
    register(id, def) {
      def._image = loadImage(def.sheet);
      for (const name in def.clips) {
        const c = def.clips[name];
        if (c.sheet) c._image = loadImage(c.sheet);
      }
      this.defs[id] = def;
      return def;
    },
    get(id) {
      const d = this.defs[id];
      if (!d) throw new Error('No animation definition registered for "' + id + '"');
      return d;
    },
  };

  class Animator {
    constructor(defId) {
      this.defId = defId; this._def = null;
      this.state = null; this.clipName = null; this.time = 0; this.frame = 0; this.finished = false;
    }
    get def() { return LP.AnimationLibrary.get(this.defId); }
    get clip() { return this.def.clips[this.clipName] || {}; }

    // Find the clip that will play for a logical state, following the fallback chain.
    resolve(state) {
      const def = this.def, fb = def.fallbacks || {};
      let s = state; const seen = new Set();
      while (s && !def.clips[s] && !seen.has(s)) { seen.add(s); s = fb[s] || LP.ANIM_FALLBACKS[s]; }
      return def.clips[s] ? s : Object.keys(def.clips)[0];
    }
    set(state, restart = false) {
      if (state === this.state && !restart) return;
      this.state = state; this._def = this.def; this.clipName = this.resolve(state);
      this.time = 0; this.frame = 0; this.finished = false;
    }
    update(dt) {
      const def = this.def;
      if (def !== this._def) { this._def = def; this.clipName = this.resolve(this.state); } // live swap
      const clip = this.clip, n = clip.frames || 1, fps = clip.fps || 10;
      this.time += dt;
      let f = Math.floor(this.time * fps);
      if (clip.loop) f %= n;
      else if (f >= n) { f = n - 1; this.finished = true; }
      this.frame = f;
    }
    // 0..1 through the clip (wraps for looping clips). Handy for placeholder drawing.
    get progress() {
      const c = this.clip, n = c.frames || 1, fps = c.fps || 10, raw = (this.time * fps) / n;
      return c.loop ? raw % 1 : Math.min(1, raw);
    }

    // Draws the entity with its origin at bottom-centre, mirrored when facing left.
    draw(ctx, e) {
      const def = this.def, clip = this.clip;
      ctx.save();
      ctx.globalAlpha = e.renderAlpha != null ? e.renderAlpha : 1;
      ctx.translate(Math.round(e.x + e.w / 2), Math.round(e.y + e.h));
      if ((e.facing || 1) < 0) ctx.scale(-1, 1);
      const img = clip._image || def._image;
      if (img && img.complete && img.naturalWidth && clip.row != null) {
        const fw = def.frameWidth, fh = def.frameHeight, sc = def.scale || 1;
        const ax = def.anchor ? def.anchor.x : fw / 2, ay = def.anchor ? def.anchor.y : fh;
        ctx.save();
        // Art is assumed to face right. def.facesLeft = whole sheet faces left; clip.flip = this clip does.
        if (!!clip.flip !== !!def.facesLeft) ctx.scale(-1, 1);
        if (e.flash > 0) ctx.filter = 'brightness(3)';
        ctx.drawImage(img, ((clip.col || 0) + this.frame) * fw, clip.row * fh, fw, fh, -ax * sc, -ay * sc, fw * sc, fh * sc);
        ctx.restore();
      } else if (def.placeholder) {
        def.placeholder(ctx, e, this);
      }
      if (def.overlay) def.overlay(ctx, e, this);  // extra effects drawn on top in both modes
      ctx.restore();
    }
  }
  LP.Animator = Animator;
})();
