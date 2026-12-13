// Embergrid — the five hand-designed campaign maps.
// Terrain legend (see config.js): . field  r road  F forest  H hill  W river
// B bridge  # ruined wall  S shrine  L ember crack. Player spawns are listed in
// squad order (Knight, Archer, Mage, Cleric); enemies as [class, x, y].

export const MAPS = [
  {
    name: 'Ember Ford',
    subtitle: 'Map 1 of 5 — Skirmish',
    objective: 'Defeat the raiding party across the river.',
    intro: 'Raiders hold the far bank of the Ember Ford. Cross the bridge, ' +
           'use the ashwoods for cover, and flank them before their sniper settles in.',
    tip: 'Forest gives -20% to be hit. Attack from behind a foe for a FLANK bonus.',
    grid: [
      '..F.W..F.',
      '.H..W.F..',
      '..F.W....',
      'rrr.B.rr.',
      '....W.H..',
      '.F..W..F.',
      '..H.W....',
      '.F..W.FH.',
      '....W....',
    ],
    playerSpawns: [[2, 4], [1, 6], [1, 3], [2, 6]],
    enemies: [
      ['brute', 6, 3], ['sniper', 7, 5], ['hexer', 6, 6], ['acolyte', 7, 2],
    ],
  },
  {
    name: 'Ambush at Hollow',
    subtitle: 'Map 2 of 5 — Ambush',
    objective: 'Survive the ambush. Defeat every attacker.',
    intro: 'The Hollow road goes quiet — too quiet. Hexers and snipers are already ' +
           'in the trees on both sides. Break one flank fast, then turn on the other.',
    tip: 'Hills extend ranged attacks by +1. Your Archer owns this map from high ground.',
    grid: [
      'F..F.F..F',
      '.H....H..',
      'F.F##F.F.',
      '..F..F...',
      'r.rrrrr.r',
      '...F..F..',
      '.F.H#H.F.',
      '..F...F..',
      'F...S...F',
    ],
    playerSpawns: [[4, 5], [3, 7], [5, 7], [4, 8]],
    enemies: [
      ['sniper', 1, 1], ['hexer', 7, 1], ['brute', 0, 4], ['brute', 8, 4],
      ['acolyte', 4, 0],
    ],
  },
  {
    name: 'Hold the Bridge',
    subtitle: 'Map 3 of 5 — Hold the Bridge',
    objective: 'Hold the bridge. Defeat the warband.',
    intro: 'One bridge, one warband, no way around. Park Bram on the planks, ' +
           'rain arrows from the south hill, and let them come to you one at a time.',
    tip: 'A Knight on the bridge with Shield Block can hold the whole enemy squad.',
    grid: [
      '..F...F..',
      '.H..#..H.',
      '....F....',
      '..F...F..',
      'WWWWBWWWW',
      '....r....',
      '.F..r..F.',
      '..H.r.H..',
      '....S....',
    ],
    playerSpawns: [[4, 6], [2, 7], [6, 7], [4, 8]],
    enemies: [
      ['brute', 4, 2], ['brute', 3, 1], ['sniper', 7, 1], ['hexer', 1, 2],
      ['acolyte', 5, 0], ['sniper', 1, 0],
    ],
  },
  {
    name: 'The Forest Shrine',
    subtitle: 'Map 4 of 5 — Forest Shrine',
    objective: 'Cleanse the shrine. Defeat its corrupted guardians.',
    intro: 'The shrine still heals whoever stands on it — friend or foe. ' +
           'Take the centre, keep Odile close, and do not let the hexers cluster you.',
    tip: 'Sella\'s Ember Nova punishes clustered enemies. Bait them onto the shrine ring.',
    grid: [
      'HF..F..FH',
      '.F.#.#.F.',
      '..F...F..',
      'F..FSF..F',
      '..FS.SF..',
      'F..FSF..F',
      '..F...F..',
      '.F.#.#.F.',
      'HF..r..FH',
    ],
    playerSpawns: [[4, 7], [2, 8], [6, 8], [4, 8]],
    enemies: [
      ['hexer', 2, 2], ['hexer', 6, 2], ['brute', 4, 3], ['sniper', 0, 0],
      ['sniper', 8, 0], ['acolyte', 4, 1],
    ],
  },
  {
    name: 'The Ashen Throne',
    subtitle: 'Map 5 of 5 — The Warlord',
    objective: 'Slay the Ashen Warlord and his guard.',
    intro: 'The Warlord marks the ground in fire one turn before it erupts — ' +
           'never end a turn inside the red zone. Below half health he enrages: ' +
           'faster, harder, and done playing fair.',
    tip: 'Save a full Combo meter for EMBERFALL when his guard clusters around him.',
    grid: [
      'L..#.#..L',
      '..F...F..',
      '.#..H..#.',
      '..L...L..',
      '.F.#.#.F.',
      '....r....',
      '..H.r.H..',
      '.F..r..F.',
      '....S....',
    ],
    playerSpawns: [[4, 7], [2, 7], [6, 7], [4, 8]],
    enemies: [
      ['boss', 4, 1], ['brute', 3, 3], ['brute', 5, 3], ['hexer', 1, 1],
      ['acolyte', 7, 1],
    ],
  },
];

export function terrainChar(map, x, y) {
  return map.grid[y][x];
}
