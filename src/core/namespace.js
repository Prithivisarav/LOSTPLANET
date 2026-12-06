// The Lost Planet — global namespace. Every system hangs off LP.*
window.LP = window.LP || {};

LP.CONFIG = {
  TILE: 32,
  VIEW_W: 960,
  VIEW_H: 540,
  STEP: 1 / 60,   // fixed simulation step (seconds)
  MAX_STEPS: 5,   // max catch-up steps per rendered frame
};

LP.util = {
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  approach: (v, target, delta) => (v < target ? Math.min(v + delta, target) : Math.max(v - delta, target)),
  sign: (v) => (v < 0 ? -1 : 1),
};

// Tiny event emitter: the World uses it to talk to view-side systems (camera, HUD, game screens).
LP.Emitter = class Emitter {
  constructor() { this._handlers = {}; }
  on(evt, fn) { (this._handlers[evt] = this._handlers[evt] || []).push(fn); return this; }
  emit(evt, ...args) { (this._handlers[evt] || []).forEach((fn) => fn(...args)); }
};
