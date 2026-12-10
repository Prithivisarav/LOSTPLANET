// Input: maps physical keys to logical actions. Gameplay only ever asks about actions.
// Players can remap keys (Controls screen); bindings are saved separately from game progress.
(function () {
  const STORAGE_KEY = 'lost-planet-controls-v1';

  const DEFAULT_BINDINGS = {
    left: ['ArrowLeft', 'KeyA'],
    right: ['ArrowRight', 'KeyD'],
    up: ['ArrowUp', 'KeyW'],
    down: ['ArrowDown', 'KeyS'],
    jump: ['KeyZ', 'Space'],
    attack: ['KeyX', 'KeyJ'],
    dash: ['KeyC', 'ShiftLeft'],
    interact: ['KeyE'],
    pause: ['Escape', 'KeyP'],
    mute: ['KeyM'],
    debug: ['Backquote'],
    confirm: ['Enter'],
  };

  // Actions shown on the Controls screen, in order, with friendly names.
  const REBINDABLE = [
    ['left', 'Move left'], ['right', 'Move right'], ['up', 'Look up / aim up'], ['down', 'Aim down'],
    ['jump', 'Jump'], ['attack', 'Strike'], ['dash', 'Dash'], ['interact', 'Interact'],
    ['pause', 'Pause'], ['mute', 'Mute'],
  ];
  const SLOTS = 2;
  // Mouse buttons (not remappable): 0 = left button.
  const MOUSE = { 0: 'attack' };

  const NAMES = {
    ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Space', Enter: 'Enter',
    Escape: 'Esc', Tab: 'Tab', Backspace: 'Backspace', Backquote: '`', Minus: '-', Equal: '=',
    BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\',
    ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift', ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl',
    AltLeft: 'L-Alt', AltRight: 'R-Alt', MetaLeft: 'L-Cmd', MetaRight: 'R-Cmd', CapsLock: 'Caps',
  };
  function keyName(code) {
    if (!code) return '—';
    if (NAMES[code]) return NAMES[code];
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
    return code;
  }
  const clone = (b) => JSON.parse(JSON.stringify(b));
  function storage() { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } }

  class Input {
    constructor(bindings) {
      this.setBindings(bindings || Input.loadSaved() || clone(DEFAULT_BINDINGS));
      this.capture = null;
      this.reset();
    }

    static loadSaved() {
      const s = storage(); if (!s) return null;
      try {
        const saved = JSON.parse(s.getItem(STORAGE_KEY) || 'null');
        if (!saved) return null;
        // Start from defaults so actions added in later versions still get keys.
        const b = clone(DEFAULT_BINDINGS);
        for (const a in b) if (Array.isArray(saved[a])) b[a] = saved[a].filter((c) => typeof c === 'string');
        return b;
      } catch (e) { return null; }
    }
    saveBindings() {
      const s = storage(); if (!s) return;
      try { s.setItem(STORAGE_KEY, JSON.stringify(this.bindings)); } catch (e) { /* ignore */ }
    }
    setBindings(b) {
      this.bindings = b; this.codeMap = {};
      for (const action in b) for (const code of b[action]) this.codeMap[code] = action;
    }

    // Put `code` into slot `slot` of `action`. If another action used that key, it gets this
    // slot's old key instead (a swap), so nothing silently loses its only key.
    // Returns { swappedWith } on success, or { blocked: otherAction } if the swap would leave
    // that other action with no key at all.
    bindKey(action, slot, code) {
      const b = this.bindings, mine = b[action], old = mine[slot] || null;
      let owner = null;
      const j = mine.indexOf(code);
      if (j >= 0) {
        if (old && j !== slot) { mine[j] = old; mine[slot] = code; }      // swap this action's own slots
      } else {
        for (const other in b) if (other !== action && b[other].includes(code)) owner = other;
        if (owner && !old && b[owner].length === 1) return { blocked: owner };
        if (owner) { const i = b[owner].indexOf(code); if (old) b[owner][i] = old; else b[owner].splice(i, 1); }
        if (old) mine[slot] = code; else mine.push(code);
      }
      b[action] = mine.slice(0, SLOTS);
      this.setBindings(b); this.saveBindings(); this.reset();
      return { swappedWith: owner };
    }
    clearKey(action, slot) {
      const list = this.bindings[action];
      if (list.length <= 1 || !list[slot]) return false; // every action keeps at least one key
      list.splice(slot, 1);
      this.setBindings(this.bindings); this.saveBindings();
      return true;
    }
    resetBindings() { this.setBindings(clone(DEFAULT_BINDINGS)); this.saveBindings(); this.reset(); }
    keysFor(action) { return this.bindings[action] || []; }
    label(action) { return this.keysFor(action).map(keyName).join(' / ') || '—'; }
    // Replace {action} tokens in text with the current key names, e.g. '{jump} to jump'.
    fill(text) { return text.replace(/\{(\w+)\}/g, (m, a) => (this.bindings[a] ? this.label(a) : m)); }

    // The next key pressed is handed to cb instead of being treated as input.
    captureNext(cb) { this.capture = cb; }

    attach(target) {
      target.addEventListener('keydown', (e) => {
        if (this.capture) {
          e.preventDefault();
          const cb = this.capture; this.capture = null; cb(e.code);
          return;
        }
        this.raw[e.code] = true;
        const a = this.codeMap[e.code];
        if (a || e.code.startsWith('Arrow') || e.code === 'Space' || e.code === 'Tab') e.preventDefault();
        if (a && !e.repeat) this.hold(e.code, a);
      });
      target.addEventListener('keyup', (e) => { const a = this.codeMap[e.code]; if (a) this.letGo(e.code, a); });
      // Mouse: left button = Strike (click to strike, hold to overcharge). Works in menus and dialogue too.
      target.addEventListener('mousedown', (e) => {
        const a = MOUSE[e.button];
        if (!a || this.capture) return;
        if (e.target && e.target.closest && e.target.closest('a')) return;   // clicking a link (badge) isn't a strike
        e.preventDefault();
        this.hold('Mouse' + e.button, a);
      });
      target.addEventListener('mouseup', (e) => { const a = MOUSE[e.button]; if (a) this.letGo('Mouse' + e.button, a); });
      target.addEventListener('blur', () => this.reset());
    }

    // An action stays held while ANY of its keys/buttons is held, so releasing the mouse
    // doesn't cancel a strike key that is still down (and the other way round).
    hold(code, a) { this.held.add(code); this.press(a); }
    letGo(code, a) {
      this.held.delete(code);
      for (const c of this.held) if ((this.codeMap[c] || MOUSE[c.replace('Mouse', '')]) === a) return;
      this.release(a);
    }

    // press/release are also driven directly by the tests.
    press(a) { if (!this.down[a]) { this.down[a] = true; this.pressed[a] = true; } }
    release(a) { if (this.down[a]) { this.down[a] = false; this.released[a] = true; } }
    isDown(a) { return !!this.down[a]; }
    wasPressed(a) { return !!this.pressed[a]; }
    anyPressed(...as) { return as.some((a) => this.pressed[a]); }
    rawPressed(code) { return !!this.raw[code]; }
    consume(a) { delete this.pressed[a]; }
    endFrame() { this.pressed = {}; this.released = {}; this.raw = {}; }
    reset() { this.down = {}; this.pressed = {}; this.released = {}; this.raw = {}; this.held = new Set(); }
  }

  Input.DEFAULT_BINDINGS = DEFAULT_BINDINGS;
  Input.REBINDABLE = REBINDABLE;
  Input.SLOTS = SLOTS;
  Input.keyName = keyName;
  Input.MOUSE = MOUSE;
  LP.Input = Input;
})();
