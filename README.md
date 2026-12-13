# Embergrid

**Turn-based squad tactics in the browser.** Command four heroes — Bram the
Knight, Wren the Archer, Sella the Mage and Odile the Cleric — across five
hand-designed battlefields, from a river ford to the Ashen Warlord's throne.
Positioning is everything: flank from behind, pincer with an ally, hold the
bridge, fight from forest and high ground, build your Combo meter and rain
**EMBERFALL** on the whole enemy squad.

Built for the make.fun bounty
[Make the best turn-based tactics game](https://make.fun/c/best-turn-based-tactics-game-20261213-1600).
No build step, no dependencies, no network, no external assets — every unit,
tree and ember is drawn with canvas paths and every sound is synthesized with
WebAudio.

## How to play

Units act in **initiative order** (the bar at the top of the side panel). On a
hero's turn:

1. **Move** — click a blue tile. Terrain costs apply: forest and hills cost 2,
   rivers and walls are impassable, bridges cross rivers. You can **Undo** the
   move any time before acting.
2. **Act** — **Attack**, use the hero's signature **Ability**, or **Wait**.
   Hover any enemy first: the preview card shows exact hit %, damage and crit
   chance with every modifier explained (cover, high ground, flank, support)
   *before* you commit. Misses tell you why, too.

### Positioning wins

- **Flank** — strike from behind a foe's facing, or pincer them with an ally on
  the opposite side: **+4 damage, +15% hit, big Combo gain**.
- **Support** — an ally adjacent to your target adds **+2 damage**.
- **Forest** gives −20% to be hit. **Hills** give +10% hit and +1 range to
  ranged attacks. **Shrines** heal whoever stands on them.

### Combo & EMBERFALL

Flanks, support hits, crits and kills fill the Combo meter. At 100, unleash
**EMBERFALL**: 13 damage to every enemy, as a free action that doesn't spend
the active hero's turn.

### The squad

| Hero | Role | Ability |
| --- | --- | --- |
| Bram, Knight | Frontline wall; Shield Block halves the first hit each round | **Shield Slam** — damage + Stun |
| Wren, Archer | Range 2–4 longbow (dead zone up close) | **Piercing Shot** — heavy, ignores cover |
| Sella, Mage | Fragile ember channeler | **Ember Nova** — 3×3 area blast |
| Odile, Cleric | Field medic | **Radiant Mend** — heal 14 + cleanse |

Enemies fight back with utility-based AI: brutes, snipers, hexers that weaken
your damage, acolytes that heal their side (kill them first), and the Ashen
Warlord, who **telegraphs a burning 3×3 zone one turn ahead** and enrages
below half health.

### Campaign

Five maps of rising difficulty — skirmish, ambush, hold-the-bridge, forest
shrine, and the two-phase boss. Win a map and pick **1 of 3 upgrades** (+HP,
+move, +damage, shorter cooldowns…) that stack for the rest of the run.
Progress, upgrades and difficulty save in `localStorage`; unlocked maps can be
replayed from the title screen. **Normal** is tuned to be winnable on a first
attempt with good positioning; **Hard** scales enemy health, damage and
accuracy.

## Controls

- **Mouse / touch** — click tiles to move and target, click buttons to act.
- **1** Attack · **2** Ability · **3** Wait · **U** Undo move · **Esc** cancel
  targeting · **Arrow keys / WASD** move the gold cursor, **Enter** confirms.

## Run locally

```sh
node serve.ts          # then open http://localhost:8080
```

Any static file server pointed at `game/` works too. Screenshot scenes are
staged deterministically via `?shot=cover|battle|combo|boss&seed=1`.

To package the entry (copies `game/` + `screenshots/` and writes
`dossier.json`):

```sh
mkdir -p /tmp/tactics-out && MAKEFUN_OUTPUT_DIR=/tmp/tactics-out node main.ts
```

## Project structure

```
game/index.html        page shell (canvas + status line)
game/src/config.js     board geometry, terrain rules, class roster, palette
game/src/maps.js       the five hand-designed campaign maps
game/src/units.js      unit creation, campaign/difficulty modifiers
game/src/combat.js     movement ranges, flank/support, attack previews
game/src/ai.js         utility-based enemy decision making
game/src/render-board.js  terrain, overlays, telegraphs, paths
game/src/render-units.js  class silhouettes, HP bars, status pips
game/src/ui-panels.js  HUD, turn order, preview card, screens, buttons
game/src/effects.js    floating text, particles, projectiles
game/src/audio.js      synthesized WebAudio sound effects
game/src/input.js      pointer/keyboard → logical coordinates
game/src/shots.js      deterministic screenshot scenes
game/src/main.js       screens, turn flow, input resolution, render loop
main.ts                packages the entry + dossier.json
serve.ts               local static server for game/
shots.json             screenshot scene list
screenshots/           1280×800 JPEG captures (cover first)
```

## License

MIT — see [LICENSE](LICENSE).
