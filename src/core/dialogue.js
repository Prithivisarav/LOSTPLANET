// Dialogue: blocking conversations with a typewriter effect.
// A script is an array of lines: { who, text } or an action step { do: 'open:cell' }.
// Action steps are handed to the onAction callback so story scripts can open doors etc.
(function () {
  const CHARS_PER_SEC = 55;

  class Dialogue {
    constructor() { this.lines = null; }
    get active() { return !!this.lines; }
    get line() { return this.lines ? this.lines[this.index] : null; }
    get visibleText() { return this.line ? this.line.text.slice(0, Math.floor(this.shown)) : ''; }
    get lineDone() { return this.line && this.shown >= this.line.text.length; }

    start(lines, { onDone, onAction } = {}) {
      this.lines = lines; this.index = -1; this.onDone = onDone; this.onAction = onAction;
      this.next();
    }
    next() {
      this.index++; this.shown = 0;
      // Run action steps immediately until we reach a spoken line.
      while (this.lines && this.index < this.lines.length && this.lines[this.index].do) {
        if (this.onAction) this.onAction(this.lines[this.index].do);
        this.index++;
      }
      if (!this.lines || this.index >= this.lines.length) {
        const done = this.onDone; this.lines = null; this.onDone = null;
        if (done) done();
      }
    }
    update(dt, input) {
      if (!this.lines) return;
      const before = Math.floor(this.shown);
      this.shown = Math.min(this.line.text.length, this.shown + CHARS_PER_SEC * dt);
      if (Math.floor(this.shown) > before && before % 3 === 0) LP.Audio.play('talk');
      if (input.anyPressed('jump', 'attack', 'interact', 'confirm')) {
        if (!this.lineDone) this.shown = this.line.text.length;
        else this.next();
      }
    }
  }
  LP.Dialogue = Dialogue;
})();
