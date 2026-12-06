# The Lost Planet — Prologue: Prisoner 071

Open `index.html` in a browser (no build step). Tests: `node tests/run-tests.js`.

**Controls:** ← → / A D move · Z / Space jump (hold = higher) · X / J strike (↑/↓ to aim, ↓ in air bounces off enemies) ·
hold X to overcharge (after Energy Blade) · C / Shift dash · ↑ / E rest / read · Esc pause · M mute · ` hitboxes

## Where things live
| System | File |
|---|---|
| Movement | `src/entities/player.js` (tuning in `LP.PLAYER_TUNING`) |
| Combat | `src/entities/combat.js` |
| Health / damage | `src/core/health.js` |
| Enemy AI (Security Drone) | `src/entities/drone.js` + `src/core/stateMachine.js` |
| Boss AI + phases (The Warden) | `src/entities/warden.js` |
| Animation | `src/core/animation.js` + `assets/animations/*.anim.js` |
| Abilities | `src/core/abilities.js` |
| Collision / camera | `src/core/collision.js`, `src/core/camera.js` |
| Dialogue / story text | `src/core/dialogue.js`, `src/story/prologue-script.js` |
| Level layout | `src/levels/prologue.js` |
| Save / load | `src/core/save.js` (localStorage) |
| Audio | `src/core/audio.js` |
| UI / screens | `src/ui/hud.js`, `src/game.js` |

## Replacing the placeholder art
Gameplay only sets a state name (`'wall_slide'`, `'attack_up'`, `'anticipate_charge'`, …).
To use a sprite sheet, edit e.g. `assets/animations/player.anim.js`: uncomment the `sheet` line
and add `row:` (and `col:` if needed) to each clip. Clips without a `row` keep the placeholder,
so art can be added one animation at a time. Missing clips fall back automatically (see `LP.ANIM_FALLBACKS`).
