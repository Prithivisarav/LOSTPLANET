# THE LOST PLANET

<a href="https://destroy.spritefusion.com/?from=badge&url=https%3A%2F%2Fgithub.com%2FPrithivisarav%2FLOSTPLANET" target="_blank">
  <img src="https://destroy.spritefusion.com/badge.svg" alt="Destroy this website" width="180" height="40" />
</a>

A 2D action-adventure Metroidvania about a death-row prisoner, a government that lies, and a planet that has been erased from every map.

> **Current build: Prologue — Prisoner 071**
> Escape a malfunctioning prison transport, defeat **The Warden**, and claim the **Energy Blade**.

---

## ▶ Play

No install and no build step. The game is plain HTML and JavaScript.

1. Download or clone this repository
   ```bash
   git clone https://github.com/Prithivisarav/LOSTPLANET.git
   ```
2. Open `index.html` in a web browser (Chrome, Edge, Firefox or Safari).

Your progress is saved in the browser whenever you rest at a **Med Station**.

---

## 📖 Story

In the year **2291**, every inhabited world answers to the **Interplanetary Directorate**. Those who question it disappear.

**Prisoner 071** questioned it, and was sentenced to death. Then the Directorate offered a choice: the execution chamber, or the **Deep Survey**, a one-way expedition to dead planets beyond the edge of every map.

071 chose to live.

Six days later, the prison transport **IRON MERCY** begins to fall apart. The crew is gone. The ship's dying AI, **MERCY**, unlocks your cell. Robot security dogs have gone rogue, and a sealed crate in Cargo Hold C carries a symbol from a planet that **does not exist**.

Between you and the escape pods stands the brig's enforcer: **The Warden**.

---

## 🎮 Controls

| Action | Keys |
|---|---|
| Move | `←` `→` or `A` `D` |
| Jump (hold for higher) | `Z` or `Space` |
| Strike | `X` or `J`, or **left-click** |
| Aim strike up / down | Hold `↑` / `↓` while striking (down in mid-air bounces off enemies) |
| Overcharged slash | Hold strike (key or left mouse button), then release (needs the Energy Blade) |
| Dash (brief invincibility) | `C` or `Shift` |
| Rest / read / interact | `↑` or `E` |
| Advance dialogue | `Z`, `X`, `E` or `Enter` |
| Pause (shows controls) | `Esc` or `P` |
| Mute | `M` |
| Show hitboxes (debug) | `` ` `` |

### Changing the controls
Choose **Controls** on the title screen or the pause menu. Each action has two key slots:

- Use `↑` `↓` to pick an action and `←` `→` to pick a slot.
- Press `Enter`, then press the new key. `Esc` cancels.
- `Backspace` clears a slot.

If the new key already belongs to another action, the two actions swap keys, so no action is ever left without one. **Reset all to default** restores the original layout.

Your controls are saved in the browser, separately from game progress, so starting a new game keeps them. The arrow keys, `Enter` and `Esc` always work in menus, so remapping can't lock you out. The in-game tutorial signs update to show your keys.

---

## ✨ Features in the Prologue

- **Responsive platforming:** variable-height jumps, coyote time, jump buffering, dash, wall slide and wall jump.
- **Combat:** side, up and down strikes, bouncing off enemies, recoil, knockback and invincibility frames after a hit.
- **Weapon upgrade:** start with weak shock cuffs. The Energy Blade adds reach, double damage and a charged slash.
- **Enemy AI:** robot security dogs (Basic, Scout and Guard variants) patrol, flash a red **!** warning, ram you, then sit exposed while they recover.
- **Boss: The Warden, in two phases**
  - *Phase 1:* Baton Rush (it stuns itself if it hits a wall) and Leap Slam (shock waves you must jump over).
  - *Phase 2 (Overdrive):* faster attacks, a double rush and an Arc Volley of shock bolts.
  - Every attack is telegraphed, so the fight rewards learning its patterns instead of button-mashing.
- **Ability gating:** a fused conduit blocks the escape pods, and only the Energy Blade can cut it.
- **Story:** an opening crawl, character dialogue, a hidden captain's log, a mysterious cargo crate and a closing Directorate transmission.
- **Sprite gallery:** pick *Sprite gallery* on the title screen or pause menu to watch every animation of every character, including the chapter bosses that aren't in a level yet. Use `←` `→` to change character, `↑` `↓` to change animation and `Enter` to flip direction.
- **Hazards and checkpoints:** live wires send you back to safe ground. Med Stations heal you and save your progress.

---

## 🗂 Project Structure

```
index.html                     game page (loads every script in order)
src/
  core/                        reusable engine systems
    input.js                   keyboard → actions
    collision.js               tile collision, one-way platforms, wall checks
    camera.js                  smooth follow, boss-arena lock, screen shake
    health.js                  HP, damage, invincibility frames
    abilities.js               unlockable abilities
    animation.js               animation system (placeholder or sprite sheets)
    stateMachine.js            AI state machine
    dialogue.js                typewriter dialogue + story actions
    level.js                   tile map, doors, triggers, hazards
    save.js                    save / load (localStorage)
    audio.js                   sound manager (synth placeholders)
    effects.js                 particles, dash trails, strike arcs
    tiles.js                   textured tiles + the ship's back wall
  entities/
    player.js                  player movement
    combat.js                  player combat
    drone.js                   security robot (robot dog) AI
    warden.js                  The Warden boss AI + phases
    projectile.js              shock waves and bolts
  levels/prologue.js           level layout
  story/prologue-script.js     all story text and dialogue
  world.js                     game simulation (no drawing)
  ui/hud.js                    health, boss bar, dialogue box, subtitles
  game.js                      game loop, screens, rendering
assets/
  animations/*.anim.js         animation definitions per character
  sprites/                     put sprite sheets here
tests/run-tests.js             automated tests
tools/slice_prisoner.py        rebuilds the prisoner sprite sheet from the source image
tools/slice_bosses.py          rebuilds the six chapter-boss sprite sheets
tools/slice_dogs.py            rebuilds the four robot-dog sprite sheets
tools/slice_warden.py          rebuilds the Warden sprite sheet
tools/find_panels.py           finds the pieces in a tileset showcase image
tools/build_tiles.py           builds the ship wall/floor tile atlases
```

---

## 🎨 Adding Real Artwork

**Prisoner 071 now uses real sprites** (`assets/sprites/prisoner.png`): idle, run, jump, fall, land, dash, wall slide, melee and hurt. **The prologue's security robots are robot dogs** (`assets/sprites/dogs/`): Basic, Scout and Guard variants, plus a heavy Hound for later. **The Warden has its own sprite sheet** (`assets/sprites/bosses/warden.png`): a rusted, electrified prison mech with 10 frames for every action. It rages (ANGRY) at the fight start and phase 2, crouches before its rush, raises its fists before the leap, and slams down with an electric wave that matches its floor shock waves. A flashing **!** appears before each attack. The up/down strike poses still reuse the side swing.

**Chapter boss art is ready** (`assets/sprites/bosses/`): The Stalker, The Bone Crawler, The Void Wraith, The Abyss Worm, The Corrupted Knight and The Devourer. Each has idle, move, attack, hurt and death animations registered as `boss_<id>` in `assets/animations/bosses.anim.js` (cut from `assets/sprites/source/bosses-showcase.png` by `tools/slice_bosses.py`). They'll be wired up as each chapter's boss is built. The sheet was cut from the showcase image in `assets/sprites/source/` by `tools/slice_prisoner.py`.

**The ship uses the wall and floor tilesets** (`assets/tiles/`). Wall panels form the ship's back wall, with themed signs at story spots: your cell **A-01**, the med stations' red cross, **MAINT.** and **R&D** at Cargo Hold C, and the red **SECTOR B-2** brig. The hull breach stays open to space. Floor pieces texture every floor, block and platform. Sign positions are set in `backdrop.decor` in `src/levels/prologue.js`, and the atlases are rebuilt with `tools/find_panels.py` + `tools/build_tiles.py`.

Gameplay code never draws anything itself. It only reports a state such as `run`, `wall_slide` or `anticipate_charge`, so art can be swapped without touching gameplay.

1. Put a sprite sheet in `assets/sprites/` (for example `player.png`).
2. Open `assets/animations/player.anim.js` and uncomment the `sheet` line.
3. Add a `row` (and `col` if needed) to each animation clip.

Clips without a `row` keep using the placeholder, so you can add art one animation at a time. If a clip is missing entirely, the game falls back to a similar one (for example `wall_jump` → `jump`).

**Player animation states:** idle, run, jump, fall, land, dash, wall_slide, wall_jump, attack, attack_up, attack_down, attack_charged, hurt, death, interact, ability.

**Enemy and boss states:** movement, anticipation (telegraph), attack, recovery, hurt and death.

Sounds work the same way: `LP.Audio.register('jump', 'assets/audio/jump.ogg')` replaces the placeholder blip.

---

## 🧪 Tests

The tests use [Node.js](https://nodejs.org/) and run the real game code without a browser:

```bash
node tests/run-tests.js
```

There are 41 tests. They cover movement, collision, combat, health, enemy telegraphs, hazards, checkpoints and saving, custom controls, the animation system, the story flow and the full Warden fight.

---

## 🛰 Roadmap

- [x] **Prologue:** Prisoner 071 (prison transport, The Warden, Energy Blade)
- [ ] **Chapter 1:** Veyra-9
- [ ] Spaceship hub (travel, upgrades, missions, locked rooms)
- [ ] More planets, bosses and abilities
- [ ] Final artwork, music and sound
- [ ] **The Lost Planet**

---

*An original game. All characters, story and world are original.*
