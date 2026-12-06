// Health & damage: hit points, death, and temporary invincibility after a hit.
(function () {
  class Health {
    constructor(max, invulnTime = 0) { this.max = max; this.invulnTime = invulnTime; this.reset(); }
    reset() { this.hp = this.max; this.invuln = 0; this.dead = false; }
    get ratio() { return this.hp / this.max; }
    update(dt) { if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt); }
    // Returns true if the damage landed.
    damage(amount) {
      if (this.dead || this.invuln > 0 || amount <= 0) return false;
      this.hp = Math.max(0, this.hp - amount);
      this.invuln = this.invulnTime;
      if (this.hp === 0) this.dead = true;
      return true;
    }
    heal(amount = Infinity) { if (!this.dead) this.hp = Math.min(this.max, this.hp + amount); }
  }
  LP.Health = Health;
})();
