// Ability management: which abilities the player owns. Gameplay asks abilities.has(id).
(function () {
  LP.ABILITY_INFO = {
    dash: { name: 'Dash', desc: 'C / Shift — burst forward, briefly untouchable.' },
    wall_jump: { name: 'Wall Jump', desc: 'Jump while touching a rough wall.' },
    energy_blade: {
      name: 'Energy Blade',
      desc: 'Longer, stronger strikes. Cuts fused conduits. Hold strike to overcharge.',
    },
  };
  LP.START_ABILITIES = ['dash', 'wall_jump'];

  class Abilities {
    constructor(list = []) { this.set = new Set(list); }
    has(id) { return this.set.has(id); }
    unlock(id) { if (this.set.has(id)) return false; this.set.add(id); return true; }
    list() { return [...this.set]; }
  }
  LP.Abilities = Abilities;
})();
