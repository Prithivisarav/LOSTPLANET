// Finite state machine used by enemy and boss AI.
// states = { name: { enter(sm), update(dt, sm), exit(sm) } } — called with `this` = owner.
(function () {
  class StateMachine {
    constructor(owner, states, initial) {
      this.owner = owner; this.states = states;
      this.name = null; this.prev = null; this.time = 0; this.data = {};
      this.onChange = null; // optional hook (used by tests)
      if (initial) this.change(initial);
    }
    change(name, data) {
      const s = this.states[name];
      if (!s) throw new Error('Unknown state: ' + name);
      const old = this.states[this.name];
      if (old && old.exit) old.exit.call(this.owner, this);
      this.prev = this.name; this.name = name; this.time = 0; this.data = data || {};
      if (this.onChange) this.onChange(name, this.prev);
      if (s.enter) s.enter.call(this.owner, this);
    }
    update(dt) {
      this.time += dt;
      const s = this.states[this.name];
      if (s.update) s.update.call(this.owner, dt, this);
    }
    is(...names) { return names.includes(this.name); }
  }
  LP.StateMachine = StateMachine;
})();
