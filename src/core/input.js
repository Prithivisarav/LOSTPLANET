// Input: maps physical keys to logical actions. Gameplay only ever asks about actions.
(function () {
  const DEFAULT_BINDINGS = {
    left: ['ArrowLeft', 'KeyA'],
    right: ['ArrowRight', 'KeyD'],
    up: ['ArrowUp', 'KeyW'],
    down: ['ArrowDown', 'KeyS'],
    jump: ['KeyZ', 'Space'],
    attack: ['KeyX', 'KeyJ'],
    dash: ['KeyC', 'KeyK', 'ShiftLeft', 'ShiftRight'],
    interact: ['KeyE'],
    confirm: ['Enter'],
    pause: ['Escape', 'KeyP'],
    debug: ['Backquote'],
    mute: ['KeyM'],
    newgame: ['KeyN'],
  };

  class Input {
    constructor(bindings = DEFAULT_BINDINGS) {
      this.codeMap = {};
      for (const action in bindings) for (const code of bindings[action]) this.codeMap[code] = action;
      this.reset();
    }
    attach(target) {
      target.addEventListener('keydown', (e) => {
        const a = this.codeMap[e.code];
        if (!a) return;
        e.preventDefault();
        if (!e.repeat) this.press(a);
      });
      target.addEventListener('keyup', (e) => { const a = this.codeMap[e.code]; if (a) this.release(a); });
      target.addEventListener('blur', () => this.reset());
    }
    // press/release are also driven directly by the tests.
    press(a) { if (!this.down[a]) { this.down[a] = true; this.pressed[a] = true; } }
    release(a) { if (this.down[a]) { this.down[a] = false; this.released[a] = true; } }
    isDown(a) { return !!this.down[a]; }
    wasPressed(a) { return !!this.pressed[a]; }
    anyPressed(...as) { return as.some((a) => this.pressed[a]); }
    consume(a) { delete this.pressed[a]; }
    endFrame() { this.pressed = {}; this.released = {}; }
    reset() { this.down = {}; this.pressed = {}; this.released = {}; }
  }
  LP.Input = Input;
})();
